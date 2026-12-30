-- A single JSON cell, no credentials. Keep this inventory inside the encrypted backup.
select jsonb_build_object(
  'tables',(select jsonb_agg(format('%I.%I', schemaname, tablename) order by schemaname,tablename)
    from pg_tables where schemaname in ('public','private','supabase_migrations')
    or (schemaname='auth' and tablename in ('users','identities','mfa_factors'))),
  'schemas',(select jsonb_agg(jsonb_build_array(nspname,pg_get_userbyid(nspowner),nspacl::text) order by nspname)
    from pg_namespace where nspname in ('public','private')),
  'default_grants',(select jsonb_agg(jsonb_build_array(n.nspname,pg_get_userbyid(a.defaclrole),a.defaclobjtype,a.defaclacl::text)
      order by n.nspname,pg_get_userbyid(a.defaclrole),a.defaclobjtype)
    from pg_default_acl a left join pg_namespace n on n.oid=a.defaclnamespace
    where n.nspname in ('public','private') or a.defaclnamespace=0),
  'app_roles',(select jsonb_agg(jsonb_build_array(rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolbypassrls)
      order by rolname) from pg_roles where rolname in ('anon','authenticated','service_role','authenticator')),
  'memberships',(select jsonb_agg(jsonb_build_array(pg_get_userbyid(roleid),pg_get_userbyid(member),admin_option)
      order by pg_get_userbyid(roleid),pg_get_userbyid(member))
    from pg_auth_members where pg_get_userbyid(roleid) in ('anon','authenticated','service_role','authenticator') or
       pg_get_userbyid(member) in ('anon','authenticated','service_role','authenticator')),
  'relations',(select jsonb_agg(jsonb_build_array(n.nspname,c.relname,c.relkind,
      c.relrowsecurity,c.relforcerowsecurity,pg_get_userbyid(c.relowner),c.relacl::text)
      order by n.nspname,c.relname)
    from pg_class c join pg_namespace n on c.relnamespace=n.oid
    where n.nspname in ('public','private') and c.relkind in ('r','p','S','v','m')),
  'columns',(select jsonb_agg(jsonb_build_array(n.nspname,c.relname,a.attname,
      format_type(a.atttypid,a.atttypmod),a.attnotnull,a.attacl::text,pg_get_expr(d.adbin,d.adrelid))
      order by n.nspname,c.relname,a.attnum)
    from pg_attribute a join pg_class c on c.oid=a.attrelid
    join pg_namespace n on c.relnamespace=n.oid
    left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
    where n.nspname in ('public','private') and c.relkind in ('r','p','v','m')
    and a.attnum>0 and not a.attisdropped),
  'routines',(select jsonb_agg(jsonb_build_array(ns.nspname,p.proname,
      pg_get_function_identity_arguments(p.oid), pg_get_userbyid(p.proowner),
      p.proacl::text,pg_get_functiondef(p.oid)) order by ns.nspname,p.proname,
      pg_get_function_identity_arguments(p.oid))
    from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace
    where ns.nspname in ('public','private') and p.prokind in ('f','p')),
  'policies',(select jsonb_agg(to_jsonb(p) order by schemaname,tablename,policyname)
    from pg_policies p where schemaname in ('public','private','storage')),
  'triggers',(select jsonb_agg(jsonb_build_array(n.nspname,c.relname,t.tgenabled,pg_get_triggerdef(t.oid))
      order by n.nspname,c.relname,t.tgname)
    from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
    where not t.tgisinternal and n.nspname in ('public','private')),
  'constraints',(select jsonb_agg(jsonb_build_array(n.nspname,c.relname,k.conname,pg_get_constraintdef(k.oid),k.convalidated)
      order by n.nspname,c.relname,k.conname)
    from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('public','private')),
  'indexes',(select jsonb_agg(jsonb_build_array(schemaname,tablename,indexdef)
      order by schemaname,tablename,indexname)
    from pg_indexes where schemaname in ('public','private')),
  'sequences',(select jsonb_agg(to_jsonb(s) order by schemaname,sequencename)
    from pg_sequences s where schemaname in ('public','private')),
  'buckets',(select jsonb_agg(jsonb_build_array(id,name,public,file_size_limit,allowed_mime_types)
    order by id) from storage.buckets),
  'objects',(select coalesce(jsonb_agg(jsonb_build_object('bucket',o.bucket_id,'key',o.name,
      'owner',o.owner_id,'size',(o.metadata->>'size')::bigint,'type',o.metadata->>'mimetype',
      'cache',o.metadata->>'cacheControl','custom',o.user_metadata) order by o.bucket_id,o.name),'[]')
    from storage.objects o)
);
