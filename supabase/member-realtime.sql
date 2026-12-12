-- Roster edits are already readable only to approved project members under RLS.
-- Publish updates so other signed-in team tabs refresh after an owner edits a member.
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='rsa46_members'
  ) then
    alter publication supabase_realtime add table public.rsa46_members;
  end if;
end $$;
