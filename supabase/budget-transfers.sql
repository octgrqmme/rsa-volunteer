-- Immutable reallocations between existing budget lines. The approved plan,
-- expense transactions, and proposal book are never rewritten by this action.
create table if not exists public.rsa46_budget_transfers (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  source_budget_id text not null,
  target_budget_id text not null,
  amount numeric(14,2) not null check (amount > 0),
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (source_budget_id <> target_budget_id),
  unique (batch_id, source_budget_id)
);
create index if not exists rsa46_budget_transfers_source_idx on public.rsa46_budget_transfers(source_budget_id);
create index if not exists rsa46_budget_transfers_target_idx on public.rsa46_budget_transfers(target_budget_id);
alter table public.rsa46_budget_transfers enable row level security;
revoke all on public.rsa46_budget_transfers from anon, authenticated;
grant select on public.rsa46_budget_transfers to authenticated;
drop policy if exists "members read budget transfers" on public.rsa46_budget_transfers;
create policy "members read budget transfers" on public.rsa46_budget_transfers
for select to authenticated using ((select private.rsa46_role()) in ('owner','lead','secretary','viewer'));
do $$ begin
  if exists(select 1 from pg_catalog.pg_publication where pubname='supabase_realtime')
    and not exists(select 1 from pg_catalog.pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='rsa46_budget_transfers') then
    alter publication supabase_realtime add table public.rsa46_budget_transfers;
  end if;
end $$;

create or replace function private.rsa46_guard_allocated_budget() returns trigger
language plpgsql set search_path = '' as $$
declare v_in numeric; v_out numeric;
begin
  if old.kind<>'budget' then return case when tg_op='DELETE' then old else new end; end if;
  if tg_op='DELETE' and exists(
    select 1 from public.rsa46_budget_transfers
    where source_budget_id=old.id or target_budget_id=old.id
  ) then
    raise exception 'budget item has allocation history and cannot be removed' using errcode='23514';
  end if;
  if tg_op='UPDATE' and exists(
    select 1 from public.rsa46_budget_transfers
    where source_budget_id=old.id or target_budget_id=old.id
  ) then
    if new.value->>'status'='ยกเลิก' then
      raise exception 'budget item has allocation history and cannot be removed' using errcode='23514';
    end if;
    select coalesce(sum(amount),0) into v_in from public.rsa46_budget_transfers where target_budget_id=old.id;
    select coalesce(sum(amount),0) into v_out from public.rsa46_budget_transfers where source_budget_id=old.id;
    if coalesce((new.value->>'actual')::numeric,0) > coalesce((new.value->>'planned')::numeric,0)+v_in-v_out then
      raise exception 'expense exceeds adjusted budget for allocated item' using errcode='23514';
    end if;
  end if;
  return case when tg_op='DELETE' then old else new end;
end $$;
drop trigger if exists rsa46_guard_allocated_budget on public.rsa46_records;
create trigger rsa46_guard_allocated_budget before update or delete on public.rsa46_records
for each row execute function private.rsa46_guard_allocated_budget();

