do $$
begin
  if current_setting('server_version_num')::integer < 150000 then
    raise exception 'PostgreSQL 15 or newer required';
  end if;
  if to_regclass('auth.users') is null or to_regprocedure('auth.uid()') is null
    or to_regclass('storage.buckets') is null or to_regprocedure('storage.foldername(text)') is null
    or not exists(select 1 from pg_class where oid=to_regclass('storage.objects') and relrowsecurity)
    or to_regrole('anon') is null or to_regrole('authenticated') is null then
    raise exception 'Supabase Auth, roles and Storage with RLS must be available';
  end if;
  if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
             where n.nspname in ('public','private') and c.relkind in ('r','p','m','v','f','S'))
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                where n.nspname||'.'||p.proname in (@FUNCTIONS@))
     or exists (select 1 from storage.buckets)
     or exists (select 1 from auth.users)
     or exists (select 1 from pg_policy where polrelid='storage.objects'::regclass) then
    raise exception 'Target contains application objects or data. Fresh install refused';
  end if;
end;
$$;
