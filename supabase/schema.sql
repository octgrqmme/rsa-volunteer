-- R-SA Sci 46: run in a NEW Supabase project with a locally configured owner.
-- Do not run against the legacy SAMO Proposal Studio project: this workspace is separate.
-- Tables are private by default. The owner is granted only after Supabase Auth
-- has confirmed control of the email address; an unverified email is insufficient.

create schema if not exists private;
grant usage on schema private to authenticated;

create table if not exists public.rsa46_invites (
  email text primary key,
  role text not null check (role in ('lead','member','finance','viewer')),
  department_id text,
  invited_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.rsa46_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null check (role in ('owner','lead','member','finance','viewer')),
  department_id text,
  joined_at timestamptz not null default now()
);

create or replace function private.rsa46_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.rsa46_members where user_id = (select auth.uid())
$$;

create or replace function private.rsa46_can_write(record_kind text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case (select private.rsa46_role())
    when 'owner' then true
    when 'finance' then record_kind in ('tasks','budget','materials','notes','comments')
    when 'lead' then record_kind in ('tasks','budget','materials','metrics','notes','outcomes','carbon','bookDrafts','summaryDrafts','comments')
    when 'member' then record_kind in ('tasks','notes','comments')
    else false
  end
$$;

create or replace function private.rsa46_claim_member() returns trigger
language plpgsql security definer set search_path = '' as $$
declare invitation public.rsa46_invites%rowtype;
begin
  if new.email is null or new.email_confirmed_at is null then return new; end if;
  if lower(new.email) = NULL::text /* OWNER_EMAIL */ then
    insert into public.rsa46_members(user_id,email,role)
    values(new.id,lower(new.email),'owner')
    on conflict (user_id) do update set role='owner', email=excluded.email;
    return new;
  end if;
  select * into invitation from public.rsa46_invites where email=lower(new.email);
  if found then
    insert into public.rsa46_members(user_id,email,role,department_id)
    values(new.id,lower(new.email),invitation.role,invitation.department_id)
    on conflict (user_id) do update set email=excluded.email;
  end if;
  return new;
end
$$;

drop trigger if exists rsa46_claim_member on auth.users;
create trigger rsa46_claim_member after insert or update of email,email_confirmed_at on auth.users
for each row execute function private.rsa46_claim_member();

create or replace function private.rsa46_join_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare verified_email text; invitation public.rsa46_invites%rowtype; assigned_role text;
begin
  select lower(email) into verified_email from auth.users
  where id=(select auth.uid()) and email_confirmed_at is not null;
  if verified_email is null then raise exception 'confirmed email required'; end if;
  if verified_email=NULL::text /* OWNER_EMAIL */ then
    insert into public.rsa46_members(user_id,email,role)
    values((select auth.uid()),verified_email,'owner')
    on conflict(user_id) do update set email=excluded.email,role='owner';
    return 'owner';
  end if;
  select * into invitation from public.rsa46_invites where email=verified_email;
  if not found then raise exception 'invitation required'; end if;
  insert into public.rsa46_members(user_id,email,role,department_id)
  values((select auth.uid()),verified_email,invitation.role,invitation.department_id)
  on conflict(user_id) do update set email=excluded.email;
  select role into assigned_role from public.rsa46_members where user_id=(select auth.uid());
  return assigned_role;
end
$$;
revoke all on function private.rsa46_join_invite() from public;
grant execute on function private.rsa46_join_invite() to authenticated;

-- Only this invoker wrapper is exposed through PostgREST. The privileged
-- implementation stays outside the API schemas and verifies auth.users itself.
create or replace function public.rsa46_join() returns text
language sql security invoker set search_path = '' as $$
  select private.rsa46_join_invite()
$$;
revoke all on function public.rsa46_join() from public;
grant execute on function public.rsa46_join() to authenticated;

create table if not exists public.rsa46_meta (
  id text primary key default 'rsa46' check (id='rsa46'),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.rsa46_records (
  kind text not null check (kind in ('tasks','departments','budget','materials','metrics','decisions','notes','outcomes','carbon','bookSections','assessmentSettings','bookDrafts','summaryDrafts','comments','activity')),
  id text not null,
  version integer not null check (version > 0),
  value jsonb not null check (jsonb_typeof(value)='object'),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key(kind,id)
);

create table if not exists public.rsa46_photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique,
  filename text not null,
  mime text not null check (mime in ('image/jpeg','image/png','image/webp')),
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.rsa46_invites enable row level security;
alter table public.rsa46_members enable row level security;
alter table public.rsa46_meta enable row level security;
alter table public.rsa46_records enable row level security;
alter table public.rsa46_photos enable row level security;

create policy "members read own roster" on public.rsa46_members for select to authenticated
using ((select private.rsa46_role()) is not null);
create policy "owner manages roster" on public.rsa46_members for all to authenticated
using ((select private.rsa46_role())='owner') with check ((select private.rsa46_role())='owner');
create policy "owner manages invitations" on public.rsa46_invites for all to authenticated
using ((select private.rsa46_role())='owner') with check ((select private.rsa46_role())='owner');
create policy "members read metadata" on public.rsa46_meta for select to authenticated
using ((select private.rsa46_role()) is not null);
create policy "owner writes metadata" on public.rsa46_meta for all to authenticated
using ((select private.rsa46_role())='owner') with check ((select private.rsa46_role())='owner');
create policy "members read records" on public.rsa46_records for select to authenticated
using ((select private.rsa46_role()) is not null);
create policy "per-role insert records" on public.rsa46_records for insert to authenticated
with check (kind<>'activity' and (select private.rsa46_can_write(kind)) and updated_by=(select auth.uid()));
create policy "per-role update records" on public.rsa46_records for update to authenticated
using (kind<>'activity' and (select private.rsa46_can_write(kind)))
with check (kind<>'activity' and (select private.rsa46_can_write(kind)) and updated_by=(select auth.uid()));
create policy "owner deletes records" on public.rsa46_records for delete to authenticated
using (kind<>'activity' and (select private.rsa46_role())='owner');
create policy "members read photos" on public.rsa46_photos for select to authenticated
using ((select private.rsa46_role()) is not null);
create policy "members upload photos" on public.rsa46_photos for insert to authenticated
with check ((select private.rsa46_role()) in ('owner','lead','member') and uploaded_by=(select auth.uid()));
create policy "owner deletes photos" on public.rsa46_photos for delete to authenticated
using ((select private.rsa46_role())='owner');

create or replace function private.rsa46_guard_record() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='UPDATE' and (new.kind<>old.kind or new.id<>old.id or new.version<>old.version+1) then
    raise exception 'record revision conflict';
  end if;
  new.updated_at=now();
  return new;
end
$$;
drop trigger if exists rsa46_guard_record on public.rsa46_records;
create trigger rsa46_guard_record before update on public.rsa46_records
for each row execute function private.rsa46_guard_record();

create or replace function private.rsa46_audit_record() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind<>'activity' then
    insert into public.rsa46_records(kind,id,version,value,updated_by)
    values('activity',gen_random_uuid()::text,1,
      jsonb_build_object('time',now(),'action',tg_op,'kind',new.kind,'recordId',new.id,
                         'actor',new.updated_by,'before',case when tg_op='UPDATE' then old.value else null end,
                         'after',new.value),new.updated_by);
  end if;
  return new;
end
$$;
drop trigger if exists rsa46_audit_record on public.rsa46_records;
create trigger rsa46_audit_record after insert or update on public.rsa46_records
for each row execute function private.rsa46_audit_record();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('rsa46-private','rsa46-private',false,8388608,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "rsa46 private photo read" on storage.objects for select to authenticated
using (bucket_id='rsa46-private' and (select private.rsa46_role()) is not null);
create policy "rsa46 private photo upload" on storage.objects for insert to authenticated
with check (bucket_id='rsa46-private' and (select private.rsa46_role()) in ('owner','lead','member'));
create policy "rsa46 private photo delete" on storage.objects for delete to authenticated
using (bucket_id='rsa46-private' and (select private.rsa46_role())='owner');

-- Realtime is used only after a confirmed member session and RLS authorization.
alter publication supabase_realtime add table public.rsa46_records;
