-- Role model: owner, project responsible (lead), secretary, shared member,
-- observer and advisor. Run after advisor-review.sql.
begin;

-- A legacy finance account is conservatively demoted to read-only. The owner
-- can subsequently assign that person a deliberate new role.
update public.rsa46_members set role='viewer' where role='finance';
update public.rsa46_invites set role='viewer' where role='finance';

alter table public.rsa46_members drop constraint if exists rsa46_members_role_check;
alter table public.rsa46_members add constraint rsa46_members_role_check
  check (role in ('owner','lead','secretary','member','viewer','advisor'));
alter table public.rsa46_members add column if not exists permissions jsonb not null default '{}'::jsonb
  check (jsonb_typeof(permissions)='object');
alter table public.rsa46_invites drop constraint if exists rsa46_invites_role_check;
alter table public.rsa46_invites add constraint rsa46_invites_role_check
  check (role in ('lead','secretary','member','viewer','advisor'));
alter table public.rsa46_access_requests drop constraint if exists rsa46_access_requests_assigned_role_check;
alter table public.rsa46_access_requests add constraint rsa46_access_requests_assigned_role_check
  check (assigned_role in ('lead','secretary','member','viewer','advisor','finance'));

create or replace function private.rsa46_secretary_scope(scope_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select (m.permissions->>scope_name)='true' from public.rsa46_members m
    where m.user_id=(select auth.uid()) and m.role='secretary'),false)
$$;

