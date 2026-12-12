-- Original welfare expense amounts are private to the verified owner account.
create table if not exists public.rsa46_owner_expense_baseline (
  budget_id text not null,
  expense_id text not null,
  owner_user_id uuid not null references auth.users(id),
  original_amount numeric(12,2) not null,
  before_latest_adjustment numeric(12,2) not null,
  adjustment_3500 numeric(12,2) not null default 0,
  adjustment_500 numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  primary key (budget_id,expense_id)
);
alter table public.rsa46_owner_expense_baseline enable row level security;
revoke all on public.rsa46_owner_expense_baseline from anon,authenticated;
grant select on public.rsa46_owner_expense_baseline to authenticated;
drop policy if exists "only verified owner reads original expenses" on public.rsa46_owner_expense_baseline;
create policy "only verified owner reads original expenses"
on public.rsa46_owner_expense_baseline for select to authenticated
using (owner_user_id=(select auth.uid()) and owner_user_id=(select user_id from public.rsa46_members where role='owner' and email=NULL::text /* OWNER_EMAIL */));

-- Budget audit snapshots contain old transaction amounts; keep them owner-only.
drop policy if exists "members read records" on public.rsa46_records;
create policy "members read records" on public.rsa46_records for select to authenticated
using ((select private.rsa46_role()) is not null
  and ((select private.rsa46_role()) not in ('advisor','member')
    or ((select private.rsa46_role())='advisor' and kind in ('bookDrafts','summaryDrafts')))
  and (kind<>'activity' or value->>'kind'<>'budget' or (select private.rsa46_role())='owner'));
