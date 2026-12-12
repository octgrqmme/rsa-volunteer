-- Read-only budget overview for approved advisors. The source ledger RLS stays
-- closed; this RPC returns only fields needed to review the plan and totals.
begin;

create or replace function public.rsa46_advisor_budget() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select private.rsa46_role()) is distinct from 'advisor' then
    raise exception 'advisor role required' using errcode='42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',r.id,
      'version',r.version,
      'title',r.value->>'title',
      'department',r.value->>'department',
      'category',r.value->>'category',
      'quantity',r.value->'quantity',
      'unit',r.value->>'unit',
      'unitPrice',r.value->'unitPrice',
      'planned',r.value->'planned',
      'actual',r.value->'actual',
      'status',r.value->>'status'
    ) order by r.id)
    from public.rsa46_records r where r.kind='budget'
  ),'[]'::jsonb);
end $$;

revoke all on function public.rsa46_advisor_budget() from public;
grant execute on function public.rsa46_advisor_budget() to authenticated;

commit;
