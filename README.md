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

## Paid work, retainers and the live rate

- On a task, choose **Is this paid work?**: *Not paid yet*, *Upfront received*, *Paid in full*, or *Covered by a monthly retainer*. Paid work asks for the **total budget** and its currency (PKR or USD). With an upfront, enter what you received and in which currency, for example a USD 1,500 job where you received PKR 50,000. The form shows **what is due on completion** in both currencies.
- **Paid in stages (milestones)** is for jobs paid in instalments: nothing upfront, a portion midway, a portion on delivery, the rest on full acceptance, or any mix. Add the stages you agreed (*Upfront*, *Midway*, *On delivery*, *On full acceptance*, or *Other*) with an amount each, and tick **Received** as each one arrives. The **total budget is the stages added up** (there is no separate budget box), so it can never disagree with them; a job paid only on acceptance is a single stage with the full amount. Each received stage has a **Received on** date you can correct. Stage amounts are in the job's currency. The Money tab shows **Total due on jobs** and a **Still to come, by stage** card (what is due on delivery, on full acceptance and so on, with the jobs behind each figure). The job shows *2 of 3 stages in* and what is still due, becomes *Paid* when every stage is in, and when you tick the job done it asks which stages arrived. Reports and the Money tab count each stage in the month it was received.
- The PKR/USD rate is fetched live (mid-market, from ExchangeRate-API, with a fallback) and cached for 6 hours. It is **filled in for you but editable**: type the rate you actually got, and that rate is frozen on the job. Offline, type it by hand.
- When you tick a paid job as done, it asks **Was it paid?** Unpaid finished jobs stay on the Money tab and nag you daily for a week, then weekly.
- **Retainer clients** pay a fixed monthly amount, not per project. On the client, enter **Monthly retainer**, its currency and the day of the month it is paid. Each month the app adds one *Monthly retainer* payment for that client (due that day), so it appears under client payments, in reminders and in Reports. Tick it received when it arrives. Tasks for that client use *Covered by a monthly retainer*: no budget, no "Was it paid?" question, no payment nags. Set the client to *Finished* to stop new months; a month you delete is not recreated.

## Reports

**Reports** tab: this week (Monday to Sunday), month or year, with ‹ › to go back. It shows tasks done, planned versus finished, habit consistency (counted from the day each habit was added), timetable ticks, and money (received, jobs paid, bills, spending, net).

## Streaks and the day boundary

A "day" is the calendar day on your device, from **12:00 am to 12:00 am** local time. A streak counts consecutive days with a tick, ending today, or yesterday if you have not ticked today yet. So it only breaks after a whole day with no tick. If the app is open at midnight it moves to the new day by itself.

## Locking the app on your phone

**Routine > Security > App lock** asks for your fingerprint, face, or the phone's own screen lock (PIN, pattern or password) when you open the app, and after you have been away (you choose how long). You can also set a separate PIN as a fallback. If you forget the PIN, you can reset it with your account password when signed in.
This is a screen lock for the app, **not encryption**: it keeps people who pick up your phone out, but data stays in the browser's storage. Keep your phone's own screen lock on. Notification text can also show on a locked phone screen, so turn off lock-screen previews in your phone settings if that matters.

## Notifications

**Routine > Notifications > Turn on notifications.** You get several reminders for anything you set and have not done: tasks (more often when Urgent, 30 minutes before and after a time), the timetable, habits (at their own time, plus an evening check), bills, client payments, revisions, and finished jobs that are not paid. Finishing something cancels its reminders. Quiet hours silence only the automatic nudges.

- **While the app is open or installed**, this works as soon as you allow notifications. Nothing else to set up.
- **iPhone:** first add the app to the Home Screen and open it from there.
- **When the app is fully closed** needs the one-time setup below. Without it, reminders still arrive whenever the app is running in the background.

### Alerts when the app is closed (optional, about 15 minutes, once)

Needs sync to be set up first.
1. **Tables.** Run the latest `schema.sql` in the Supabase SQL Editor (safe to run again). `config.js` already holds the public `vapidKey`.
2. **Edge Function.** Supabase > **Edge Functions > Deploy a new function** > name it `notify` > paste `supabase/functions/notify/index.ts` > turn **off** *Verify JWT* > Deploy.
3. **Secrets.** Edge Functions > **Secrets**, add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (your site's https address) and `CRON_SECRET` (any long random text). If you want a fresh key pair, generate one and put the new public key in `config.js` as `vapidKey`. **Never commit the private key.** `*.local.*` files are git-ignored.
4. **Schedule.** Edit the two placeholders in `supabase/notify.sql` (project ref, and the same `CRON_SECRET`) and run it in the SQL Editor. It runs the function every minute.
5. On each device: Routine > Notifications > **Send a test**. A second one should arrive from the server within a minute.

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
| `schema.sql` | The tables, row-level security and the reminder functions. |
| `supabase/functions/notify/index.ts` | Optional: sends reminders to your phone when the app is closed. |
| `supabase/notify.sql` | Optional: runs that function every minute. |
| `sw.js`, `manifest.json`, `icon*.png`, `icon.svg` | Offline support and the installable app icon. |
| `vercel.json` | Security headers (content security policy and friends). |

## Good to know

- `vercel.json` only allows connections to `*.supabase.co` and the exchange-rate service. If you ever use a Supabase custom domain, add it to `connect-src` there.
- The Supabase library is loaded from jsDelivr (only when sync is set up) at a fixed version with a `sha384` integrity hash, in `app.js`. To upgrade, change the version and the hash:
  `curl -s <url> | openssl dgst -sha384 -binary | openssl base64 -A`
- Editing `app.js`, `style.css` or `index.html` needs no extra step: the service worker checks the network first, so the next open shows the new version.

## Troubleshooting

- **"Could not sync" banner:** you are offline, the Supabase project is paused, or the URL or key in `config.js` is wrong. Your changes stay on the device and upload on the next try (**Try again**, or **Sync now** in Routine).
- **"Invalid login credentials":** use the email and password from step 2. There is no sign-up in the app.
- **Sync card says "Off":** `config.js` still has the placeholder values.
- **Notifications say "Server part not set up yet":** run the latest `schema.sql`, then reload.
- **No alert when the app is closed:** check all five steps under "Alerts when the app is closed", and on Android make sure the browser is not battery-restricted.
