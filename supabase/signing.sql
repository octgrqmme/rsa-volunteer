-- Run once in R-SASci46 after schema.sql. Safe to re-run.
-- A saved autograph is private until its owner explicitly approves one
-- version of a book. Approved snapshots are immutable audit records.

create table if not exists public.rsa46_signature_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  signature_png text not null check (
    length(signature_png) between 100 and 120000
    and signature_png ~ '^data:image/png;base64,[A-Za-z0-9+/=]+$'
  ),
  updated_at timestamptz not null default now()
);

create table if not exists public.rsa46_approval_slots (
  id uuid primary key default gen_random_uuid(),
  book_kind text not null check (book_kind in ('proposal','summary')),
  slot_kind text not null check (slot_kind in ('responsible','president','advisor')),
  position integer not null default 0 check (position between 0 and 99),
  signer_user_id uuid references public.rsa46_members(user_id),
  display_name text not null default '' check (length(display_name) <= 160),
  position_title text not null default '' check (length(position_title) <= 200),
  created_at timestamptz not null default now(),
  unique(book_kind,slot_kind,position)
);

create table if not exists public.rsa46_approvals (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.rsa46_approval_slots(id),
  book_kind text not null check (book_kind in ('proposal','summary')),
  draft_version integer not null check (draft_version > 0),
  draft_sha256 text not null check (draft_sha256 ~ '^[a-f0-9]{64}$'),
  signer_user_id uuid not null references auth.users(id),
  display_name text not null,
  position_title text not null,
  signature_png text not null,
  approved_at timestamptz not null default now(),
  unique(slot_id,draft_version,draft_sha256)
);

alter table public.rsa46_signature_profiles enable row level security;
alter table public.rsa46_approval_slots enable row level security;
alter table public.rsa46_approvals enable row level security;

drop policy if exists "signer reads own autograph" on public.rsa46_signature_profiles;
create policy "signer reads own autograph" on public.rsa46_signature_profiles for select to authenticated
using (user_id=(select auth.uid()) and (select private.rsa46_role()) is not null);
drop policy if exists "signer saves own autograph" on public.rsa46_signature_profiles;
create policy "signer saves own autograph" on public.rsa46_signature_profiles for insert to authenticated
with check (user_id=(select auth.uid()) and (select private.rsa46_role()) is not null);
drop policy if exists "signer replaces own autograph" on public.rsa46_signature_profiles;
create policy "signer replaces own autograph" on public.rsa46_signature_profiles for update to authenticated
using (user_id=(select auth.uid()) and (select private.rsa46_role()) is not null)
with check (user_id=(select auth.uid()) and (select private.rsa46_role()) is not null);
drop policy if exists "signer removes own autograph" on public.rsa46_signature_profiles;
create policy "signer removes own autograph" on public.rsa46_signature_profiles for delete to authenticated
using (user_id=(select auth.uid()) and (select private.rsa46_role()) is not null);

drop policy if exists "members read signing slots" on public.rsa46_approval_slots;
create policy "members read signing slots" on public.rsa46_approval_slots for select to authenticated
using ((select private.rsa46_role()) is not null);
drop policy if exists "owner sets signing slots" on public.rsa46_approval_slots;
create policy "owner sets signing slots" on public.rsa46_approval_slots for all to authenticated
using ((select private.rsa46_role())='owner') with check ((select private.rsa46_role())='owner');

drop policy if exists "members read explicit approvals" on public.rsa46_approvals;
create policy "members read explicit approvals" on public.rsa46_approvals for select to authenticated
using ((select private.rsa46_role()) is not null);
revoke insert, update, delete on public.rsa46_approvals from anon, authenticated;
grant select on public.rsa46_approvals to authenticated;
grant select, insert, update, delete on public.rsa46_signature_profiles to authenticated;
grant select, insert, update, delete on public.rsa46_approval_slots to authenticated;

create or replace function public.rsa46_approve_slot(p_slot uuid, p_version integer)
returns public.rsa46_approvals
language plpgsql security definer set search_path = '' as $$
declare
  v_slot public.rsa46_approval_slots%rowtype;
  v_draft public.rsa46_records%rowtype;
  v_profile public.rsa46_signature_profiles%rowtype;
  v_result public.rsa46_approvals%rowtype;
  v_kind text;
begin
  if (select private.rsa46_role()) is null then raise exception 'membership required'; end if;
  select * into v_slot from public.rsa46_approval_slots where id=p_slot for update;
  if not found then raise exception 'signing slot not found'; end if;
  if v_slot.signer_user_id is distinct from (select auth.uid()) then
    raise exception 'only assigned signer may approve';
  end if;
  if trim(v_slot.display_name)='' or trim(v_slot.position_title)='' then
    raise exception 'signer name and position required';
  end if;
  select * into v_profile from public.rsa46_signature_profiles
  where user_id=(select auth.uid());
  if not found then raise exception 'save your autograph first'; end if;
  v_kind := case v_slot.book_kind when 'proposal' then 'bookDrafts' else 'summaryDrafts' end;
  select * into v_draft from public.rsa46_records
  where kind=v_kind and id=case v_slot.book_kind when 'proposal' then 'rsa-proposal' else 'rsa-summary' end
  for share;
  if not found or v_draft.version is distinct from p_version then
    raise exception 'book version changed; review the latest draft';
  end if;
  insert into public.rsa46_approvals
    (slot_id,book_kind,draft_version,draft_sha256,signer_user_id,display_name,position_title,signature_png)
  values
    (v_slot.id,v_slot.book_kind,v_draft.version,
     encode(sha256(convert_to(v_draft.value->>'payloadJson','UTF8')),'hex'),
     (select auth.uid()),v_slot.display_name,v_slot.position_title,v_profile.signature_png)
  on conflict (slot_id,draft_version,draft_sha256) do nothing
  returning * into v_result;
  if v_result.id is null then raise exception 'this version is already approved'; end if;
  return v_result;
end
$$;
revoke all on function public.rsa46_approve_slot(uuid,integer) from public;
grant execute on function public.rsa46_approve_slot(uuid,integer) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.rsa46_approval_slots;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.rsa46_approvals;
exception when duplicate_object then null; end $$;
