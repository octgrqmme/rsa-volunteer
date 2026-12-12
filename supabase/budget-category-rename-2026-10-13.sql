-- Rename a budget category as one transaction. No budget amounts, payments,
-- receipts, departments, or proposal-book drafts are changed.
create or replace function public.rsa46_rename_budget_category(
  p_old_name text,
  p_new_name text,
  p_expected jsonb
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_old text := pg_catalog.btrim(p_old_name);
  v_new text := pg_catalog.btrim(p_new_name);
  v_row record;
  v_count integer := 0;
  v_expected_count integer;
  v_updated integer;
begin
  if coalesce((select private.rsa46_role()), '') not in ('owner','lead') then
    raise exception 'not allowed to rename budget categories' using errcode = '42501';
  end if;
  if v_old in ('ก่อสร้าง / บำเพ็ญประโยชน์','ก่อสร้าง/บำเพ็ญประโยชน์') then
    v_old := 'ก่อสร้างและบำเพ็ญ';
  end if;
  if v_new in ('ก่อสร้าง / บำเพ็ญประโยชน์','ก่อสร้าง/บำเพ็ญประโยชน์') then
    v_new := 'ก่อสร้างและบำเพ็ญ';
  end if;
  if v_old is null or v_old = '' or v_new is null or v_new = ''
     or pg_catalog.char_length(v_new) > 200 or v_old = v_new
     or pg_catalog.jsonb_typeof(p_expected) is distinct from 'object' then
    raise exception 'invalid budget category rename' using errcode = '22023';
  end if;

  -- Serializes category renames, while row locks and expected versions detect
  -- ordinary concurrent edits or a newly added item in this category.
  perform pg_catalog.pg_advisory_xact_lock(2046, 41046);
  if exists (
    select 1 from public.rsa46_records
    where kind = 'budget' and (
      pg_catalog.btrim(value->>'category') = v_new
      or (v_new = 'ก่อสร้างและบำเพ็ญ' and pg_catalog.btrim(value->>'category') in
          ('ก่อสร้าง / บำเพ็ญประโยชน์','ก่อสร้าง/บำเพ็ญประโยชน์'))
    )
  ) then
    raise exception 'budget category name already exists' using errcode = '23505';
  end if;

  for v_row in
    select id, version from public.rsa46_records
    where kind = 'budget' and (
      pg_catalog.btrim(value->>'category') = v_old
      or (v_old = 'ก่อสร้างและบำเพ็ญ' and pg_catalog.btrim(value->>'category') in
          ('ก่อสร้าง / บำเพ็ญประโยชน์','ก่อสร้าง/บำเพ็ญประโยชน์'))
    )
    for update
  loop
    v_count := v_count + 1;
    if not (p_expected ? v_row.id) or p_expected->>v_row.id is distinct from v_row.version::text then
      raise sqlstate 'PT409' using message = 'budget item changed; reload and retry';
    end if;
  end loop;
  select count(*) into v_expected_count from pg_catalog.jsonb_object_keys(p_expected);
  if v_count = 0 or v_count <> v_expected_count then
    raise sqlstate 'PT409' using message = 'budget category changed; reload and retry';
  end if;

  update public.rsa46_records
  set version = version + 1,
      value = pg_catalog.jsonb_set(
        pg_catalog.jsonb_set(value, '{category}', pg_catalog.to_jsonb(v_new)),
        '{version}', pg_catalog.to_jsonb(version + 1)
      ),
      updated_by = (select auth.uid())
  where kind = 'budget' and (
    pg_catalog.btrim(value->>'category') = v_old
    or (v_old = 'ก่อสร้างและบำเพ็ญ' and pg_catalog.btrim(value->>'category') in
        ('ก่อสร้าง / บำเพ็ญประโยชน์','ก่อสร้าง/บำเพ็ญประโยชน์'))
  );
  get diagnostics v_updated = row_count;
  if v_updated <> v_count then
    raise sqlstate 'PT409' using message = 'budget category changed; reload and retry';
  end if;
  return v_count;
end $$;

revoke all on function public.rsa46_rename_budget_category(text,text,jsonb) from public;
grant execute on function public.rsa46_rename_budget_category(text,text,jsonb) to authenticated;
