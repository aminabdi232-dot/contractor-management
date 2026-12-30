create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public
as $$ begin new.updated_at = now(); return new; end $$;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  legal_name text,
  national_id text,
  registration_no text,
  economic_code text,
  phone text,
  email text,
  address text,
  logo_path text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id)
);

create table if not exists public.company_memberships (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner','company_admin','project_manager','technical_manager','finance_manager','contract_manager','staff','viewer')),
  is_active boolean not null default true,
  joined_at timestamptz not null default now(),
  unique(company_id,user_id),
  unique(id,company_id)
);

create table if not exists public.entities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  entity_type text not null check (entity_type in ('person','organization')),
  display_name text not null check (length(trim(display_name)) > 0),
  first_name text,
  last_name text,
  national_id text,
  registration_no text,
  economic_code text,
  phone text,
  mobile text,
  email text,
  address text,
  notes text,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,company_id)
);
create unique index if not exists entities_company_national_id_uq
  on public.entities(company_id,national_id) where national_id is not null and national_id <> '';

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  code text,
  name text not null check (length(trim(name)) > 0),
  project_type text not null default 'general',
  execution_location text,
  employer_entity_id uuid,
  consultant_entity_id uuid,
  project_manager_id uuid references auth.users(id) on delete set null,
  status text not null default 'planning' check (status in ('planning','active','paused','completed','cancelled','archived')),
  start_date date,
  planned_end_date date,
  actual_end_date date,
  description text,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,company_id),
  unique(company_id,code),
  foreign key(employer_entity_id,company_id) references public.entities(id,company_id) on delete set null,
  foreign key(consultant_entity_id,company_id) references public.entities(id,company_id) on delete set null
);

create table if not exists public.tenders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid,
  tender_no text,
  title text not null check (length(trim(title)) > 0),
  employer_entity_id uuid,
  tender_type text,
  submission_deadline date,
  estimated_amount numeric(20,2) not null default 0 check (estimated_amount >= 0),
  status text not null default 'draft' check (status in ('draft','preparing','submitted','won','lost','cancelled','converted')),
  notes text,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,company_id),
  foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null,
  foreign key(employer_entity_id,company_id) references public.entities(id,company_id) on delete set null
);

create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid,
  tender_id uuid,
  parent_contract_id uuid,
  contract_no text,
  title text not null check (length(trim(title)) > 0),
  contract_kind text not null default 'main' check (contract_kind in ('main','subcontract','secondary_subcontract','supply','consultancy','other')),
  counterparty_entity_id uuid,
  contract_amount numeric(20,2) not null default 0 check (contract_amount >= 0),
  currency text not null default 'IRR',
  sign_date date,
  start_date date,
  end_date date,
  status text not null default 'draft' check (status in ('draft','active','suspended','completed','terminated','closed')),
  description text,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,company_id),
  foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null,
  foreign key(tender_id,company_id) references public.tenders(id,company_id) on delete set null,
  foreign key(parent_contract_id,company_id) references public.contracts(id,company_id) on delete set null,
  foreign key(counterparty_entity_id,company_id) references public.entities(id,company_id) on delete set null
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  entity_id uuid not null,
  user_id uuid references auth.users(id) on delete set null,
  employee_no text,
  job_title text,
  department text,
  employment_status text not null default 'active' check (employment_status in ('active','inactive','on_leave')),
  hire_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,company_id),
  unique(company_id,employee_no),
  foreign key(entity_id,company_id) references public.entities(id,company_id) on delete restrict
);

create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  project_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_role text not null default 'member',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(project_id,user_id),
  foreign key(project_id,company_id) references public.projects(id,company_id) on delete cascade
);

create table if not exists public.project_documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid,
  contract_id uuid,
  document_no text,
  title text not null check (length(trim(title)) > 0),
  document_type text not null default 'other',
  discipline text,
  revision text,
  document_date date,
  status text not null default 'draft' check (status in ('draft','submitted','under_review','approved','rejected','superseded')),
  storage_path text,
  description text,
  uploaded_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,company_id),
  foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null,
  foreign key(contract_id,company_id) references public.contracts(id,company_id) on delete set null
);

