begin;
create table public.workspaces (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (length(trim(name)) between 1 and 80)
);
create table public.drafts (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 headline text not null check(length(trim(headline)) between 1 and 120),
 offer text not null check(length(trim(offer)) between 1 and 160),
 created_at timestamptz not null default now()
);
create index on public.drafts(workspace_id,created_at);
alter table public.workspaces enable row level security;
alter table public.drafts enable row level security;
revoke all on public.workspaces, public.drafts from public, anon, authenticated;
grant select, insert(name) on public.workspaces to authenticated;
grant select, insert(workspace_id, headline, offer) on public.drafts to authenticated;
create policy owner_access on public.workspaces for all to authenticated
 using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy draft_access on public.drafts for all to authenticated
 using (exists(select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = (select auth.uid())))
 with check (exists(select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = (select auth.uid())));
commit;
