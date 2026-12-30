-- Enterprise completion: invitations, project scope, secure files and adjustment calculation.
alter table public.companies add column if not exists project_access_mode text not null default 'company';
alter table public.companies drop constraint if exists companies_project_access_mode_check;
alter table public.companies add constraint companies_project_access_mode_check check(project_access_mode in ('company','assigned'));
alter table public.company_memberships add column if not exists email text;
update public.company_memberships m set email=u.email from auth.users u where u.id=m.user_id and (m.email is null or m.email='');

create table if not exists public.company_invitations(
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade,
 email text not null, role text not null check(role in ('company_admin','project_manager','technical_manager','finance_manager','contract_manager','staff','viewer')),
 status text not null default 'pending' check(status in ('pending','accepted','revoked','expired','failed')),
 invited_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(),
 expires_at timestamptz not null default(now()+interval '7 days'), accepted_at timestamptz
);
create unique index if not exists company_invitations_one_pending_email on public.company_invitations(company_id,lower(email)) where status='pending';
create index if not exists company_invitations_company_status_idx on public.company_invitations(company_id,status,created_at desc);
alter table public.company_invitations enable row level security;
grant select,update on public.company_invitations to authenticated;
drop policy if exists company_invitations_admin_read on public.company_invitations;
create policy company_invitations_admin_read on public.company_invitations for select to authenticated using(private.is_company_admin(company_id));
drop policy if exists company_invitations_admin_update on public.company_invitations;
create policy company_invitations_admin_update on public.company_invitations for update to authenticated using(private.is_company_admin(company_id)) with check(private.is_company_admin(company_id));

create or replace function private.is_company_owner(target_company uuid) returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.company_memberships m where m.company_id=target_company and m.user_id=(select auth.uid()) and m.is_active and m.role='owner'); $$;
revoke all on function private.is_company_owner(uuid) from public,anon;
grant execute on function private.is_company_owner(uuid) to authenticated;

create or replace function private.has_project_access(target_company uuid,target_project uuid) returns boolean language sql stable security definer set search_path=''
as $$
 select case when (select auth.uid()) is null then false
 when target_project is null then private.is_company_member(target_company)
 when private.is_company_admin(target_company) then true
 when exists(select 1 from public.companies c where c.id=target_company and c.project_access_mode='company') then private.is_company_member(target_company)
 else exists(select 1 from public.project_members pm where pm.company_id=target_company and pm.project_id=target_project and pm.user_id=(select auth.uid()) and pm.is_active) end;
$$;
revoke all on function private.has_project_access(uuid,uuid) from public,anon;
grant execute on function private.has_project_access(uuid,uuid) to authenticated;

create or replace function private.has_contract_project_access(target_company uuid,target_contract uuid) returns boolean language sql stable security definer set search_path=''
as $$ select private.has_project_access(target_company,(select c.project_id from public.contracts c where c.id=target_contract and c.company_id=target_company)); $$;
revoke all on function private.has_contract_project_access(uuid,uuid) from public,anon;
grant execute on function private.has_contract_project_access(uuid,uuid) to authenticated;

create or replace function private.has_bill_project_access(target_company uuid,target_bill uuid) returns boolean language sql stable security definer set search_path=''
as $$ select private.has_project_access(target_company,(select b.project_id from public.progress_bills b where b.id=target_bill and b.company_id=target_company)); $$;
revoke all on function private.has_bill_project_access(uuid,uuid) from public,anon;
grant execute on function private.has_bill_project_access(uuid,uuid) to authenticated;

do $$
declare t text;
begin
 foreach t in array array['projects','contracts','tenders','project_documents','technical_reviews','correspondence','claims','project_tasks','quality_records','handover_events','project_cost_entries','progress_bills'] loop
  execute format('drop policy if exists project_scope_guard on public.%I',t);
  if t='projects' then execute format('create policy project_scope_guard on public.%I as restrictive for all to authenticated using(private.has_project_access(company_id,id)) with check(private.has_project_access(company_id,id))',t);
  else execute format('create policy project_scope_guard on public.%I as restrictive for all to authenticated using(private.has_project_access(company_id,project_id)) with check(private.has_project_access(company_id,project_id))',t); end if;
 end loop;
