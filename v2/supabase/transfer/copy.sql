do $transfer$
declare
 c uuid:=current_setting('transfer.company')::uuid;
 old_project uuid:=current_setting('transfer.project')::uuid;
 p uuid; e uuid; a uuid; pe uuid; employee public.company_employees%rowtype;
 t text; source_count bigint; verified bigint; total bigint:=0;
begin
 lock table public.company_projects,public.company_employees,public.payroll_entries,public.financial_entries,public.module_records,public.app_profiles,public.app_settings,public.module_catalog in share mode nowait;
 select m.user_id into strict a from public.company_memberships m join public.app_profiles x on x.id=m.user_id where m.company_id=c and m.is_active and m.role='owner' and x.is_active and x.is_admin;
 if (select count(*) from public.company_memberships where company_id=c and is_active)<>1 or (select count(*) from public.app_profiles)<>1 or exists(select from public.module_catalog where created_by<>a) or exists(select from public.app_settings where updated_by<>a) then raise exception 'ownership requires review'; end if;
 select v.id into strict p from public.projects v join public.company_projects src on src.name=v.name where v.company_id=c and src.id=old_project;
 if (select count(*) from public.company_projects)<>1 or (select count(*) from public.company_employees)<>1 or (select count(*) from public.payroll_entries)<>1 or (select count(*) from public.module_catalog)<>3 or (select count(*) from public.app_settings)<>1 or exists(select from public.financial_entries) or exists(select from public.module_records) then raise exception 'source changed'; end if;
 select * into strict employee from public.company_employees;
 if (employee.project_id is not null and employee.project_id<>old_project) or not exists(select from public.payroll_entries where employee_id=employee.id and project_id=old_project) then raise exception 'payroll link mismatch'; end if;
 select employee_id into e from public.company_history where company_id=c and source_table='company_employees' and source_id=employee.id::text;
 if e is null then
  if exists(select from public.company_history where company_id=c) or exists(select from public.employees where company_id=c and employee_no=employee.employee_no) or exists(select from public.entities where company_id=c and (btrim(display_name)=btrim(employee.full_name) or nullif(btrim(employee.phone),'') in (phone,mobile))) then raise exception 'potential duplicate'; end if;
  insert into public.entities(company_id,entity_type,display_name,phone,created_by) values (c,'person',employee.full_name,employee.phone,a) returning id into pe;
  insert into public.employees(company_id,entity_id,employee_no,job_title,employment_status,hire_date) values(c,pe,employee.employee_no,employee.job_title,employee.employment_status,employee.hire_date) returning id into e;
 end if;
 if not exists(select from public.employees em join public.entities en on en.id=em.entity_id where em.company_id=c and em.id=e and en.display_name=employee.full_name and en.phone is not distinct from employee.phone and em.employee_no is not distinct from employee.employee_no and em.job_title is not distinct from employee.job_title and em.hire_date is not distinct from employee.hire_date and em.employment_status=employee.employment_status) then raise exception 'employee mismatch'; end if;
 foreach t in array array['app_profiles','app_settings','company_projects','company_employees','payroll_entries','financial_entries','module_catalog','module_records'] loop
  execute format('insert into public.company_history(company_id,owner_id,source_table,source_id,project_id,employee_id,original) select $1,$2,$3,coalesce(to_jsonb(s)->>''id'',to_jsonb(s)->>''setting_key''),$4,$5,to_jsonb(s) from public.%I s on conflict do nothing',t) using c,a,t,case when t in ('company_projects','company_employees','payroll_entries') then p end,case when t in ('company_employees','payroll_entries') then e end;
  execute format('select count(*) from public.%I',t) into source_count;
  execute format('select count(*) from public.%I s join public.company_history h on h.company_id=$1 and h.owner_id=$2 and h.source_table=$3 and h.source_id=coalesce(to_jsonb(s)->>''id'',to_jsonb(s)->>''setting_key'') and h.original=to_jsonb(s)',t) into verified using c,a,t;
  if verified<>source_count then raise exception 'content mismatch in %',t;end if;
  total:=total+verified;
 end loop;
 if total<>8 or (select count(*) from public.company_history where company_id=c)<>total then raise exception 'count mismatch'; end if;
end $transfer$;
