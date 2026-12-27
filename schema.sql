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
