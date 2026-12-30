create table if not exists public.company_role_permissions (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 role text not null check(role in ('owner','company_admin','project_manager','technical_manager','finance_manager','contract_manager','staff','viewer')),
 module_key text not null,
 can_view boolean not null default false,
 can_create boolean not null default false,
 can_update boolean not null default false,
 can_delete boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(company_id,role,module_key)
);
alter table public.company_role_permissions enable row level security;
drop policy if exists company_role_permissions_admin_manage on public.company_role_permissions;
create policy company_role_permissions_admin_manage on public.company_role_permissions for all to authenticated
using(private.is_company_admin(company_id)) with check(private.is_company_admin(company_id));
grant select,insert,update,delete on public.company_role_permissions to authenticated;

create or replace function private.has_module_permission(target_company uuid,target_module text,target_action text)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(
  select 1
  from public.company_memberships m
  join public.company_role_permissions p on p.company_id=m.company_id and p.role=m.role
  where m.company_id=target_company and m.user_id=(select auth.uid()) and m.is_active
   and (
    m.role in ('owner','company_admin')
    or case target_action
      when 'view' then p.can_view
      when 'create' then p.can_create
      when 'update' then p.can_update
      when 'delete' then p.can_delete
      else false
    end
   )
   and (m.role in ('owner','company_admin') or p.module_key=target_module)
 );
$$;
revoke all on function private.has_module_permission(uuid,text,text) from public,anon;
grant execute on function private.has_module_permission(uuid,text,text) to authenticated;

create or replace function public.create_company_with_owner(company_name text)
returns uuid language plpgsql security invoker set search_path=public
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
revoke all on function public.create_company_with_owner(text) from public,anon;
grant execute on function public.create_company_with_owner(text) to authenticated;

do $$
declare item record;
begin
 for item in select * from (values
  ('entities','entities'),('projects','projects'),('tenders','tenders'),('contracts','contracts'),
  ('employees','employees'),('project_documents','documents'),('technical_reviews','technical'),
  ('contract_items','quantities'),('progress_bills','billing'),('progress_bill_items','billing'),
  ('adjustments','adjustment'),('correspondence','correspondence'),('claims','claims'),
  ('project_tasks','planning'),('quality_records','quality'),('handover_events','handover'),
  ('project_cost_entries','finance')
 ) as x(tbl,module_key)
 loop
  execute format('drop policy if exists %I_member_access on public.%I',item.tbl,item.tbl);
  execute format('drop policy if exists %I_select_permission on public.%I',item.tbl,item.tbl);
  execute format('drop policy if exists %I_insert_permission on public.%I',item.tbl,item.tbl);
  execute format('drop policy if exists %I_update_permission on public.%I',item.tbl,item.tbl);
  execute format('drop policy if exists %I_delete_permission on public.%I',item.tbl,item.tbl);
  execute format('create policy %I_select_permission on public.%I for select to authenticated using(private.has_module_permission(company_id,%L,''view''))',item.tbl,item.tbl,item.module_key);
  execute format('create policy %I_insert_permission on public.%I for insert to authenticated with check(private.has_module_permission(company_id,%L,''create''))',item.tbl,item.tbl,item.module_key);
  execute format('create policy %I_update_permission on public.%I for update to authenticated using(private.has_module_permission(company_id,%L,''update'')) with check(private.has_module_permission(company_id,%L,''update''))',item.tbl,item.tbl,item.module_key,item.module_key);
  execute format('create policy %I_delete_permission on public.%I for delete to authenticated using(private.has_module_permission(company_id,%L,''delete''))',item.tbl,item.tbl,item.module_key);
 end loop;
end $$;

drop trigger if exists project_tasks_activity_log on public.project_tasks;
create trigger project_tasks_activity_log after insert or update or delete on public.project_tasks for each row execute function public.write_activity_log();
drop trigger if exists progress_bills_activity_log on public.progress_bills;
create trigger progress_bills_activity_log after insert or update or delete on public.progress_bills for each row execute function public.write_activity_log();
drop trigger if exists adjustments_activity_log on public.adjustments;
create trigger adjustments_activity_log after insert or update or delete on public.adjustments for each row execute function public.write_activity_log();
drop trigger if exists correspondence_activity_log on public.correspondence;
create trigger correspondence_activity_log after insert or update or delete on public.correspondence for each row execute function public.write_activity_log();
drop trigger if exists claims_activity_log on public.claims;
create trigger claims_activity_log after insert or update or delete on public.claims for each row execute function public.write_activity_log();
drop trigger if exists quality_records_activity_log on public.quality_records;
create trigger quality_records_activity_log after insert or update or delete on public.quality_records for each row execute function public.write_activity_log();
drop trigger if exists handover_events_activity_log on public.handover_events;
create trigger handover_events_activity_log after insert or update or delete on public.handover_events for each row execute function public.write_activity_log();
drop trigger if exists project_cost_entries_activity_log on public.project_cost_entries;
create trigger project_cost_entries_activity_log after insert or update or delete on public.project_cost_entries for each row execute function public.write_activity_log();