create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  entity_table text not null,
  entity_id uuid,
  action text not null check (action in ('insert','update','delete')),
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists projects_company_status_idx on public.projects(company_id,status);
create index if not exists contracts_company_project_idx on public.contracts(company_id,project_id);
create index if not exists contracts_parent_idx on public.contracts(parent_contract_id);
create index if not exists tenders_company_status_idx on public.tenders(company_id,status);
create index if not exists documents_company_project_idx on public.project_documents(company_id,project_id);
create index if not exists activity_company_created_idx on public.activity_log(company_id,created_at desc);

do $$
declare t text;
begin
  foreach t in array array['companies','entities','projects','tenders','contracts','employees','project_documents'] loop
    execute format('drop trigger if exists %I_set_updated_at on public.%I',t,t);
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()',t,t);
  end loop;
end $$;

create or replace function public.is_company_member(target_company uuid)
returns boolean language sql stable security definer set search_path=public
as $$
  select exists (
    select 1 from public.company_memberships m
    where m.company_id=target_company and m.user_id=(select auth.uid()) and m.is_active
  );
$$;
revoke all on function public.is_company_member(uuid) from public;
grant execute on function public.is_company_member(uuid) to authenticated;

create or replace function public.is_company_admin(target_company uuid)
returns boolean language sql stable security definer set search_path=public
as $$
  select exists (
    select 1 from public.company_memberships m
    where m.company_id=target_company and m.user_id=(select auth.uid())
      and m.is_active and m.role in ('owner','company_admin')
  );
$$;
revoke all on function public.is_company_admin(uuid) from public;
grant execute on function public.is_company_admin(uuid) to authenticated;

create or replace function public.create_company_with_owner(company_name text)
returns uuid language plpgsql security definer set search_path=public
as $$
declare new_company uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if length(trim(coalesce(company_name,'')))=0 then raise exception 'Company name is required'; end if;
  insert into public.companies(name,created_by) values(trim(company_name),auth.uid()) returning id into new_company;
  insert into public.company_memberships(company_id,user_id,role) values(new_company,auth.uid(),'owner');
  return new_company;
end;
$$;
revoke all on function public.create_company_with_owner(text) from public;
grant execute on function public.create_company_with_owner(text) to authenticated;

alter table public.companies enable row level security;
alter table public.company_memberships enable row level security;
alter table public.entities enable row level security;
alter table public.projects enable row level security;
alter table public.tenders enable row level security;
alter table public.contracts enable row level security;
alter table public.employees enable row level security;
alter table public.project_members enable row level security;
alter table public.project_documents enable row level security;
alter table public.activity_log enable row level security;

drop policy if exists companies_read_member on public.companies;
create policy companies_read_member on public.companies for select to authenticated using (public.is_company_member(id));
drop policy if exists companies_update_admin on public.companies;
create policy companies_update_admin on public.companies for update to authenticated using (public.is_company_admin(id)) with check (public.is_company_admin(id));

drop policy if exists memberships_read_company on public.company_memberships;
create policy memberships_read_company on public.company_memberships for select to authenticated using (public.is_company_member(company_id));
drop policy if exists memberships_admin_manage on public.company_memberships;
create policy memberships_admin_manage on public.company_memberships for all to authenticated using (public.is_company_admin(company_id)) with check (public.is_company_admin(company_id));

do $$
declare t text;
begin
  foreach t in array array['entities','projects','tenders','contracts','employees','project_members','project_documents'] loop
    execute format('drop policy if exists %I_member_access on public.%I',t,t);
    execute format('create policy %I_member_access on public.%I for all to authenticated using (public.is_company_member(company_id)) with check (public.is_company_member(company_id))',t,t);
  end loop;
end $$;

drop policy if exists activity_read_member on public.activity_log;
create policy activity_read_member on public.activity_log for select to authenticated using (public.is_company_member(company_id));
drop policy if exists activity_insert_member on public.activity_log;
create policy activity_insert_member on public.activity_log for insert to authenticated with check (public.is_company_member(company_id) and actor_id=(select auth.uid()));

grant select, update on public.companies to authenticated;
grant select, insert, update, delete on public.company_memberships to authenticated;
grant select, insert, update, delete on public.entities, public.projects, public.tenders, public.contracts, public.employees, public.project_members, public.project_documents to authenticated;
grant select, insert on public.activity_log to authenticated;
