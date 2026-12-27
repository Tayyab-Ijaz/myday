-- My Day: run this once in Supabase > SQL Editor. Safe to run again.
-- One table holds everything (tasks, clients, money...). Each row belongs to one signed-in user.
create table if not exists items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  kind text not null,
  data jsonb not null,
  primary key (user_id, id)
);

alter table items enable row level security;

-- Only the signed-in owner can see or change their rows. Visitors who are not signed in get nothing.
-- "(select auth.uid())" lets Postgres evaluate the user once per query instead of once per row.
drop policy if exists "own rows only" on items;
create policy "own rows only" on items
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
