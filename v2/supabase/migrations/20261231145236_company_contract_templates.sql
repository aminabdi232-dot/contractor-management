-- One editable default template per company and contract type. Existing
-- contracts and their saved clauses are untouched.
create table public.company_contract_templates (
 company_id uuid not null references public.companies(id) on delete cascade,
 contract_type text not null check (contract_type in ('اجرایی','دستمزدی','تهیه و اجرا','تأمین تجهیزات','خرید کالا','اجاره ماشین‌آلات','خدمات','مدیریت پیمان','EPC','مشاوره','سایر')),
 clauses jsonb,
 revision integer not null default 1 check (revision > 0),
 updated_at timestamptz not null default now(),
 primary key (company_id,contract_type),
 constraint company_contract_templates_clauses_check check (
   clauses is null or case when jsonb_typeof(clauses)='array'
   then jsonb_array_length(clauses) between 1 and 100 and octet_length(clauses::text)<=500000
   else false end
 )
);
-- NULL means that the original system default is selected.
alter table public.company_contract_templates enable row level security;
revoke all on public.company_contract_templates from public,anon,authenticated;
grant select on public.company_contract_templates to authenticated;
grant insert(company_id,contract_type,clauses), update(clauses) on public.company_contract_templates to authenticated;
create policy company_contract_templates_read on public.company_contract_templates
 for select to authenticated using (private.has_module_permission(company_id,'contracts','view'));
create policy company_contract_templates_insert on public.company_contract_templates
 for insert to authenticated with check (private.is_company_admin(company_id) and private.has_module_permission(company_id,'contracts','view'));
create policy company_contract_templates_update on public.company_contract_templates
 for update to authenticated
 using (private.is_company_admin(company_id) and private.has_module_permission(company_id,'contracts','view'))
 with check (private.is_company_admin(company_id) and private.has_module_permission(company_id,'contracts','view'));
create function private.bump_contract_template_revision()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.revision:=old.revision+1;
 new.updated_at:=clock_timestamp();
 return new;
end;
$$;
revoke all on function private.bump_contract_template_revision() from public,anon,authenticated;
create trigger company_contract_template_revision before update on public.company_contract_templates
 for each row execute function private.bump_contract_template_revision();
