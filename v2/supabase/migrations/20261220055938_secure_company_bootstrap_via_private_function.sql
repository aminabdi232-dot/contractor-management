create or replace function private.create_company_with_owner_impl(company_name text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare new_company uuid;
declare role_name text;
declare module_name text;
declare can_v boolean;
declare can_c boolean;
declare can_u boolean;
declare can_d boolean;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(coalesce(company_name,'')))=0 then raise exception 'Company name is required'; end if;
 insert into public.companies(name,created_by) values(trim(company_name),auth.uid()) returning id into new_company;
 insert into public.company_memberships(company_id,user_id,role) values(new_company,auth.uid(),'owner');
 foreach role_name in array array['owner','company_admin','project_manager','technical_manager','finance_manager','contract_manager','staff','viewer'] loop
  foreach module_name in array array['projects','entities','tenders','contracts','employees','documents','technical','quantities','planning','billing','adjustment','correspondence','claims','subcontractors','quality','handover','finance','reports','settings'] loop
   can_v := role_name in ('owner','company_admin')
     or (role_name='project_manager' and module_name not in ('settings'))
     or (role_name='technical_manager' and module_name in ('projects','entities','documents','technical','quantities','planning','quality','handover','claims','correspondence','reports'))
     or (role_name='finance_manager' and module_name in ('projects','entities','contracts','tenders','billing','adjustment','finance','claims','correspondence','reports'))
     or (role_name='contract_manager' and module_name in ('projects','entities','tenders','contracts','subcontractors','claims','correspondence','documents','reports'))
     or (role_name='staff' and module_name in ('projects','entities','documents','technical','planning','quality','correspondence','handover'))
     or (role_name='viewer');
   can_c := role_name in ('owner','company_admin','project_manager')
     or (role_name='technical_manager' and module_name in ('technical','documents','planning','quality','handover','correspondence'))
     or (role_name='finance_manager' and module_name in ('billing','adjustment','finance','correspondence'))
     or (role_name='contract_manager' and module_name in ('tenders','contracts','subcontractors','claims','correspondence'))
     or (role_name='staff' and module_name in ('technical','documents','quality','correspondence'));
   can_u := can_c;
   can_d := role_name in ('owner','company_admin') or (role_name='project_manager' and module_name in ('projects','entities','tenders','contracts','documents','technical','quantities','planning','billing','adjustment','correspondence','claims','subcontractors','quality','handover','finance'));
   insert into public.company_role_permissions(company_id,role,module_key,can_view,can_create,can_update,can_delete)
   values(new_company,role_name,module_name,can_v,can_c,can_u,can_d);
  end loop;
 end loop;
 return new_company;
end;
$$;
revoke all on function private.create_company_with_owner_impl(text) from public,anon;
grant execute on function private.create_company_with_owner_impl(text) to authenticated;

create or replace function public.create_company_with_owner(company_name text)
returns uuid language sql security invoker set search_path=public
as $$
 select private.create_company_with_owner_impl(company_name);
$$;
revoke all on function public.create_company_with_owner(text) from public,anon;
grant execute on function public.create_company_with_owner(text) to authenticated;

revoke insert on public.companies from authenticated;
revoke insert on public.company_memberships from authenticated;
drop policy if exists companies_insert_owner on public.companies;
drop policy if exists memberships_owner_bootstrap on public.company_memberships;
