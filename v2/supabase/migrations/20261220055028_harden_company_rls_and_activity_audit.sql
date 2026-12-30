create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

drop policy if exists companies_read_member on public.companies;
drop policy if exists companies_update_admin on public.companies;
drop policy if exists companies_insert_owner on public.companies;
drop policy if exists memberships_read_company on public.company_memberships;
drop policy if exists memberships_admin_manage on public.company_memberships;
drop policy if exists memberships_admin_delete on public.company_memberships;
drop policy if exists memberships_owner_bootstrap on public.company_memberships;
drop policy if exists activity_read_member on public.activity_log;
drop policy if exists activity_insert_member on public.activity_log;
do $$
declare t text;
begin
 foreach t in array array['entities','projects','tenders','contracts','employees','project_members','project_documents'] loop
  execute format('drop policy if exists %I_member_access on public.%I',t,t);
 end loop;
end $$;

drop function if exists public.is_company_member(uuid);
drop function if exists public.is_company_admin(uuid);

create or replace function private.is_company_member(target_company uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists (select 1 from public.company_memberships m
  where m.company_id=target_company and m.user_id=(select auth.uid()) and m.is_active);
$$;
create or replace function private.is_company_admin(target_company uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists (select 1 from public.company_memberships m
  where m.company_id=target_company and m.user_id=(select auth.uid())
  and m.is_active and m.role in ('owner','company_admin'));
$$;
revoke all on function private.is_company_member(uuid) from public, anon;
revoke all on function private.is_company_admin(uuid) from public, anon;
grant execute on function private.is_company_member(uuid) to authenticated;
grant execute on function private.is_company_admin(uuid) to authenticated;

create policy companies_insert_owner on public.companies for insert to authenticated
with check (created_by=(select auth.uid()));
create policy companies_read_member on public.companies for select to authenticated using (private.is_company_member(id));
create policy companies_update_admin on public.companies for update to authenticated using (private.is_company_admin(id)) with check (private.is_company_admin(id));

create policy memberships_read_company on public.company_memberships for select to authenticated using (private.is_company_member(company_id));
create policy memberships_admin_manage on public.company_memberships for update to authenticated using (private.is_company_admin(company_id)) with check (private.is_company_admin(company_id));
create policy memberships_admin_delete on public.company_memberships for delete to authenticated using (private.is_company_admin(company_id));
create policy memberships_owner_bootstrap on public.company_memberships for insert to authenticated
with check (user_id=(select auth.uid()) and role='owner'
 and exists(select 1 from public.companies c where c.id=company_id and c.created_by=(select auth.uid())));

do $$
declare t text;
begin
 foreach t in array array['entities','projects','tenders','contracts','employees','project_members','project_documents'] loop
  execute format('create policy %I_member_access on public.%I for all to authenticated using (private.is_company_member(company_id)) with check (private.is_company_member(company_id))',t,t);
 end loop;
end $$;

create policy activity_read_member on public.activity_log for select to authenticated using (private.is_company_member(company_id));
create policy activity_insert_member on public.activity_log for insert to authenticated with check (private.is_company_member(company_id) and actor_id=(select auth.uid()));

drop function if exists public.create_company_with_owner(text);
create or replace function public.create_company_with_owner(company_name text)
returns uuid language plpgsql security invoker set search_path=public
as $$
declare new_company uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(coalesce(company_name,'')))=0 then raise exception 'Company name is required'; end if;
 insert into public.companies(name,created_by) values(trim(company_name),auth.uid()) returning id into new_company;
 insert into public.company_memberships(company_id,user_id,role) values(new_company,auth.uid(),'owner');
 return new_company;
end;
$$;
revoke all on function public.create_company_with_owner(text) from public, anon;
grant execute on function public.create_company_with_owner(text) to authenticated;

create or replace function public.write_activity_log()
returns trigger language plpgsql security invoker set search_path=public
as $$
declare target_company uuid;
declare target_id uuid;
begin
 if tg_op='DELETE' then target_company:=old.company_id; target_id:=old.id;
 else target_company:=new.company_id; target_id:=new.id; end if;
 insert into public.activity_log(company_id,actor_id,entity_table,entity_id,action,summary)
 values(target_company,(select auth.uid()),tg_table_name,target_id,lower(tg_op),
 case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end);
 if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
do $$
declare t text;
begin
 foreach t in array array['entities','projects','tenders','contracts','employees','project_documents'] loop
  execute format('drop trigger if exists %I_activity_log on public.%I',t,t);
  execute format('create trigger %I_activity_log after insert or update or delete on public.%I for each row execute function public.write_activity_log()',t,t);
 end loop;
end $$;
