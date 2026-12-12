-- R-SASci46: approved department leads may edit budget rows, including expenses.
-- Narrow RLS addition: no other record type or amount is changed.
begin;

create policy "leads insert budgets" on public.rsa46_records
for insert to authenticated
with check (kind='budget' and (select private.rsa46_role())='lead' and updated_by=(select auth.uid()));

create policy "leads update budgets" on public.rsa46_records
for update to authenticated
using (kind='budget' and (select private.rsa46_role())='lead')
with check (kind='budget' and (select private.rsa46_role())='lead' and updated_by=(select auth.uid()));

commit;