end $$;
drop policy if exists project_scope_guard on public.contract_items;
create policy project_scope_guard on public.contract_items as restrictive for all to authenticated using(private.has_contract_project_access(company_id,contract_id)) with check(private.has_contract_project_access(company_id,contract_id));
drop policy if exists project_scope_guard on public.progress_bill_items;
create policy project_scope_guard on public.progress_bill_items as restrictive for all to authenticated using(private.has_bill_project_access(company_id,progress_bill_id)) with check(private.has_bill_project_access(company_id,progress_bill_id));
drop policy if exists project_scope_guard on public.adjustments;
create policy project_scope_guard on public.adjustments as restrictive for all to authenticated
using(private.has_contract_project_access(company_id,contract_id) and private.has_bill_project_access(company_id,progress_bill_id))
with check(private.has_contract_project_access(company_id,contract_id) and private.has_bill_project_access(company_id,progress_bill_id));
drop policy if exists project_members_scope_guard on public.project_members;
create policy project_members_scope_guard on public.project_members as restrictive for all to authenticated
using(private.is_company_admin(company_id) or user_id=(select auth.uid())) with check(private.is_company_admin(company_id));

drop policy if exists company_memberships_protect_owner_update on public.company_memberships;
create policy company_memberships_protect_owner_update on public.company_memberships as restrictive for update to authenticated
using(role<>'owner' and (role<>'company_admin' or private.is_company_owner(company_id)))
with check(role<>'owner' and (role<>'company_admin' or private.is_company_owner(company_id)));
drop policy if exists company_memberships_protect_owner_delete on public.company_memberships;
create policy company_memberships_protect_owner_delete on public.company_memberships as restrictive for delete to authenticated
using(role<>'owner' and (role<>'company_admin' or private.is_company_owner(company_id)));

create or replace function private.accept_company_invitations() returns integer language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=(select auth.uid()); v_email text; v_count integer:=0;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select lower(u.email) into v_email from auth.users u where u.id=v_uid;
 if v_email is null or v_email='' then raise exception 'An email address is required to accept company invitations'; end if;
 with pending as (select i.id,i.company_id,i.role from public.company_invitations i where lower(i.email)=v_email and i.status='pending' and i.expires_at>now() for update),
 memberships as (insert into public.company_memberships(company_id,user_id,role,is_active,email) select p.company_id,v_uid,p.role,true,v_email from pending p
 on conflict(company_id,user_id) do update set is_active=true,role=excluded.role,email=excluded.email returning company_id)
 update public.company_invitations i set status='accepted',accepted_at=now() where i.id in(select id from pending);
 get diagnostics v_count=row_count; return v_count;
end;
$$;
revoke all on function private.accept_company_invitations() from public,anon;
grant execute on function private.accept_company_invitations() to authenticated;
create or replace function public.accept_company_invitations() returns integer language sql security invoker set search_path='public' as $$ select private.accept_company_invitations(); $$;
revoke all on function public.accept_company_invitations() from public,anon;
grant execute on function public.accept_company_invitations() to authenticated;

alter table public.adjustments add column if not exists base_amount numeric(22,2) not null default 0, add column if not exists coefficient numeric(12,6) not null default 1;
alter table public.adjustments drop constraint if exists adjustments_base_amount_check;
alter table public.adjustments add constraint adjustments_base_amount_check check(base_amount>=0);
alter table public.adjustments drop constraint if exists adjustments_coefficient_check;
alter table public.adjustments add constraint adjustments_coefficient_check check(coefficient>=0);
create or replace function private.calculate_adjustment_amount() returns trigger language plpgsql set search_path=''
as $$
begin
 if new.base_index is null or new.current_index is null then new.adjusted_amount:=0;
 elsif new.base_index<=0 then raise exception 'Base index must be greater than zero';
 else new.adjusted_amount:=round(new.base_amount*new.coefficient*((new.current_index/new.base_index)-1),2); end if;
 return new;
