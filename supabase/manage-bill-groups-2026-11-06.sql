create table if not exists public.rsa46_bill_groups (
  id text primary key check (id ~ '^B[0-9]{2,3}$'),
  name text not null check (length(trim(name)) between 1 and 100),
  bg text not null check (bg ~ '^#[0-9A-F]{6}$'),
  border text not null check (border ~ '^#[0-9A-F]{6}$'),
  target numeric(12,2) check (target is null or target>=0),
  sort_order integer not null,
  created_at timestamptz not null default now()
);
alter table public.rsa46_bill_groups enable row level security;
revoke all on public.rsa46_bill_groups from anon,authenticated;
grant select on public.rsa46_bill_groups to authenticated;
drop policy if exists "team reads bill groups" on public.rsa46_bill_groups;
create policy "team reads bill groups" on public.rsa46_bill_groups for select to authenticated
using ((select private.rsa46_role()) is not null);



create or replace function public.rsa46_manage_bill_group(
  p_action text,p_id text default null,p_name text default null,
  p_bg text default null,p_border text default null,p_target numeric default null
) returns text language plpgsql security definer set search_path='' as $$
declare v_owner uuid; v_id text; v_record record; v_count integer;
begin
  select user_id into v_owner from public.rsa46_members
  where user_id=(select auth.uid()) and role='owner' and email=NULL::text /* OWNER_EMAIL */;
  if v_owner is null then raise exception 'owner account required' using errcode='42501'; end if;
  if p_action='create' then
    if length(trim(coalesce(p_name,''))) not between 1 and 100
      or coalesce(p_bg,'') !~ '^#[0-9A-F]{6}$'
      or coalesce(p_border,'') !~ '^#[0-9A-F]{6}$'
      or p_target<0 then raise exception 'invalid bill group'; end if;
    lock table public.rsa46_bill_groups in share row exclusive mode;
    select 'B'||lpad((coalesce(max(substring(id from 2)::int),15)+1)::text,2,'0')
      into v_id from public.rsa46_bill_groups;
    insert into public.rsa46_bill_groups(id,name,bg,border,target,sort_order)
    values(v_id,trim(p_name),p_bg,p_border,p_target,
      (select coalesce(max(sort_order),0)+1 from public.rsa46_bill_groups));
    return v_id;
  elsif p_action='update' then
    if length(trim(coalesce(p_name,''))) not between 1 and 100
      or coalesce(p_bg,'') !~ '^#[0-9A-F]{6}$'
      or coalesce(p_border,'') !~ '^#[0-9A-F]{6}$'
      or p_target<0 then raise exception 'invalid bill group'; end if;
    update public.rsa46_bill_groups set name=trim(p_name),bg=p_bg,border=p_border,target=p_target
    where id=p_id;
    get diagnostics v_count=row_count;
    if v_count<>1 then raise exception 'bill group not found'; end if;
    return p_id;
  elsif p_action='delete' then
    perform 1 from public.rsa46_bill_groups where id=p_id for update;
    if not found then raise exception 'bill group not found'; end if;
    for v_record in
      select id,value from public.rsa46_records where kind='budget'
        and value->'transactions' @> jsonb_build_array(jsonb_build_object('billGroupId',p_id))
      for update
    loop
      update public.rsa46_records set
        value=jsonb_set(v_record.value,'{transactions}',(
          select jsonb_agg(case when e->>'billGroupId'=p_id then e-'billGroupId' else e end order by ord)
          from jsonb_array_elements(v_record.value->'transactions') with ordinality as t(e,ord)
        )),version=version+1,updated_by=v_owner
      where id=v_record.id and kind='budget';
    end loop;
    delete from public.rsa46_bill_groups where id=p_id;
    return p_id;
  else raise exception 'invalid bill group action'; end if;
end $$;
revoke all on function public.rsa46_manage_bill_group(text,text,text,text,text,numeric) from public;
grant execute on function public.rsa46_manage_bill_group(text,text,text,text,text,numeric) to authenticated;
