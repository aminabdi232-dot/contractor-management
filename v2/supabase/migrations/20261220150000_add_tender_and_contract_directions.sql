alter table public.tenders add column if not exists tender_role text not null default 'participating';
alter table public.tenders drop constraint if exists tenders_tender_role_check;
alter table public.tenders add constraint tenders_tender_role_check check (tender_role in ('participating','issuing'));

alter table public.contracts add column if not exists contract_role text not null default 'upstream';
alter table public.contracts drop constraint if exists contracts_contract_role_check;
alter table public.contracts add constraint contracts_contract_role_check check (contract_role in ('upstream','downstream'));
update public.contracts set contract_role='downstream' where contract_kind in ('subcontract','secondary_subcontract');

create index if not exists tenders_company_role_created_idx on public.tenders(company_id,tender_role,created_at desc);
create index if not exists contracts_company_role_created_idx on public.contracts(company_id,contract_role,created_at desc);
