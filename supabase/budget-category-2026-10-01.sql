-- R-SASci46: one shared construction/service budget category, including paint.
-- Safe to rerun. Keeps every budget item, its department history, payments and receipts.
begin;

create schema if not exists private;
create table if not exists private.rsa46_pre_shared_budget_category_20261001 as
  select * from public.rsa46_records
  where kind='budget' and value->>'category' in
    ('ก่อสร้าง / บำเพ็ญประโยชน์','ก่อสร้าง/บำเพ็ญประโยชน์');
alter table private.rsa46_pre_shared_budget_category_20261001 enable row level security;

do $$
declare
  total_before numeric;
  total_after numeric;
  rows_before integer;
  rows_after integer;
begin
  select count(*),coalesce(sum((value->>'planned')::numeric),0)
    into rows_before,total_before
  from public.rsa46_records
  where kind='budget' and value->>'status' is distinct from 'ยกเลิก';

  update public.rsa46_records
  set version=version+1,
      value=jsonb_set(jsonb_set(value,'{category}',to_jsonb('ก่อสร้างและบำเพ็ญ'::text)),
        '{version}',to_jsonb(version+1))
  where kind='budget' and value->>'category' in
    ('ก่อสร้าง / บำเพ็ญประโยชน์','ก่อสร้าง/บำเพ็ญประโยชน์');

  select count(*),coalesce(sum((value->>'planned')::numeric),0)
    into rows_after,total_after
  from public.rsa46_records
  where kind='budget' and value->>'status' is distinct from 'ยกเลิก';

  if rows_before<>rows_after or total_before<>total_after then
    raise exception 'Budget count/total changed: %/% to %/%',rows_before,total_before,rows_after,total_after;
  end if;
end $$;

commit;

select value->>'category' as budget_category,count(*) as items,
  coalesce(sum((value->>'planned')::numeric),0) as planned_baht
from public.rsa46_records
where kind='budget' and value->>'status' is distinct from 'ยกเลิก'
group by value->>'category'
order by budget_category;