end;
$$;
revoke all on function private.calculate_adjustment_amount() from public,anon,authenticated;
drop trigger if exists adjustments_calculate_amount on public.adjustments;
create trigger adjustments_calculate_amount before insert or update of base_amount,coefficient,base_index,current_index on public.adjustments for each row execute function private.calculate_adjustment_amount();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('project-documents','project-documents',false,52428800,array['application/pdf','image/png','image/jpeg','image/webp','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create or replace function private.can_access_project_document_path(object_name text) returns boolean language plpgsql stable security definer set search_path=''
as $$
declare parts text[]:=storage.foldername(object_name); company_uuid uuid; project_uuid uuid;
begin
 if array_length(parts,1)<3 then return false; end if;
 begin company_uuid:=parts[1]::uuid; exception when others then return false; end;
 if parts[2]='general' then return private.is_company_member(company_uuid); end if;
 begin project_uuid:=parts[2]::uuid; exception when others then return false; end;
 if not exists(select 1 from public.projects p where p.id=project_uuid and p.company_id=company_uuid) then return false; end if;
 return private.has_project_access(company_uuid,project_uuid);
end;
$$;
revoke all on function private.can_access_project_document_path(text) from public,anon;
grant execute on function private.can_access_project_document_path(text) to authenticated;
drop policy if exists project_documents_storage_select on storage.objects;
create policy project_documents_storage_select on storage.objects for select to authenticated using(bucket_id='project-documents' and private.can_access_project_document_path(name) and private.has_module_permission((storage.foldername(name))[1]::uuid,'documents','view'));
drop policy if exists project_documents_storage_insert on storage.objects;
create policy project_documents_storage_insert on storage.objects for insert to authenticated with check(bucket_id='project-documents' and private.can_access_project_document_path(name) and private.has_module_permission((storage.foldername(name))[1]::uuid,'documents','create'));
drop policy if exists project_documents_storage_delete on storage.objects;
create policy project_documents_storage_delete on storage.objects for delete to authenticated using(bucket_id='project-documents' and private.can_access_project_document_path(name) and private.has_module_permission((storage.foldername(name))[1]::uuid,'documents','delete'));

create or replace function private.attach_project_document_file(target_document uuid,target_path text) returns void language plpgsql security definer set search_path=''
as $$
declare doc record; expected_folder text;
begin
 if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
 select d.id,d.company_id,d.project_id,d.uploaded_by,d.storage_path into doc from public.project_documents d where d.id=target_document;
 if not found then raise exception 'Document not found'; end if;
 if doc.storage_path is null and doc.uploaded_by=(select auth.uid()) then
  if not private.has_module_permission(doc.company_id,'documents','create') then raise exception 'Create permission required'; end if;
 else
  if not private.has_module_permission(doc.company_id,'documents','update') then raise exception 'Update permission required'; end if;
 end if;
 expected_folder:=doc.company_id::text||'/'||coalesce(doc.project_id::text,'general')||'/'||doc.id::text||'/';
 if left(target_path,length(expected_folder))<>expected_folder then raise exception 'Invalid document storage path'; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='project-documents' and o.name=target_path) then raise exception 'Uploaded object not found'; end if;
 update public.project_documents set storage_path=target_path where id=target_document;
end;
$$;
revoke all on function private.attach_project_document_file(uuid,text) from public,anon;
grant execute on function private.attach_project_document_file(uuid,text) to authenticated;
create or replace function public.attach_project_document_file(document_id uuid,storage_path text) returns void language sql security invoker set search_path='public'
as $$ select private.attach_project_document_file(document_id,storage_path); $$;
revoke all on function public.attach_project_document_file(uuid,text) from public,anon;
grant execute on function public.attach_project_document_file(uuid,text) to authenticated;

create or replace function private.create_company_with_owner_impl(company_name text) returns uuid language plpgsql security definer set search_path=''
as $$
declare new_company uuid; role_name text; module_name text; can_v boolean; can_c boolean; can_u boolean; can_d boolean; owner_email text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(coalesce(company_name,'')))=0 then raise exception 'Company name is required'; end if;
 select u.email into owner_email from auth.users u where u.id=auth.uid();
 insert into public.companies(name,created_by) values(trim(company_name),auth.uid()) returning id into new_company;
 insert into public.company_memberships(company_id,user_id,role,email) values(new_company,auth.uid(),'owner',owner_email);
 foreach role_name in array array['owner','company_admin','project_manager','technical_manager','finance_manager','contract_manager','staff','viewer'] loop
  foreach module_name in array array['projects','entities','tenders','contracts','employees','documents','technical','quantities','planning','billing','adjustment','correspondence','claims','subcontractors','quality','handover','finance','reports','settings','team','project_access'] loop
   can_v:=role_name in('owner','company_admin') or(role_name='project_manager' and module_name not in('settings','team','project_access'))
    or(role_name='technical_manager' and module_name in('projects','entities','documents','technical','quantities','planning','quality','handover','claims','correspondence','reports'))
    or(role_name='finance_manager' and module_name in('projects','entities','contracts','tenders','billing','adjustment','finance','claims','correspondence','reports'))
    or(role_name='contract_manager' and module_name in('projects','entities','tenders','contracts','subcontractors','claims','correspondence','documents','reports'))
    or(role_name='staff' and module_name in('projects','entities','documents','technical','planning','quality','correspondence','handover')) or role_name='viewer';
   can_c:=role_name in('owner','company_admin','project_manager')
    or(role_name='technical_manager' and module_name in('technical','documents','planning','quality','handover','correspondence'))
    or(role_name='finance_manager' and module_name in('billing','adjustment','finance','correspondence'))
    or(role_name='contract_manager' and module_name in('tenders','contracts','subcontractors','claims','correspondence'))
    or(role_name='staff' and module_name in('technical','documents','quality','correspondence'));
   can_u:=can_c;
   can_d:=role_name in('owner','company_admin') or(role_name='project_manager' and module_name in('projects','entities','tenders','contracts','documents','technical','quantities','planning','billing','adjustment','correspondence','claims','subcontractors','quality','handover','finance'));
   insert into public.company_role_permissions(company_id,role,module_key,can_view,can_create,can_update,can_delete) values(new_company,role_name,module_name,can_v,can_c,can_u,can_d);
  end loop;
 end loop;
 return new_company;
