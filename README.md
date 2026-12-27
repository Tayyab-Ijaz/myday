# My Day

Timetable, tasks, clients, revisions, money and habits in one calm place.
A static site (plain HTML, CSS and JS, no build step) with [Supabase](https://supabase.com) for sign-in and storage. Free tiers are enough.

- Works on phone and desktop. On a phone, use the browser menu > **Add to Home Screen** and it behaves like an app.
- Opens instantly and still opens offline, showing your last saved copy (you need a connection to save changes).
- Light and dark themes follow your device.

## Setup (about 10 minutes)

1. **Supabase.** Create a project at supabase.com. Open **SQL Editor**, paste the contents of `schema.sql` and run it. It is safe to run again.
2. **Connect the app.** In Supabase open **Project Settings > API**. Copy the *Project URL* and the *anon public* key into `config.js`.
   The anon key is meant to be public: `schema.sql` locks every row to its owner. **Never paste the `service_role` key.**
3. **GitHub.** Push this folder to your repository.
4. **Vercel.** Add New Project > import the repository > Framework Preset **Other** > Deploy. No build command and no output directory are needed. `vercel.json` adds security headers.
5. **Tell Supabase your address.** In Supabase > **Authentication > URL Configuration** set *Site URL* to your Vercel link.
6. **Create your account.** Open the site, choose **Create account**, confirm the email, then sign in.
7. **Lock the door.** In Supabase > Authentication > Sign In / Providers, turn **off** *Allow new users to sign up*. Only your account can use the site from then on.

Until step 2 is done the site shows a short "Almost ready" setup page instead of the sign-in form.

## Run it on your computer

```
npx serve .        (or: python -m http.server 3000)
```

Open `http://localhost:3000`. To sign in locally, add that address under Supabase > Authentication > URL Configuration > *Redirect URLs*.

## Your data

- **Routine tab > Download backup** saves everything as one JSON file. **Restore backup** puts it back (items with the same id are overwritten, nothing is deleted). Do this now and then; backups contain client data, so keep them private. `myday-*.json` is already in `.gitignore`.
- A copy of your data is kept in the browser on your own device so the app opens fast and offline. **Sign out** removes that copy.
- The service worker (`sw.js`) caches only the app files and fonts, never your data.

## What is in the folder

| File | What it does |
| --- | --- |
| `index.html` | The page shell. Loads fonts, the Supabase library (pinned and integrity-checked) and the app. |
| `app.js` | All the logic: tabs, saving, sign-in, backup and restore. |
| `style.css` | All the styling, including dark mode. |
| `config.js` | Your Supabase URL and anon key. |
| `schema.sql` | The table and the row-level security policy. |
| `sw.js`, `manifest.json`, `icon*.png`, `icon.svg` | Offline support and the installable app icon. |
| `vercel.json` | Security headers (content security policy and friends). |

## Good to know

- `vercel.json` only allows connections to `*.supabase.co`. If you ever use a Supabase custom domain, add it to `connect-src` there.
- The Supabase library is loaded from jsDelivr at a fixed version with a `sha384` integrity hash. To upgrade, change the version in `index.html` and replace the hash:
  `curl -s <url> | openssl dgst -sha384 -binary | openssl base64 -A`
- Editing `app.js`, `style.css` or `index.html` needs no extra step: the service worker always checks the network first, so the next open shows the new version.

## Troubleshooting

- **"Almost ready" page:** `config.js` still has the placeholder values.
- **"Can't reach your data" on first open:** you are offline, or the URL or key in `config.js` is wrong.
- **Sign-up says signups are not allowed:** that is step 7 working. Sign in instead.
- **Confirmation email link opens the wrong address:** fix *Site URL* in step 5.
- **Not saved: new row violates row-level security:** run `schema.sql` again, and make sure you are signed in.
