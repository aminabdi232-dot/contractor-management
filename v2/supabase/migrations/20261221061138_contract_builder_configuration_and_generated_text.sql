alter table public.contracts
  add column if not exists contract_data jsonb not null default '{}'::jsonb,
  add column if not exists generated_contract_text text;

create table if not exists public.contract_builder_options (
  company_id uuid primary key references public.companies(id) on delete cascade,
  steps jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.contract_builder_options enable row level security;
drop policy if exists contract_builder_options_select on public.contract_builder_options;
create policy contract_builder_options_select on public.contract_builder_options
for select to authenticated
using (private.has_module_permission(company_id,'contracts','view'));
drop policy if exists contract_builder_options_insert on public.contract_builder_options;
create policy contract_builder_options_insert on public.contract_builder_options
for insert to authenticated
with check (private.has_module_permission(company_id,'contracts','create'));
drop policy if exists contract_builder_options_update on public.contract_builder_options;
create policy contract_builder_options_update on public.contract_builder_options
for update to authenticated
using (private.has_module_permission(company_id,'contracts','update'))
with check (private.has_module_permission(company_id,'contracts','update'));
