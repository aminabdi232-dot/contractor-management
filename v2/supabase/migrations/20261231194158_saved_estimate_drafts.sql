-- Store versioned estimate drafts without changing project or contract records.
create table public.saved_estimates (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 project_id uuid references public.projects(id) on delete set null,
 contract_id uuid references public.contracts(id) on delete set null,
 title text not null check (char_length(btrim(title)) between 1 and 150),
 price_year integer not null default 1404 check (price_year between 1300 and 1500),
 snapshot jsonb not null check (jsonb_typeof(snapshot)='object' and snapshot->>'version'='1' and octet_length(snapshot::text)<=12582912),
 created_by uuid default auth.uid() references auth.users(id) on delete set null,
 revision integer not null default 1 check (revision>0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index saved_estimates_company_updated_idx on public.saved_estimates(company_id,updated_at desc,id);
create index saved_estimates_project_idx on public.saved_estimates(project_id);
create index saved_estimates_contract_idx on public.saved_estimates(contract_id);
create index saved_estimates_created_by_idx on public.saved_estimates(created_by);
alter table public.saved_estimates enable row level security;
revoke all on public.saved_estimates from public,anon,authenticated;
grant select on public.saved_estimates to authenticated;
grant insert(company_id,project_id,contract_id,title,price_year,snapshot),
 update(project_id,contract_id,title,price_year,snapshot) on public.saved_estimates to authenticated;
-- Links are checked against accessible rows in the same company; unlinked drafts
-- are private to their creator and company administrators until linked.
create policy saved_estimates_read on public.saved_estimates for select to authenticated
 using (
 private.has_module_permission(company_id,'quantities','view')
 and private.has_project_access(company_id,project_id)
 and (project_id is null or exists(select 1 from public.projects p where p.id=saved_estimates.project_id and p.company_id=saved_estimates.company_id))
 and (contract_id is null or exists(select 1 from public.contracts c where c.id=saved_estimates.contract_id and c.company_id=saved_estimates.company_id))
 and (project_id is not null or contract_id is not null or created_by=(select auth.uid()) or private.is_company_admin(company_id))
 );
create policy saved_estimates_insert on public.saved_estimates for insert to authenticated
 with check (
 private.has_module_permission(company_id,'quantities','create')
 and private.has_module_permission(company_id,'quantities','view')
 and private.has_project_access(company_id,project_id)
 and created_by=(select auth.uid())
 and (project_id is null or exists(select 1 from public.projects p where p.id=saved_estimates.project_id and p.company_id=saved_estimates.company_id))
 and (contract_id is null or exists(select 1 from public.contracts c where c.id=saved_estimates.contract_id and c.company_id=saved_estimates.company_id and c.project_id is not distinct from saved_estimates.project_id))
 );
create policy saved_estimates_update on public.saved_estimates for update to authenticated
 using (
 private.has_module_permission(company_id,'quantities','update')
 and private.has_module_permission(company_id,'quantities','view')
 and private.has_project_access(company_id,project_id)
 and (project_id is null or exists(select 1 from public.projects p where p.id=saved_estimates.project_id and p.company_id=saved_estimates.company_id))
 and (contract_id is null or exists(select 1 from public.contracts c where c.id=saved_estimates.contract_id and c.company_id=saved_estimates.company_id))
 and (project_id is not null or contract_id is not null or created_by=(select auth.uid()) or private.is_company_admin(company_id))
 )
 with check (
 private.has_module_permission(company_id,'quantities','update')
 and private.has_module_permission(company_id,'quantities','view')
 and private.has_project_access(company_id,project_id)
 and (project_id is null or exists(select 1 from public.projects p where p.id=saved_estimates.project_id and p.company_id=saved_estimates.company_id))
 and (contract_id is null or exists(select 1 from public.contracts c where c.id=saved_estimates.contract_id and c.company_id=saved_estimates.company_id and c.project_id is not distinct from saved_estimates.project_id))
 and (project_id is not null or contract_id is not null or created_by=(select auth.uid()) or private.is_company_admin(company_id))
 );
create function private.bump_saved_estimate_revision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 new.revision:=old.revision+1;
 new.updated_at:=clock_timestamp();
 return new;
end;
$$;
revoke all on function private.bump_saved_estimate_revision() from public,anon,authenticated;
create trigger saved_estimate_revision before update on public.saved_estimates
 for each row execute function private.bump_saved_estimate_revision();
