begin;

-- Finance members may upload receipts only, not general book photos.
drop policy if exists "members upload photos" on public.rsa46_photos;
create policy "members upload photos" on public.rsa46_photos for insert to authenticated
with check (
  uploaded_by=(select auth.uid()) and
  ((select private.rsa46_role()) in ('owner','lead','member')
    or ((select private.rsa46_role())='finance' and storage_path like 'receipts/%'))
);
drop policy if exists "rsa46 private photo upload" on storage.objects;
create policy "rsa46 private photo upload" on storage.objects for insert to authenticated
with check (
  bucket_id='rsa46-private' and
  ((select private.rsa46_role()) in ('owner','lead','member')
    or ((select private.rsa46_role())='finance' and (storage.foldername(name))[1]='receipts'))
);

commit;
