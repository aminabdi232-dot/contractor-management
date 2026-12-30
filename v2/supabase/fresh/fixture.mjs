// Local Auth and Storage interfaces. This database always lives in memory.
import { createRequire } from "node:module";
const local = createRequire(import.meta.url);
const { PGlite } = local("@electric-sql/pglite");
const { pgcrypto } = local("@electric-sql/pglite/contrib/pgcrypto");
export async function makeFixture(defaultGrants = true) {
  const db = await PGlite.create("memory://",{extensions:{pgcrypto}});
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('app.test_uid',true),'')::uuid $$;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(text) returns text[] language sql immutable as $$
      select (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1] $$;
    grant usage on schema auth,storage,public to authenticated,anon;
    grant select,insert,update,delete on storage.objects to authenticated;
    ${defaultGrants ? "alter default privileges in schema public grant all on tables to authenticated,anon;" : ""}
    alter default privileges in schema public grant execute on functions to authenticated,anon;
  `);
  return db;
}
