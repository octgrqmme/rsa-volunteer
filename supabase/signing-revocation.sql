-- Run in the R-SASci46 SQL Editor after signing.sql. Safe to re-run.
-- Keep every approval snapshot; only active approvals may be stamped into exports.

begin;

alter table public.rsa46_approvals
  add column if not exists revoked_at timestamptz,
  add column if not exists revoked_by uuid references auth.users(id),
  add column if not exists revoke_reason text;

alter table public.rsa46_approvals
  drop constraint if exists rsa46_approvals_slot_id_draft_version_draft_sha256_key;

create unique index if not exists rsa46_one_active_approval
  on public.rsa46_approvals(slot_id,draft_version,draft_sha256)
  where revoked_at is null;

create table if not exists public.rsa46_approval_events (
  id uuid primary key default gen_random_uuid(),
  approval_id uuid not null references public.rsa46_approvals(id),
  slot_id uuid not null references public.rsa46_approval_slots(id),
  book_kind text not null check (book_kind in ('proposal','summary')),
  draft_version integer not null check (draft_version > 0),
  event_kind text not null check (event_kind in ('approved','revoked')),
  actor_user_id uuid not null references auth.users(id),
  display_name text not null,
  position_title text not null,
  reason text not null default '',
  occurred_at timestamptz not null default clock_timestamp(),
  unique(approval_id,event_kind)
);

alter table public.rsa46_approval_events enable row level security;
drop policy if exists "members read approval history" on public.rsa46_approval_events;
create policy "members read approval history" on public.rsa46_approval_events
  for select to authenticated using ((select private.rsa46_role()) is not null);
revoke insert, update, delete on public.rsa46_approval_events from anon, authenticated;
grant select on public.rsa46_approval_events to authenticated;

-- Preserve approvals made before this migration in the history view.
insert into public.rsa46_approval_events
  (approval_id,slot_id,book_kind,draft_version,event_kind,actor_user_id,
   display_name,position_title,occurred_at)
select id,slot_id,book_kind,draft_version,'approved',signer_user_id,
       display_name,position_title,approved_at
from public.rsa46_approvals
on conflict (approval_id,event_kind) do nothing;

create or replace function public.rsa46_approve_slot(p_slot uuid, p_version integer)
returns public.rsa46_approvals
language plpgsql security definer set search_path = '' as $$
declare
  v_slot public.rsa46_approval_slots%rowtype;
  v_draft public.rsa46_records%rowtype;
  v_profile public.rsa46_signature_profiles%rowtype;
  v_result public.rsa46_approvals%rowtype;
  v_kind text;
  v_digest text;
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
  v_digest := encode(sha256(convert_to(v_draft.value->>'payloadJson','UTF8')),'hex');
  if exists (select 1 from public.rsa46_approvals
             where slot_id=p_slot and draft_version=p_version
               and draft_sha256=v_digest and revoked_at is null) then
    raise exception 'this version is already approved';
  end if;
  insert into public.rsa46_approvals
    (slot_id,book_kind,draft_version,draft_sha256,signer_user_id,
     display_name,position_title,signature_png)
  values
    (v_slot.id,v_slot.book_kind,v_draft.version,v_digest,(select auth.uid()),
     v_slot.display_name,v_slot.position_title,v_profile.signature_png)
  returning * into v_result;
  insert into public.rsa46_approval_events
    (approval_id,slot_id,book_kind,draft_version,event_kind,actor_user_id,
     display_name,position_title,occurred_at)
  values
    (v_result.id,v_result.slot_id,v_result.book_kind,v_result.draft_version,
     'approved',(select auth.uid()),v_result.display_name,v_result.position_title,
     v_result.approved_at);
  return v_result;
end
$$;
revoke all on function public.rsa46_approve_slot(uuid,integer) from public;
grant execute on function public.rsa46_approve_slot(uuid,integer) to authenticated;

create or replace function public.rsa46_revoke_approval(p_approval uuid, p_reason text)
returns public.rsa46_approvals
language plpgsql security definer set search_path = '' as $$
declare
  v_slot public.rsa46_approval_slots%rowtype;
  v_result public.rsa46_approvals%rowtype;
  v_reason text := trim(coalesce(p_reason,''));
begin
  if (select private.rsa46_role()) is null then raise exception 'membership required'; end if;
  if length(v_reason) < 3 or length(v_reason) > 500 then
    raise exception 'reason must be 3 to 500 characters';
  end if;
  select * into v_result from public.rsa46_approvals where id=p_approval;
  if not found then raise exception 'approval not found'; end if;
  select * into v_slot from public.rsa46_approval_slots
    where id=v_result.slot_id for update;
  select * into v_result from public.rsa46_approvals
    where id=p_approval for update;
  if v_result.revoked_at is not null then raise exception 'approval already revoked'; end if;
  if v_result.signer_user_id is distinct from (select auth.uid())
     and (select private.rsa46_role()) <> 'owner' then
    raise exception 'only the signer or owner may revoke approval';
  end if;
  update public.rsa46_approvals
    set revoked_at=clock_timestamp(),revoked_by=(select auth.uid()),
        revoke_reason=v_reason
    where id=p_approval
    returning * into v_result;
  insert into public.rsa46_approval_events
    (approval_id,slot_id,book_kind,draft_version,event_kind,actor_user_id,
     display_name,position_title,reason,occurred_at)
  values
    (v_result.id,v_result.slot_id,v_result.book_kind,v_result.draft_version,
     'revoked',(select auth.uid()),v_result.display_name,v_result.position_title,
     v_reason,v_result.revoked_at);
  return v_result;
end
$$;
revoke all on function public.rsa46_revoke_approval(uuid,text) from public;
grant execute on function public.rsa46_revoke_approval(uuid,text) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.rsa46_approval_events;
exception when duplicate_object then null; end $$;

commit;
