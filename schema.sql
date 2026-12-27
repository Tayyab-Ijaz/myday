-- My Day: run this once in Supabase > SQL Editor. Safe to run again, and safe on a table from the older version.
-- One table holds everything (tasks, clients, money...). Each row belongs to one signed-in user.
create table if not exists items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  kind text not null,
  data jsonb not null default '{}'::jsonb,
  u bigint not null default 0,          -- when the item was last changed (ms); the newest edit wins
  del boolean not null default false,   -- true = deleted; kept so other devices learn about the deletion
  primary key (user_id, id)
);
alter table items add column if not exists u bigint not null default 0;
alter table items add column if not exists del boolean not null default false;
alter table items alter column data set default '{}'::jsonb;
create index if not exists items_user_u_idx on items (user_id, u);

alter table items enable row level security;

-- Only the signed-in owner can see or change their rows. Visitors who are not signed in get nothing.
-- "(select auth.uid())" lets Postgres evaluate the user once per query instead of once per row.
drop policy if exists "own rows only" on items;
create policy "own rows only" on items
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------------------------------
-- Notifications (optional). The app sends the coming week's reminders here; a small function delivers
-- each one at its time, so alerts reach your phone even when the app is closed. See README, "Background alerts".
-- ---------------------------------------------------------------------------------------------------
create table if not exists reminders (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null,                      -- stable id, so the same reminder is never sent twice
  at bigint not null,                     -- when to send it (ms since 1970)
  title text not null,
  body text not null default '',
  tab text not null default 'Today',      -- which tab opens when you tap it
  sent boolean not null default false,
  primary key (user_id, key)
);
create index if not exists reminders_due_idx on reminders (at) where not sent;

create table if not exists push_subs (    -- one row per phone or computer that allowed notifications
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null,
  sub jsonb not null,
  primary key (user_id, endpoint)
);

alter table reminders enable row level security;
alter table push_subs enable row level security;
drop policy if exists "own rows only" on reminders;
create policy "own rows only" on reminders for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own rows only" on push_subs;
create policy "own rows only" on push_subs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- The app replaces its not-yet-sent reminders in one step. Already-sent ones are kept so nothing repeats.
create or replace function replace_reminders(rows jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  delete from reminders where user_id = auth.uid() and not sent;
  insert into reminders (user_id, key, at, title, body, tab)
  select auth.uid(), r->>'key', (r->>'at')::bigint, r->>'title', coalesce(r->>'body', ''), coalesce(r->>'tab', 'Today')
  from jsonb_array_elements(coalesce(rows, '[]'::jsonb)) r
  on conflict (user_id, key) do nothing;
end $$;
revoke all on function replace_reminders(jsonb) from public, anon;
grant execute on function replace_reminders(jsonb) to authenticated;

-- Used only by the delivery function (with the service key): takes every reminder that is due, marks it sent
-- in the same step (so two runs never send the same one), drops anything more than 6 hours late, and tidies old rows.
create or replace function claim_due_reminders(max_rows int default 100)
returns table (user_id uuid, key text, title text, body text, tab text)
language plpgsql set search_path = public as $$
#variable_conflict use_column
declare now_ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  delete from reminders r where r.sent and r.at < now_ms - 3 * 86400000;
  return query
  with due as (
    select r.user_id, r.key from reminders r where not r.sent and r.at <= now_ms order by r.at limit max_rows for update skip locked
  ), upd as (
    update reminders r set sent = true from due d where r.user_id = d.user_id and r.key = d.key
    returning r.user_id, r.key, r.title, r.body, r.tab, r.at
  )
  select u.user_id, u.key, u.title, u.body, u.tab from upd u where u.at > now_ms - 6 * 3600000;
end $$;
revoke all on function claim_due_reminders(int) from public, anon, authenticated;
grant execute on function claim_due_reminders(int) to service_role;
