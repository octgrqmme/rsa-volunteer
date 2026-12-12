-- R-SA Sci 46: owner-reviewed email/password accounts without email confirmation.
-- Run this migration BEFORE disabling Supabase Auth email confirmations.
-- No account receives project access merely by claiming an email address.

begin;

do $$ begin
  if not exists (
    select 1 from public.rsa46_members m
    join auth.users u on u.id=m.user_id
    where m.email=NULL::text /* OWNER_EMAIL */ and m.role='owner'
      and lower(u.email)=m.email and u.email_confirmed_at is not null
  ) then
    raise exception 'verified existing owner membership required; do not disable email confirmations';
  end if;
end $$;

-- The original bootstrap trigger and join RPC trusted a confirmed email.
-- Once confirmations are disabled that would let a new email claim become a
-- project member (including owner). Retire both routes before changing Auth.
drop trigger if exists rsa46_claim_member on auth.users;
drop function if exists private.rsa46_claim_member();
revoke all on function private.rsa46_join_invite() from public, authenticated;

create or replace function public.rsa46_join() returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.rsa46_members m
  join auth.users u on u.id=m.user_id
  where m.user_id=(select auth.uid()) and lower(u.email)=m.email
$$;
revoke all on function public.rsa46_join() from public;
grant execute on function public.rsa46_join() to authenticated;

alter table public.rsa46_members add column if not exists display_name text
  check (display_name is null or length(display_name) between 2 and 100);

create table if not exists public.rsa46_access_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null check (length(display_name) between 2 and 100),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id),
  assigned_role text check (assigned_role in ('lead','member','finance','viewer'))
);
create index if not exists rsa46_access_requests_status_idx
  on public.rsa46_access_requests(status,requested_at);
alter table public.rsa46_access_requests enable row level security;
drop policy if exists "applicant reads own request" on public.rsa46_access_requests;
create policy "applicant reads own request" on public.rsa46_access_requests
for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists "owner reads access requests" on public.rsa46_access_requests;
create policy "owner reads access requests" on public.rsa46_access_requests
for select to authenticated using ((select private.rsa46_role())='owner');
revoke all on public.rsa46_access_requests from anon, authenticated;
grant select on public.rsa46_access_requests to authenticated;

create or replace function public.rsa46_request_access(p_name text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_email text; v_status text; v_name text;
begin
  v_name := trim(coalesce(p_name,''));
  if length(v_name)<2 or length(v_name)>100 or v_name ~ '[[:cntrl:]]' then
    raise exception 'enter a name between 2 and 100 characters';
  end if;
  select lower(email) into v_email from auth.users where id=(select auth.uid());
  if v_email is null then raise exception 'sign in before requesting access'; end if;
  if exists(select 1 from public.rsa46_members where user_id=(select auth.uid())) then
    return 'approved';
  end if;
  select status into v_status from public.rsa46_access_requests
  where user_id=(select auth.uid());
  if v_status is not null then return v_status; end if;
  insert into public.rsa46_access_requests(user_id,email,display_name)
  values((select auth.uid()),v_email,v_name);
  return 'pending';
end $$;
revoke all on function public.rsa46_request_access(text) from public;
grant execute on function public.rsa46_request_access(text) to authenticated;

create or replace function public.rsa46_decide_access(p_user_id uuid,p_approve boolean,p_role text default 'member')
returns text language plpgsql security definer set search_path = '' as $$
declare v_request public.rsa46_access_requests%rowtype; v_email text;
begin
  if (select private.rsa46_role()) is distinct from 'owner' then raise exception 'owner only'; end if;
  if p_role not in ('lead','member','finance','viewer') then raise exception 'invalid role'; end if;
  select * into v_request from public.rsa46_access_requests
  where user_id=p_user_id for update;
  if not found or v_request.status<>'pending' then raise exception 'request is no longer pending'; end if;
  select lower(email) into v_email from auth.users where id=p_user_id;
  if v_email is distinct from v_request.email then raise exception 'account email changed'; end if;
  if v_email=NULL::text /* OWNER_EMAIL */ then raise exception 'owner address cannot request membership'; end if;
  if p_approve then
    insert into public.rsa46_members(user_id,email,role,display_name)
    values(p_user_id,v_email,p_role,v_request.display_name);
  end if;
  update public.rsa46_access_requests
  set status=case when p_approve then 'approved' else 'rejected' end,
      assigned_role=case when p_approve then p_role else null end,
      decided_at=now(),decided_by=(select auth.uid())
  where user_id=p_user_id;
  return case when p_approve then 'approved' else 'rejected' end;
end $$;
revoke all on function public.rsa46_decide_access(uuid,boolean,text) from public;
grant execute on function public.rsa46_decide_access(uuid,boolean,text) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.rsa46_access_requests;
exception when duplicate_object then null; end $$;

commit;