end;
$$;

-- Limit the membership directory to the member themselves and company administrators.
DROP POLICY IF EXISTS memberships_read_company ON public.company_memberships;
CREATE POLICY memberships_read_company ON public.company_memberships
FOR SELECT TO authenticated
USING (user_id=(SELECT auth.uid()) OR private.is_company_admin(company_id));

-- Expire old invitations before accepting new ones for the same email.
CREATE OR REPLACE FUNCTION private.accept_company_invitations()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_uid uuid:=(SELECT auth.uid()); v_email text; v_count integer:=0;
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 SELECT lower(u.email) INTO v_email FROM auth.users u WHERE u.id=v_uid;
 IF v_email IS NULL OR v_email='' THEN RAISE EXCEPTION 'An email address is required to accept company invitations'; END IF;
 UPDATE public.company_invitations SET status='expired'
 WHERE lower(email)=v_email AND status='pending' AND expires_at<=now();
 WITH pending AS (
  SELECT i.id,i.company_id,i.role FROM public.company_invitations i
  WHERE lower(i.email)=v_email AND i.status='pending' AND i.expires_at>now() FOR UPDATE
 ), memberships AS (
  INSERT INTO public.company_memberships(company_id,user_id,role,is_active,email)
  SELECT p.company_id,v_uid,p.role,true,v_email FROM pending p
  ON CONFLICT(company_id,user_id) DO UPDATE SET is_active=true,role=excluded.role,email=excluded.email
  RETURNING company_id
 )
 UPDATE public.company_invitations i SET status='accepted',accepted_at=now()
 WHERE i.id IN(SELECT id FROM pending);
 GET DIAGNOSTICS v_count=ROW_COUNT;
 RETURN v_count;
END;
$$;

-- Keep a progress bill's gross amount synchronized with its detailed work items.
CREATE OR REPLACE FUNCTION private.sync_progress_bill_gross_amount()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE old_bill uuid; new_bill uuid;
BEGIN
 IF TG_OP IN ('UPDATE','DELETE') THEN old_bill:=OLD.progress_bill_id; END IF;
 IF TG_OP IN ('INSERT','UPDATE') THEN new_bill:=NEW.progress_bill_id; END IF;
 IF old_bill IS NOT NULL THEN
  UPDATE public.progress_bills b SET gross_amount=coalesce((SELECT sum(i.amount) FROM public.progress_bill_items i WHERE i.progress_bill_id=old_bill),0)
  WHERE b.id=old_bill;
 END IF;
 IF new_bill IS NOT NULL AND new_bill IS DISTINCT FROM old_bill THEN
  UPDATE public.progress_bills b SET gross_amount=coalesce((SELECT sum(i.amount) FROM public.progress_bill_items i WHERE i.progress_bill_id=new_bill),0)
  WHERE b.id=new_bill;
 ELSIF new_bill IS NOT NULL AND old_bill IS NULL THEN
  UPDATE public.progress_bills b SET gross_amount=coalesce((SELECT sum(i.amount) FROM public.progress_bill_items i WHERE i.progress_bill_id=new_bill),0)
  WHERE b.id=new_bill;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.sync_progress_bill_gross_amount() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS progress_bill_items_sync_gross ON public.progress_bill_items;
CREATE TRIGGER progress_bill_items_sync_gross AFTER INSERT OR UPDATE OR DELETE ON public.progress_bill_items
FOR EACH ROW EXECUTE FUNCTION private.sync_progress_bill_gross_amount();
