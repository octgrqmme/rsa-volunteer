-- R-SA Sci 46: advisor-only access and an explicit send-for-signature step.
-- Run after access-requests.sql and signing-revocation.sql. Safe to re-run.
begin;

do $$ declare c record; begin
  for c in select conname from pg_constraint
    where conrelid='public.rsa46_members'::regclass and contype='c'
      and pg_get_constraintdef(oid) like '%role%'
  loop execute format('alter table public.rsa46_members drop constraint %I',c.conname); end loop;
end $$;
alter table public.rsa46_members add constraint rsa46_members_role_check
  check (role in ('owner','lead','member','finance','viewer','advisor'));

do $$ declare c record; begin
  for c in select conname from pg_constraint
    where conrelid='public.rsa46_access_requests'::regclass and contype='c'
      and pg_get_constraintdef(oid) like '%assigned_role%'
  loop execute format('alter table public.rsa46_access_requests drop constraint %I',c.conname); end loop;
end $$;
alter table public.rsa46_access_requests add constraint rsa46_access_requests_assigned_role_check
  check (assigned_role in ('lead','member','finance','viewer','advisor'));

create or replace function public.rsa46_decide_access(p_user_id uuid,p_approve boolean,p_role text default 'member')
returns text language plpgsql security definer set search_path = '' as $$
declare v_request public.rsa46_access_requests%rowtype; v_email text;
begin
  if (select private.rsa46_role()) is distinct from 'owner' then raise exception 'owner only'; end if;
  if p_role not in ('lead','member','finance','viewer','advisor') then raise exception 'invalid role'; end if;
  select * into v_request from public.rsa46_access_requests where user_id=p_user_id for update;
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

-- An advisor can inspect the proposal and the connected summary, but not
-- operational tasks, budget ledger, receipts, activity/audit records or roster.
drop policy if exists "members read records" on public.rsa46_records;
create policy "members read records" on public.rsa46_records for select to authenticated
  using ((select private.rsa46_role()) is not null and
    ((select private.rsa46_role()) <> 'advisor' or kind in ('bookDrafts','summaryDrafts')));
drop policy if exists "members read own roster" on public.rsa46_members;
create policy "members read own roster" on public.rsa46_members for select to authenticated
  using ((select private.rsa46_role()) is not null and
    ((select private.rsa46_role()) <> 'advisor' or user_id=(select auth.uid())));
drop policy if exists "members read photos" on public.rsa46_photos;
create policy "members read photos" on public.rsa46_photos for select to authenticated
  using ((select private.rsa46_role()) is not null and
    ((select private.rsa46_role()) <> 'advisor' or storage_path like 'book/%'));
drop policy if exists "rsa46 private photo read" on storage.objects;
create policy "rsa46 private photo read" on storage.objects for select to authenticated
  using (bucket_id='rsa46-private' and (select private.rsa46_role()) is not null and
    ((select private.rsa46_role()) <> 'advisor' or name like 'book/%'));

create table if not exists public.rsa46_book_review_rounds (
  id uuid primary key default gen_random_uuid(),
  book_kind text not null check (book_kind in ('proposal','summary')),
  draft_version integer not null check (draft_version > 0),
  draft_sha256 text not null check (draft_sha256 ~ '^[a-f0-9]{64}$'),
  submitted_by uuid not null references public.rsa46_members(user_id),
  submitted_at timestamptz not null default clock_timestamp(),
  unique(book_kind,draft_version,draft_sha256)
);
alter table public.rsa46_book_review_rounds enable row level security;
drop policy if exists "members read book review rounds" on public.rsa46_book_review_rounds;
create policy "members read book review rounds" on public.rsa46_book_review_rounds
  for select to authenticated using ((select private.rsa46_role()) is not null);
revoke all on public.rsa46_book_review_rounds from anon, authenticated;
grant select on public.rsa46_book_review_rounds to authenticated;

create or replace function public.rsa46_submit_book_for_signing(p_book_kind text,p_version integer)
returns public.rsa46_book_review_rounds
language plpgsql security definer set search_path = '' as $$
declare v_draft public.rsa46_records%rowtype; v_digest text; v_result public.rsa46_book_review_rounds%rowtype;
begin
  if (select private.rsa46_role()) is distinct from 'owner' then raise exception 'owner only'; end if;
  if p_book_kind not in ('proposal','summary') then raise exception 'invalid book kind'; end if;
  select * into v_draft from public.rsa46_records
    where kind=case p_book_kind when 'proposal' then 'bookDrafts' else 'summaryDrafts' end
      and id=case p_book_kind when 'proposal' then 'rsa-proposal' else 'rsa-summary' end
    for share;
  if not found or v_draft.version is distinct from p_version then
    raise exception 'book version changed; review latest draft';
  end if;
  if not exists(select 1 from public.rsa46_approval_slots
                where book_kind=p_book_kind and signer_user_id is not null) then
    raise exception 'assign at least one signer first';
  end if;
  v_digest := encode(sha256(convert_to(v_draft.value->>'payloadJson','UTF8')),'hex');
  insert into public.rsa46_book_review_rounds(book_kind,draft_version,draft_sha256,submitted_by)
  values(p_book_kind,p_version,v_digest,(select auth.uid()))
  on conflict (book_kind,draft_version,draft_sha256) do update
    set submitted_at=public.rsa46_book_review_rounds.submitted_at
  returning * into v_result;
  return v_result;
end $$;
revoke all on function public.rsa46_submit_book_for_signing(text,integer) from public;
grant execute on function public.rsa46_submit_book_for_signing(text,integer) to authenticated;

-- The original approval RPC is security-definer. Gate it on the exact
-- submitted draft digest as well as the assigned signer and private autograph.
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
  select * into v_profile from public.rsa46_signature_profiles where user_id=(select auth.uid());
  if not found then raise exception 'save your autograph first'; end if;
  v_kind := case v_slot.book_kind when 'proposal' then 'bookDrafts' else 'summaryDrafts' end;
  select * into v_draft from public.rsa46_records
    where kind=v_kind and id=case v_slot.book_kind when 'proposal' then 'rsa-proposal' else 'rsa-summary' end
    for share;
  if not found or v_draft.version is distinct from p_version then
    raise exception 'book version changed; review the latest draft';
  end if;
  v_digest := encode(sha256(convert_to(v_draft.value->>'payloadJson','UTF8')),'hex');
  if not exists(select 1 from public.rsa46_book_review_rounds
                where book_kind=v_slot.book_kind and draft_version=p_version
                  and draft_sha256=v_digest) then
    raise exception 'book has not been sent for signing';
  end if;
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
end $$;
revoke all on function public.rsa46_approve_slot(uuid,integer) from public;
grant execute on function public.rsa46_approve_slot(uuid,integer) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.rsa46_book_review_rounds;
exception when duplicate_object then null; end $$;

commit;