create or replace function private.rsa46_can_write(record_kind text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case (select private.rsa46_role())
    when 'owner' then true
    when 'lead' then record_kind in ('tasks','budget','materials','metrics','notes','outcomes','carbon','bookDrafts','summaryDrafts','comments')
    when 'secretary' then
      (record_kind in ('tasks','comments') and (select private.rsa46_secretary_scope('tasks')))
      or (record_kind='notes' and (select private.rsa46_secretary_scope('aar')))
      or (record_kind in ('metrics','outcomes','carbon','assessmentSettings')
        and (select private.rsa46_secretary_scope('evaluation')))
    else false
  end
$$;

-- Shared members cannot access workbooks, budgets, receipts, drafts, or project records.
drop policy if exists "members read records" on public.rsa46_records;
create policy "members read records" on public.rsa46_records for select to authenticated
using ((select private.rsa46_role()) is not null and
  ((select private.rsa46_role()) not in ('advisor','member')
    or ((select private.rsa46_role())='advisor' and kind in ('bookDrafts','summaryDrafts'))));
drop policy if exists "members read own roster" on public.rsa46_members;
create policy "members read own roster" on public.rsa46_members for select to authenticated
using ((select private.rsa46_role()) is not null and
  ((select private.rsa46_role()) not in ('advisor','member') or user_id=(select auth.uid())));

drop policy if exists "members read photos" on public.rsa46_photos;
create policy "members read photos" on public.rsa46_photos for select to authenticated
using ((select private.rsa46_role()) in ('owner','lead','secretary','viewer')
  or ((select private.rsa46_role())='advisor' and storage_path like 'book/%'));
drop policy if exists "members upload photos" on public.rsa46_photos;
create policy "members upload photos" on public.rsa46_photos for insert to authenticated
with check ((select private.rsa46_role()) in ('owner','lead') and uploaded_by=(select auth.uid()));
drop policy if exists "rsa46 private photo read" on storage.objects;
create policy "rsa46 private photo read" on storage.objects for select to authenticated
using (bucket_id='rsa46-private' and
  ((select private.rsa46_role()) in ('owner','lead','secretary','viewer')
    or ((select private.rsa46_role())='advisor' and name like 'book/%')));
drop policy if exists "rsa46 private photo upload" on storage.objects;
create policy "rsa46 private photo upload" on storage.objects for insert to authenticated
with check (bucket_id='rsa46-private' and (select private.rsa46_role()) in ('owner','lead'));

drop policy if exists "members read signing slots" on public.rsa46_approval_slots;
create policy "members read signing slots" on public.rsa46_approval_slots for select to authenticated
using ((select private.rsa46_role()) not in ('member') and (select private.rsa46_role()) is not null);
drop policy if exists "members read explicit approvals" on public.rsa46_approvals;
create policy "members read explicit approvals" on public.rsa46_approvals for select to authenticated
using ((select private.rsa46_role()) not in ('member') and (select private.rsa46_role()) is not null);
drop policy if exists "members read approval history" on public.rsa46_approval_events;
create policy "members read approval history" on public.rsa46_approval_events for select to authenticated
using ((select private.rsa46_role()) not in ('member') and (select private.rsa46_role()) is not null);
drop policy if exists "members read book review rounds" on public.rsa46_book_review_rounds;
create policy "members read book review rounds" on public.rsa46_book_review_rounds for select to authenticated
using ((select private.rsa46_role()) not in ('member') and (select private.rsa46_role()) is not null);

drop policy if exists "owner grants applicant reviewers" on public.rsa46_applicant_reviewers;
drop policy if exists "owner revokes applicant reviewers" on public.rsa46_applicant_reviewers;
drop policy if exists "owner and named reviewers read applicants" on public.rsa46_applicants;
create policy "owner and named reviewers read applicants" on public.rsa46_applicants for select to authenticated
using ((select private.rsa46_role()) in ('owner','lead'));
drop policy if exists "named applicant reviewers read selection" on public.rsa46_applicant_selection;
create policy "named applicant reviewers read selection" on public.rsa46_applicant_selection for select to authenticated
using ((select private.rsa46_role()) in ('owner','lead'));
drop policy if exists "named applicant reviewers read votes" on public.rsa46_applicant_selection_votes;
create policy "named applicant reviewers read votes" on public.rsa46_applicant_selection_votes for select to authenticated
using ((select private.rsa46_role()) in ('owner','lead'));
drop policy if exists "named applicant reviewers read decisions" on public.rsa46_applicant_decisions;
create policy "named applicant reviewers read decisions" on public.rsa46_applicant_decisions for select to authenticated
using ((select private.rsa46_role()) in ('owner','lead'));
drop policy if exists "named applicant reviewers read selection history" on public.rsa46_applicant_selection_events;
create policy "named applicant reviewers read selection history" on public.rsa46_applicant_selection_events for select to authenticated
using ((select private.rsa46_role()) in ('owner','lead'));
create or replace function public.rsa46_get_applicant_photo(p_applicant_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if coalesce((select private.rsa46_role()) in ('owner','lead'),false)=false
    then raise exception 'reviewer access required' using errcode='42501'; end if;
  select jsonb_build_object('mime',p.mime,'base64',encode(p.content,'base64')) into result
    from private.rsa46_applicant_photo_bytes p where p.applicant_id=p_applicant_id;
  return result;
end $$;

-- Receipt review is a separate ledger; a secretary never edits the amount.
create table if not exists public.rsa46_receipt_reviews(
  budget_id text not null,
  expense_id text not null,
  status text not null check(status in ('verified','needs_info')),
  note text not null default '' check(length(note)<=500),
  reviewed_by uuid not null references public.rsa46_members(user_id),
  reviewed_at timestamptz not null default clock_timestamp(),
  primary key(budget_id,expense_id)
);
create table if not exists public.rsa46_receipt_review_events(
  id bigint generated always as identity primary key,
  budget_id text not null,expense_id text not null,
  status text not null, note text not null,
  actor_user_id uuid not null references public.rsa46_members(user_id),
  occurred_at timestamptz not null default clock_timestamp()
);
alter table public.rsa46_receipt_reviews enable row level security;
alter table public.rsa46_receipt_review_events enable row level security;
revoke all on public.rsa46_receipt_reviews,public.rsa46_receipt_review_events from anon,authenticated;
grant select on public.rsa46_receipt_reviews,public.rsa46_receipt_review_events to authenticated;
create policy "receipt reviewers read reviews" on public.rsa46_receipt_reviews for select to authenticated
using ((select private.rsa46_role()) in ('owner','lead','secretary','viewer'));
create policy "receipt reviewers read history" on public.rsa46_receipt_review_events for select to authenticated
using ((select private.rsa46_role()) in ('owner','lead','secretary','viewer'));

create or replace function public.rsa46_review_receipt(
  p_budget_id text,p_expense_id text,p_status text,p_note text default ''
) returns void language plpgsql security definer set search_path = '' as $$
declare v_record public.rsa46_records%rowtype; v_entry jsonb;
begin
  if coalesce((select private.rsa46_role()) in ('owner','lead'),false)=false
    and coalesce(((select private.rsa46_role())='secretary' and (select private.rsa46_secretary_scope('receipts'))),false)=false
    then raise exception 'receipt review permission required'; end if;
  if p_status is null or p_status not in ('verified','needs_info') or length(coalesce(p_note,''))>500 then raise exception 'invalid review'; end if;
  select * into v_record from public.rsa46_records where kind='budget' and id=p_budget_id for share;
  if not found then raise exception 'budget item not found'; end if;
  select item into v_entry from jsonb_array_elements(coalesce(v_record.value->'transactions','[]'::jsonb)) item
    where item->>'id'=p_expense_id and coalesce((item->>'voided')::boolean,false)=false;
  if v_entry is null then raise exception 'active expense not found'; end if;
  if p_status='verified' and jsonb_array_length(coalesce(v_entry->'receiptIds','[]'::jsonb))=0
    then raise exception 'cannot verify expense without receipt'; end if;
  insert into public.rsa46_receipt_reviews(budget_id,expense_id,status,note,reviewed_by)
  values(p_budget_id,p_expense_id,p_status,coalesce(p_note,''),(select auth.uid()))
  on conflict(budget_id,expense_id) do update set status=excluded.status,note=excluded.note,
    reviewed_by=excluded.reviewed_by,reviewed_at=clock_timestamp();
  insert into public.rsa46_receipt_review_events(budget_id,expense_id,status,note,actor_user_id)
  values(p_budget_id,p_expense_id,p_status,coalesce(p_note,''),(select auth.uid()));
end $$;
revoke all on function public.rsa46_review_receipt(text,text,text,text) from public;
grant execute on function public.rsa46_review_receipt(text,text,text,text) to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.rsa46_receipt_reviews;
exception when duplicate_object then null; end $$;

-- Recreate the owner approval RPC so finance cannot be newly assigned.
create or replace function public.rsa46_decide_access(p_user_id uuid,p_approve boolean,p_role text default 'member')
returns text language plpgsql security definer set search_path = '' as $$
declare v_request public.rsa46_access_requests%rowtype; v_email text;
begin
  if (select private.rsa46_role()) is distinct from 'owner' then raise exception 'owner only'; end if;
  if p_role not in ('lead','secretary','member','viewer','advisor') then raise exception 'invalid role'; end if;
  select * into v_request from public.rsa46_access_requests where user_id=p_user_id for update;
  if not found or v_request.status<>'pending' then raise exception 'request is no longer pending'; end if;
  select lower(email) into v_email from auth.users where id=p_user_id;
  if v_email is distinct from v_request.email then raise exception 'account email changed'; end if;
  if v_email=NULL::text /* OWNER_EMAIL */ then raise exception 'owner address cannot request membership'; end if;
  if p_approve then
    insert into public.rsa46_members(user_id,email,role,display_name)
    values(p_user_id,v_email,p_role,v_request.display_name);
  end if;
  update public.rsa46_access_requests set
    status=case when p_approve then 'approved' else 'rejected' end,
    assigned_role=case when p_approve then p_role else null end,
    decided_at=now(),decided_by=(select auth.uid()) where user_id=p_user_id;
  return case when p_approve then 'approved' else 'rejected' end;
end $$;
revoke all on function public.rsa46_decide_access(uuid,boolean,text) from public;
grant execute on function public.rsa46_decide_access(uuid,boolean,text) to authenticated;
commit;
