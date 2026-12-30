-- One row per item. Each signed-in person can reach only their own rows.
create table public.workspace_items (
  user_id    uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  id         text    not null check (length(id) between 1 and 200),
  type       text    not null check (length(type) between 1 and 40),
  data       jsonb   not null default '{}'::jsonb,
  updated_ms bigint  not null,
  deleted    boolean not null default false,
  rev        bigint  not null default 0,
  primary key (user_id, id)
);
create index workspace_items_user_rev on public.workspace_items (user_id, rev);
create sequence public.workspace_items_rev owned by public.workspace_items.rev;

-- Older edits never overwrite newer ones; every accepted write gets a fresh revision number.
create function public.workspace_items_stamp() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_ms < old.updated_ms then return null; end if;
  new.rev := nextval('public.workspace_items_rev');
  return new;
end $$;
revoke execute on function public.workspace_items_stamp() from public, anon;
create trigger workspace_items_stamp before insert or update on public.workspace_items
  for each row execute function public.workspace_items_stamp();

alter table public.workspace_items enable row level security;
revoke all on public.workspace_items from anon, authenticated;
revoke all on sequence public.workspace_items_rev from anon, authenticated;
grant select, insert, update on public.workspace_items to authenticated;
grant usage on sequence public.workspace_items_rev to authenticated;

create policy "Read own items" on public.workspace_items for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Add own items" on public.workspace_items for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Change own items" on public.workspace_items for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
