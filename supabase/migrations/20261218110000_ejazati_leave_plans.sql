-- Isolated draft plans. Existing leave/settings tables and rows are unchanged.
create table if not exists public.ejazati_leave_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.ejazati_profiles(id) on delete cascade,
  leave_type text not null default 'annual' check (leave_type in ('annual','sick','emergency','unpaid','mission','other')),
  title text check (char_length(title) <= 200),
  start_date date not null,
  end_date date not null,
  plan_year integer generated always as (extract(year from start_date)::integer) stored,
  deduct_from_balance boolean not null default true,
  status text not null default 'draft' check (status in ('draft','approved')),
  approved_leave_id uuid unique,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date and extract(year from end_date) = extract(year from start_date)),
  check ((status = 'draft' and approved_leave_id is null and approved_at is null)
    or (status = 'approved' and approved_leave_id is not null and approved_at is not null))
);
create index if not exists ejazati_leave_plans_user_year_idx on public.ejazati_leave_plans(user_id,plan_year,start_date);
alter table public.ejazati_leave_plans enable row level security;
revoke all on public.ejazati_leave_plans from public,anon,authenticated;
grant select,delete on public.ejazati_leave_plans to authenticated;
grant insert (id,user_id,leave_type,title,start_date,end_date,deduct_from_balance)
  on public.ejazati_leave_plans to authenticated;
grant update (leave_type,title,start_date,end_date,deduct_from_balance)
  on public.ejazati_leave_plans to authenticated;

create policy ejazati_plans_select on public.ejazati_leave_plans for select to authenticated
  using ((select private.ejazati_is_active()) and user_id=(select auth.uid()));
create policy ejazati_plans_insert on public.ejazati_leave_plans for insert to authenticated
  with check ((select private.ejazati_is_active()) and user_id=(select auth.uid()) and status='draft');
create policy ejazati_plans_update on public.ejazati_leave_plans for update to authenticated
  using ((select private.ejazati_is_active()) and user_id=(select auth.uid()) and status='draft')
  with check ((select private.ejazati_is_active()) and user_id=(select auth.uid()) and status='draft');
create policy ejazati_plans_delete on public.ejazati_leave_plans for delete to authenticated
  using ((select private.ejazati_is_active()) and user_id=(select auth.uid()) and status='draft');

create or replace function private.ejazati_plan_touch()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function private.ejazati_plan_touch() from public,anon,authenticated;
create trigger ejazati_plan_touch before update on public.ejazati_leave_plans
  for each row execute function private.ejazati_plan_touch();

-- A single transaction, accessible only via a narrowly scoped authenticated RPC.
-- The revision check forces a stale device to review any edited draft again.
-- An approved plan remains approved even if the corresponding real leave is later deleted.
create or replace function private.ejazati_approve_leave_plan(p_plan_id uuid, p_expected_updated_at timestamptz)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  caller uuid := (select auth.uid());
  draft public.ejazati_leave_plans%rowtype;
  leave_id uuid;
begin
  if caller is null or not (select private.ejazati_is_active()) then
    raise exception 'EJAZATI_AUTH_REQUIRED' using errcode='42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text, 1));
  select * into draft from public.ejazati_leave_plans
    where id=p_plan_id and user_id=caller for update;
  if not found then
    raise exception 'EJAZATI_PLAN_NOT_FOUND' using errcode='P0001';
  end if;
  if draft.status='approved' then
    return draft.approved_leave_id;
  end if;
  if p_expected_updated_at is null or draft.updated_at is distinct from p_expected_updated_at then
    raise exception 'EJAZATI_PLAN_CHANGED' using errcode='P0001';
  end if;
  if exists (select 1 from public.ejazati_leaves l where l.user_id=caller
      and l.start_date <= draft.end_date and l.end_date >= draft.start_date) then
    raise exception 'EJAZATI_PLAN_OVERLAP' using errcode='P0001';
  end if;

  insert into public.ejazati_leaves(user_id,leave_type,title,start_date,end_date,deduct_from_balance)
    values(caller,draft.leave_type,draft.title,draft.start_date,draft.end_date,draft.deduct_from_balance)
    returning id into leave_id;
  update public.ejazati_leave_plans set status='approved',approved_leave_id=leave_id,approved_at=clock_timestamp()
    where id=draft.id and user_id=caller;
  return leave_id;
end;
$$;
revoke all on function private.ejazati_approve_leave_plan(uuid,timestamptz) from public,anon,authenticated;
grant execute on function private.ejazati_approve_leave_plan(uuid,timestamptz) to authenticated;

create or replace function public.ejazati_approve_leave_plan(p_plan_id uuid,p_expected_updated_at timestamptz)
returns uuid language sql security invoker set search_path=''
as $$ select private.ejazati_approve_leave_plan(p_plan_id,p_expected_updated_at) $$;
revoke all on function public.ejazati_approve_leave_plan(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.ejazati_approve_leave_plan(uuid,timestamptz) to authenticated;
