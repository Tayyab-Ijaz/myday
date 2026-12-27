# My Day

Timetable, tasks, clients, revisions, money and habits in one calm place.
A static site (plain HTML, CSS and JS, no build step). It saves on your device first, so it is always fast and works offline. If you want one copy shared by your phone and computer, turn on **sync** with your own free [Supabase](https://supabase.com) project. Sync is optional.

- Works on phone and desktop. On a phone, use the browser menu > **Add to Home Screen** and it behaves like an app.
- Opens instantly and works fully offline. With sync on, offline changes upload when you are back online.
- Light and dark themes follow your device. Sidebar on wide screens, bottom bar on phones.

## Put it online (Vercel)

1. Push this folder to GitHub.
2. In Vercel: Add New Project > import the repository > Framework Preset **Other** > Deploy. No build command and no output directory are needed. `vercel.json` adds security headers.

## Turn on sync (about 10 minutes, once)

1. **Supabase project.** Create one at supabase.com. Open **SQL Editor**, paste the contents of `schema.sql` and run it. It is safe to run again, and it upgrades a table from the older version without touching your rows.
2. **Your account.** Supabase > **Authentication > Users > Add user > Create new user**. Enter your email and a strong password and tick **Auto Confirm User**. Then, in **Authentication > Sign In / Providers**, turn **off** *Allow new users to sign up*, so only you can ever have an account. (The app has no sign-up form on purpose.)
3. **Connect the app.** Supabase > **Project Settings > API**. Copy the *Project URL* and the *anon public* key into `config.js`, then push to GitHub.
   The anon key is meant to be public: `schema.sql` locks every row to its owner. **Never paste the `service_role` key.**
4. **Sign in on each device.** Open the app > **Routine** tab > **Sync across devices** > sign in. The first sign-in uploads everything already on that device; after that, devices merge automatically (when you open the app, after each change, and every few minutes).

How merging works: every change is stamped with the time it was made and the newest edit of each item wins. Deleting an item leaves a small marker so your other devices delete it too. Nothing is lost if you are offline; changes queue up and upload later.

Until you fill in `config.js`, the app simply runs on this device only and never contacts Supabase or any CDN.

## Run it on your computer

```
npx serve .        (or: python -m http.server 3000)
```

Open `http://localhost:3000`.

## Your data (important for the long run)

- **Routine tab > Download backup** saves everything as one JSON file, and **Restore backup** puts it back (items with the same id are overwritten, nothing is deleted). Do this now and then, even with sync on: it is your safety net. Backups contain client data, so keep them private. `myday-*.json` is already in `.gitignore`.
- Without sync, data lives only in this browser. Clearing the site's data, or losing the device, erases it. With sync, the copy in Supabase survives that.
- Supabase pauses free projects after about a week with no activity. Opening the app and syncing counts as activity, and a paused project can be restored from the Supabase dashboard. Your data is not deleted.
- The service worker (`sw.js`) caches only the app files and fonts, never your data.

## What is in the folder

| File | What it does |
| --- | --- |
| `index.html` | The page shell. |
| `app.js` | All the logic: tabs, saving, sync, backup and restore. |
| `style.css` | All the styling, including dark mode. |
| `config.js` | Your Supabase URL and anon key (optional). |
| `schema.sql` | The table and the row-level security policy. |
| `sw.js`, `manifest.json`, `icon*.png`, `icon.svg` | Offline support and the installable app icon. |
| `vercel.json` | Security headers (content security policy and friends). |

## Good to know

- `vercel.json` only allows connections to `*.supabase.co`. If you ever use a Supabase custom domain, add it to `connect-src` there.
- The Supabase library is loaded from jsDelivr (only when sync is set up) at a fixed version with a `sha384` integrity hash, in `app.js`. To upgrade, change the version and the hash:
  `curl -s <url> | openssl dgst -sha384 -binary | openssl base64 -A`
- Editing `app.js`, `style.css` or `index.html` needs no extra step: the service worker checks the network first, so the next open shows the new version.

## Troubleshooting

- **"Could not sync" banner:** you are offline, the Supabase project is paused, or the URL or key in `config.js` is wrong. Your changes stay on the device and upload on the next try (**Try again**, or **Sync now** in Routine).
- **"Invalid login credentials":** use the email and password from step 2. There is no sign-up in the app.
- **Sync card says "Off":** `config.js` still has the placeholder values.
