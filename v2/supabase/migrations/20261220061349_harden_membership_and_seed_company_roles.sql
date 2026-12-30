create or replace function private.is_company_owner(target_company uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(select 1 from public.company_memberships m
  where m.company_id=target_company and m.user_id=(select auth.uid())
  and m.is_active and m.role='owner');
$$;
revoke all on function private.is_company_owner(uuid) from public,anon;
grant execute on function private.is_company_owner(uuid) to authenticated;

drop policy if exists company_memberships_protect_owner_update on public.company_memberships;
create policy company_memberships_protect_owner_update on public.company_memberships as restrictive
 for update to authenticated using (role<>'owner' and (role<>'company_admin' or private.is_company_owner(company_id)))
 with check (role<>'owner' and (role<>'company_admin' or private.is_company_owner(company_id)));
drop policy if exists company_memberships_protect_owner_delete on public.company_memberships;
create policy company_memberships_protect_owner_delete on public.company_memberships as restrictive
 for delete to authenticated using (role<>'owner' and (role<>'company_admin' or private.is_company_owner(company_id)));

create or replace function private.can_access_project_document_path(object_name text)
returns boolean language plpgsql stable security definer set search_path=''
as $$
declare parts text[] := storage.foldername(object_name); company_uuid uuid; project_uuid uuid;
begin
 if array_length(parts,1)<3 then return false; end if;
 begin company_uuid:=parts[1]::uuid; exception when others then return false; end;
 if parts[2]='general' then return private.is_company_member(company_uuid); end if;
 begin project_uuid:=parts[2]::uuid; exception when others then return false; end;
 if not exists(select 1 from public.projects p where p.id=project_uuid and p.company_id=company_uuid) then return false; end if;
 return private.has_project_access(company_uuid,project_uuid);
end;
$$;
drop policy if exists project_documents_storage_select on storage.objects;
create policy project_documents_storage_select on storage.objects for select to authenticated
 using(bucket_id='project-documents' and private.can_access_project_document_path(name)
   and private.has_module_permission((storage.foldername(name))[1]::uuid,'documents','view'));
drop policy if exists project_documents_storage_insert on storage.objects;
create policy project_documents_storage_insert on storage.objects for insert to authenticated
 with check(bucket_id='project-documents' and private.can_access_project_document_path(name)
   and private.has_module_permission((storage.foldername(name))[1]::uuid,'documents','create'));
drop policy if exists project_documents_storage_delete on storage.objects;
create policy project_documents_storage_delete on storage.objects for delete to authenticated
 using(bucket_id='project-documents' and private.can_access_project_document_path(name)
   and private.has_module_permission((storage.foldername(name))[1]::uuid,'documents','delete'));

create or replace function private.create_company_with_owner_impl(company_name text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare new_company uuid; role_name text; module_name text;
declare can_v boolean; can_c boolean; can_u boolean; can_d boolean; owner_email text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(coalesce(company_name,'')))=0 then raise exception 'Company name is required'; end if;
 select u.email into owner_email from auth.users u where u.id=auth.uid();
 insert into public.companies(name,created_by) values(trim(company_name),auth.uid()) returning id into new_company;
 insert into public.company_memberships(company_id,user_id,role,email) values(new_company,auth.uid(),'owner',owner_email);
 foreach role_name in array array['owner','company_admin','project_manager','technical_manager','finance_manager','contract_manager','staff','viewer'] loop
  foreach module_name in array array['projects','entities','tenders','contracts','employees','documents','technical','quantities','planning','billing','adjustment','correspondence','claims','subcontractors','quality','handover','finance','reports','settings','team','project_access'] loop
   can_v := role_name in ('owner','company_admin')
     or (role_name='project_manager' and module_name not in ('settings','team','project_access'))
     or (role_name='technical_manager' and module_name in ('projects','entities','documents','technical','quantities','planning','quality','handover','claims','correspondence','reports'))
     or (role_name='finance_manager' and module_name in ('projects','entities','contracts','tenders','billing','adjustment','finance','claims','correspondence','reports'))
     or (role_name='contract_manager' and module_name in ('projects','entities','tenders','contracts','subcontractors','claims','correspondence','documents','reports'))
     or (role_name='staff' and module_name in ('projects','entities','documents','technical','planning','quality','correspondence','handover'))
     or role_name='viewer';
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
