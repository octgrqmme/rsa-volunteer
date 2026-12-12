-- Repair the installed rename function without touching budget records.
-- COALESCE is a PostgreSQL expression, not a pg_catalog function.
do $$
declare
  v_definition text;
begin
  select pg_catalog.pg_get_functiondef(
    'public.rsa46_rename_budget_category(text,text,jsonb)'::pg_catalog.regprocedure
  ) into v_definition;
  if v_definition is null then
    raise exception 'budget category rename function not found';
  end if;
  if pg_catalog.strpos(v_definition, 'pg_catalog.coalesce(') = 0 then
    raise notice 'budget category rename function already repaired';
    return;
  end if;
  execute pg_catalog.replace(v_definition, 'pg_catalog.coalesce(', 'coalesce(');
end $$;
