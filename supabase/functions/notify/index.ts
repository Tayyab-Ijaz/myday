// My Day: delivers due reminders as Web Push messages (phone and desktop notifications).
// Runs every minute, started by a schedule in your database (see README, "Background alerts").
// No libraries: only fetch and the browser-standard WebCrypto, so there is nothing to install.
// deno-lint-ignore-file no-explicit-any

const enc = new TextEncoder();
const b64u = (buf: ArrayBuffer | Uint8Array): string =>
  btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const cat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};
const hkdf = async (salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt, info },
    await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), bytes * 8));

// RFC 8291 (message encryption) with the aes128gcm content coding of RFC 8188.
export async function encryptPayload(sub: any, text: string, fixed: any = {}): Promise<Uint8Array> {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const eph = fixed.eph || await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const salt: Uint8Array = fixed.salt || crypto.getRandomValues(new Uint8Array(16));
  const ikm = await hkdf(auth, secret, cat(enc.encode("WebPush: info\0"), ua, asPub), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const plain = cat(enc.encode(text), new Uint8Array([2]));   // 0x02 marks the last (only) record
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]), plain));
  return cat(salt, new Uint8Array([0, 0, 0x10, 0]), new Uint8Array([asPub.length]), asPub, ct);   // record size 4096
}

// RFC 8292 (VAPID): proves to the push service that the message comes from the owner of the key.
export async function vapidHeader(endpoint: string, subject: string, pub: string, priv: string): Promise<string> {
  const p = unb64u(pub);
  const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: b64u(p.slice(1, 33)), y: b64u(p.slice(33, 65)), d: priv }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + claims));
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${pub}`;
}

async function sendPush(sub: any, payload: any, env: any, f: typeof fetch): Promise<number> {
  const res = await f(sub.endpoint, {
    method: "POST",
    headers: {
      "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "3600", Urgency: "high",
      Authorization: await vapidHeader(sub.endpoint, env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY),
    },
    body: await encryptPayload(sub, JSON.stringify(payload)),
  });
  await res.arrayBuffer().catch(() => {});
  return res.status;
}

export async function handle(req: Request, env: any, f: typeof fetch = fetch): Promise<Response> {
  const reply = (o: any, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
  if (!env.CRON_SECRET || req.headers.get("x-cron-secret") !== env.CRON_SECRET) return reply({ error: "forbidden" }, 403);
  for (const k of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"]) {
    if (!env[k]) return reply({ error: "missing secret " + k }, 500);
  }
  const base = env.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1";
  const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY, "Content-Type": "application/json" };

  // Take every reminder that is due. The database marks them sent in the same step, so two runs never double up.
  const claimed = await (await f(base + "/rpc/claim_due_reminders", { method: "POST", headers: h, body: JSON.stringify({ max_rows: 100 }) })).json();
  if (!Array.isArray(claimed)) return reply({ error: "claim failed", detail: claimed }, 500);
  if (!claimed.length) return reply({ due: 0, sent: 0 });

  const users = [...new Set(claimed.map((r: any) => r.user_id))];
  const subs = await (await f(`${base}/push_subs?select=user_id,endpoint,sub&user_id=in.(${users.join(",")})`, { headers: h })).json();
  if (!Array.isArray(subs)) return reply({ error: "could not read subscriptions", detail: subs }, 500);

  let sent = 0, failed = 0; const gone = new Map<string, any>();
  for (const r of claimed) {
    for (const s of subs.filter((x: any) => x.user_id === r.user_id)) {
      try {
        const status = await sendPush(s.sub, { key: r.key, title: r.title, body: r.body, tab: r.tab }, env, f);
        if (status === 404 || status === 410) gone.set(s.user_id + "|" + s.endpoint, s);   // the phone removed this subscription
        else if (status >= 200 && status < 300) sent++;
        else failed++;
      } catch { failed++; }
    }
  }
  for (const s of gone.values()) {
    await f(`${base}/push_subs?user_id=eq.${s.user_id}&endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: "DELETE", headers: h }).catch(() => {});
  }
  return reply({ due: claimed.length, sent, failed, removed: gone.size });
}

// @ts-ignore: Deno is provided by the Supabase Edge runtime
Deno.serve((req: Request) => handle(req, (Deno as any).env.toObject()));
