-- Aggregate-only project overview for the shared committee account.
-- No task, budget, member, receipt, book or applicant rows are exposed.
begin;

create or replace function public.rsa46_member_project_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if (select private.rsa46_role()) is distinct from 'member' then raise exception 'member only'; end if;
  return jsonb_build_object(
    'taskTotal',(select count(*) from public.rsa46_records
      where kind='tasks' and value->'archived' is distinct from 'true'::jsonb),
    'taskDone',(select count(*) from public.rsa46_records
      where kind='tasks' and value->'archived' is distinct from 'true'::jsonb and value->>'status'='done'),
    'taskProgress',(select count(*) from public.rsa46_records
      where kind='tasks' and value->'archived' is distinct from 'true'::jsonb and value->>'status'='progress'),
    'taskBlocked',(select count(*) from public.rsa46_records
      where kind='tasks' and value->'archived' is distinct from 'true'::jsonb and value->'blocked'='true'::jsonb),
    'departmentCount',(select count(*) from public.rsa46_records
      where kind='departments' and value->'archived' is distinct from 'true'::jsonb),
    'budgetPlanned',(select coalesce(sum(case when jsonb_typeof(value->'planned')='number'
      then (value->>'planned')::numeric else 0 end),0) from public.rsa46_records
      where kind='budget' and value->>'status' is distinct from 'ยกเลิก'),
    'budgetActual',(select coalesce(sum(case when jsonb_typeof(value->'actual')='number'
      then (value->>'actual')::numeric else 0 end),0) from public.rsa46_records
      where kind='budget' and value->>'status' is distinct from 'ยกเลิก')
  );
end $$;

revoke all on function public.rsa46_member_project_overview() from public;
grant execute on function public.rsa46_member_project_overview() to authenticated;

commit;