create or replace function private.rsa46_allocate_budget(
  p_batch uuid, p_target_id text, p_sources jsonb, p_reason text, p_new jsonb
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_source jsonb;
  v_id text;
  v_amount numeric;
  v_plan numeric;
  v_actual numeric;
  v_in numeric;
  v_out numeric;
  v_row public.rsa46_records%rowtype;
  v_count integer := 0;
begin
  if coalesce((select private.rsa46_role()),'') not in ('owner','lead') then
    raise exception 'not allowed to reallocate budget' using errcode='42501';
  end if;
  if p_batch is null or p_target_id is null or pg_catalog.btrim(p_target_id) = ''
    or pg_catalog.jsonb_typeof(p_sources) is distinct from 'array'
    or pg_catalog.jsonb_array_length(p_sources) not between 1 and 30
    or pg_catalog.char_length(pg_catalog.btrim(coalesce(p_reason,''))) not between 5 and 500 then
    raise exception 'invalid budget allocation' using errcode='22023';
  end if;
  -- Keep the critical section short. This serializes competing reallocations;
  -- row locks also synchronize with ordinary edits to affected budget lines.
  perform pg_catalog.pg_advisory_xact_lock(2046, 41047);
  if exists(select 1 from public.rsa46_budget_transfers where batch_id=p_batch) then
    raise sqlstate 'PT409' using message='allocation already saved; reload before retrying';
  end if;
  if p_new is not null then
    if pg_catalog.jsonb_typeof(p_new) is distinct from 'object'
      or pg_catalog.char_length(pg_catalog.btrim(coalesce(p_new->>'title',''))) not between 1 and 300
      or pg_catalog.char_length(pg_catalog.btrim(coalesce(p_new->>'category',''))) not between 1 and 200 then
      raise exception 'new budget item needs a title and category' using errcode='22023';
    end if;
    insert into public.rsa46_records(kind,id,version,value,updated_by)
      values('budget',p_target_id,1,pg_catalog.jsonb_build_object(
        'id',p_target_id,'version',1,'title',pg_catalog.btrim(p_new->>'title'),
        'category',pg_catalog.btrim(p_new->>'category'),'planned',0,
        'status','วางแผน','notes','รายการใหม่จากการถัวงบ: '||pg_catalog.btrim(p_reason)),(select auth.uid()));
  end if;
  perform 1 from public.rsa46_records where kind='budget' and id=p_target_id
    and value->>'status' is distinct from 'ยกเลิก' for update;
  if not found then raise exception 'target budget item not found' using errcode='22023'; end if;

  for v_source in select value from pg_catalog.jsonb_array_elements(p_sources) as s(value) loop
    v_id := v_source->>'id';
    if v_id is null or v_id=p_target_id or coalesce(v_source->>'amount','') !~ '^[0-9]+(\.[0-9]{1,2})?$' then
      raise exception 'invalid source or amount' using errcode='22023';
    end if;
    v_amount := (v_source->>'amount')::numeric;
    if v_amount<=0 or v_amount>1000000000000 then
      raise exception 'invalid allocation amount' using errcode='22023';
    end if;
    if exists(select 1 from public.rsa46_budget_transfers where batch_id=p_batch and source_budget_id=v_id) then
      raise exception 'duplicate source item' using errcode='22023';
    end if;
    select * into v_row from public.rsa46_records
      where kind='budget' and id=v_id and value->>'status' is distinct from 'ยกเลิก' for update;
    if not found then raise exception 'source budget item not found' using errcode='22023'; end if;
    v_plan := coalesce((v_row.value->>'planned')::numeric,0);
    v_actual := coalesce((v_row.value->>'actual')::numeric,0);
    select coalesce(sum(amount),0) into v_in from public.rsa46_budget_transfers where target_budget_id=v_id;
    select coalesce(sum(amount),0) into v_out from public.rsa46_budget_transfers where source_budget_id=v_id;
    if v_plan+v_in-v_out-v_actual < v_amount then
      raise sqlstate 'PT409' using message='source budget no longer has enough balance; reload and retry';
    end if;
    insert into public.rsa46_budget_transfers(batch_id,source_budget_id,target_budget_id,amount,reason,created_by)
      values(p_batch,v_id,p_target_id,v_amount,pg_catalog.btrim(p_reason),(select auth.uid()));
    v_count:=v_count+1;
  end loop;
  return v_count;
end $$;
revoke all on function private.rsa46_allocate_budget(uuid,text,jsonb,text,jsonb) from public;
grant execute on function private.rsa46_allocate_budget(uuid,text,jsonb,text,jsonb) to authenticated;

create or replace function public.rsa46_allocate_budget(
  p_batch uuid, p_target_id text, p_sources jsonb, p_reason text, p_new jsonb
) returns integer
language sql security invoker set search_path = '' as $$
  select private.rsa46_allocate_budget(p_batch,p_target_id,p_sources,p_reason,p_new)
$$;
revoke all on function public.rsa46_allocate_budget(uuid,text,jsonb,text,jsonb) from public;
grant execute on function public.rsa46_allocate_budget(uuid,text,jsonb,text,jsonb) to authenticated;
