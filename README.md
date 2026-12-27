# My Day

Timetable, tasks, clients, revisions, money and habits in one calm place.
A static site (plain HTML, CSS and JS) with **no database, no account and no build step**. Everything you enter is saved in your own browser.

- Works on phone and desktop. On a phone, use the browser menu > **Add to Home Screen** and it behaves like an app.
- Opens instantly and works fully offline.
- Light and dark themes follow your device.

## Put it online (Vercel)

1. Push this folder to GitHub.
2. In Vercel: Add New Project > import the repository > Framework Preset **Other** > Deploy. No build command and no output directory are needed. `vercel.json` adds security headers.

## Run it on your computer

```
npx serve .        (or: python -m http.server 3000)
```

Open `http://localhost:3000`.

## Your data

- Data is stored in this browser on this device only. It does not sync between your phone and your computer, and anyone using the same browser profile can see it.
- Clearing site data for the page erases it. **Routine tab > Download backup** saves everything as one JSON file, and **Restore backup** puts it back (items with the same id are overwritten, nothing is deleted). Do this now and then, and to move to another device. Backups contain client data, so keep them private. `myday-*.json` is already in `.gitignore`.
- The service worker (`sw.js`) caches only the app files and fonts.
- Coming from the earlier Supabase version: use its **Download backup**, then **Restore backup** here.

## What is in the folder

| File | What it does |
| --- | --- |
| `index.html` | The page shell. |
| `app.js` | All the logic: tabs, saving, backup and restore. |
| `style.css` | All the styling, including dark mode. |
| `sw.js`, `manifest.json`, `icon*.png`, `icon.svg` | Offline support and the installable app icon. |
| `vercel.json` | Security headers (content security policy and friends). |

Editing `app.js`, `style.css` or `index.html` needs no extra step: the service worker checks the network first, so the next open shows the new version.
