drop policy if exists companies_read_creator on public.companies;
create policy companies_read_creator on public.companies for select to authenticated
using (created_by=(select auth.uid()));

alter table public.projects drop constraint if exists projects_employer_entity_id_company_id_fkey;
alter table public.projects drop constraint if exists projects_consultant_entity_id_company_id_fkey;
alter table public.projects
 add constraint projects_employer_entity_fk foreign key(employer_entity_id,company_id) references public.entities(id,company_id) on delete set null (employer_entity_id),
 add constraint projects_consultant_entity_fk foreign key(consultant_entity_id,company_id) references public.entities(id,company_id) on delete set null (consultant_entity_id);

alter table public.tenders drop constraint if exists tenders_project_id_company_id_fkey;
alter table public.tenders drop constraint if exists tenders_employer_entity_id_company_id_fkey;
alter table public.tenders
 add constraint tenders_project_fk foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null (project_id),
 add constraint tenders_employer_entity_fk foreign key(employer_entity_id,company_id) references public.entities(id,company_id) on delete set null (employer_entity_id);

alter table public.contracts drop constraint if exists contracts_project_id_company_id_fkey;
alter table public.contracts drop constraint if exists contracts_tender_id_company_id_fkey;
alter table public.contracts drop constraint if exists contracts_parent_contract_id_company_id_fkey;
alter table public.contracts drop constraint if exists contracts_counterparty_entity_id_company_id_fkey;
alter table public.contracts
 add constraint contracts_project_fk foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null (project_id),
 add constraint contracts_tender_fk foreign key(tender_id,company_id) references public.tenders(id,company_id) on delete set null (tender_id),
 add constraint contracts_parent_fk foreign key(parent_contract_id,company_id) references public.contracts(id,company_id) on delete set null (parent_contract_id),
 add constraint contracts_counterparty_fk foreign key(counterparty_entity_id,company_id) references public.entities(id,company_id) on delete set null (counterparty_entity_id);

alter table public.employees drop constraint if exists employees_entity_id_company_id_fkey;
alter table public.employees
 add constraint employees_entity_fk foreign key(entity_id,company_id) references public.entities(id,company_id) on delete restrict;

alter table public.project_documents drop constraint if exists project_documents_project_id_company_id_fkey;
alter table public.project_documents drop constraint if exists project_documents_contract_id_company_id_fkey;
alter table public.project_documents
 add constraint project_documents_project_fk foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null (project_id),
 add constraint project_documents_contract_fk foreign key(contract_id,company_id) references public.contracts(id,company_id) on delete set null (contract_id);
