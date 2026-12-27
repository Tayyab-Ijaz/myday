-- Background alerts, step 3 of 3 (see README, "Alerts when the app is closed").
-- Run this once in Supabase > SQL Editor, AFTER you have created the "notify" Edge Function and set its secrets.
-- Replace the two placeholders below, then run. Do not commit your real values.
--   YOUR-PROJECT-REF  : the part of your project URL before .supabase.co
--   YOUR-CRON-SECRET  : the same CRON_SECRET you set for the function
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('myday-notify') where exists (select 1 from cron.job where jobname = 'myday-notify');
select cron.schedule('myday-notify', '* * * * *', $$
  select net.http_post(
    url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('x-cron-secret', 'YOUR-CRON-SECRET', 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
$$);
