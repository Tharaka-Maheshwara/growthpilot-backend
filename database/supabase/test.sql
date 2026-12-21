-- Disposable empty PostgreSQL cluster only. Simulate Supabase users and roles.
create role authenticated;
create role anon;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
grant usage on schema auth to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
\ir migrations/001_workspaces.sql
set role authenticated;
set test.uid='00000000-0000-0000-0000-000000000001';
insert into workspaces(name) values ('A') returning id as target \gset
insert into drafts(workspace_id,headline,offer) values (:'target','A','private');
select set_config('test.target',:'target',false);
set test.uid='00000000-0000-0000-0000-000000000002';
do $$ begin
 if exists(select from workspaces) or exists(select from drafts) then raise exception 'cross read'; end if;
 begin
 insert into drafts(workspace_id,headline,offer) values(current_setting('test.target')::uuid,'B','blocked');
 raise exception 'cross insert';
 exception when insufficient_privilege then null; end;
 if has_table_privilege('anon','public.drafts','SELECT') then raise exception 'anon access'; end if;
end $$;
insert into workspaces(name) values ('B');
insert into drafts(workspace_id,headline,offer) select id,'B','own' from workspaces;
do $$ begin if (select count(*) from drafts) <> 1 then raise exception 'owner read'; end if; end $$;
