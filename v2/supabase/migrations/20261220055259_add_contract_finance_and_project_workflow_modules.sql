create table if not exists public.contract_items (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 contract_id uuid not null,
 item_no text,
 description text not null check(length(trim(description))>0),
 unit text,
 quantity numeric(20,4) not null default 0 check(quantity>=0),
 unit_price numeric(20,2) not null default 0 check(unit_price>=0),
 amount numeric(22,2) generated always as (round(quantity*unit_price,2)) stored,
 notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(id,company_id),
 foreign key(contract_id,company_id) references public.contracts(id,company_id) on delete cascade
);
create table if not exists public.progress_bills (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 project_id uuid,
 contract_id uuid,
 bill_no text,
 bill_type text not null default 'interim' check(bill_type in ('interim','final','advance','settlement')),
 period_start date,
 period_end date,
 gross_amount numeric(22,2) not null default 0 check(gross_amount>=0),
 deductions numeric(22,2) not null default 0 check(deductions>=0),
 net_amount numeric(22,2) generated always as (gross_amount-deductions) stored,
 status text not null default 'draft' check(status in ('draft','submitted','under_review','approved','rejected','paid')),
 submission_date date,
 approval_date date,
 notes text,
 created_by uuid default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(id,company_id),
 foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null (project_id),
 foreign key(contract_id,company_id) references public.contracts(id,company_id) on delete set null (contract_id)
);
create table if not exists public.progress_bill_items (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 progress_bill_id uuid not null,
 contract_item_id uuid,
 description text not null,
 unit text,
 quantity numeric(20,4) not null default 0 check(quantity>=0),
 unit_price numeric(20,2) not null default 0 check(unit_price>=0),
 amount numeric(22,2) generated always as (round(quantity*unit_price,2)) stored,
 created_at timestamptz not null default now(),
 unique(id,company_id),
 foreign key(progress_bill_id,company_id) references public.progress_bills(id,company_id) on delete cascade,
 foreign key(contract_item_id,company_id) references public.contract_items(id,company_id) on delete set null (contract_item_id)
);
create table if not exists public.adjustments (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 contract_id uuid,
 progress_bill_id uuid,
 index_period text not null,
 base_index numeric(18,6),
 current_index numeric(18,6),
 adjusted_amount numeric(22,2) not null default 0,
 status text not null default 'draft' check(status in ('draft','calculated','submitted','approved','paid')),
 notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(contract_id,company_id) references public.contracts(id,company_id) on delete set null (contract_id),
 foreign key(progress_bill_id,company_id) references public.progress_bills(id,company_id) on delete set null (progress_bill_id)
);
create table if not exists public.correspondence (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 project_id uuid,
 contract_id uuid,
 letter_no text,
 subject text not null,
 direction text not null check(direction in ('incoming','outgoing','internal')),
 sender_entity_id uuid,
 receiver_entity_id uuid,
 letter_date date not null default current_date,
 response_due date,
 status text not null default 'open' check(status in ('open','in_progress','answered','closed','archived')),
 body text,
 attachment_path text,
 created_by uuid default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null (project_id),
 foreign key(contract_id,company_id) references public.contracts(id,company_id) on delete set null (contract_id),
 foreign key(sender_entity_id,company_id) references public.entities(id,company_id) on delete set null (sender_entity_id),
 foreign key(receiver_entity_id,company_id) references public.entities(id,company_id) on delete set null (receiver_entity_id)
);
create table if not exists public.claims (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 project_id uuid,
 contract_id uuid,
 claim_no text,
 title text not null,
 cause text,
 requested_days integer not null default 0 check(requested_days>=0),
 approved_days integer not null default 0 check(approved_days>=0),
 requested_amount numeric(22,2) not null default 0 check(requested_amount>=0),
 approved_amount numeric(22,2) not null default 0 check(approved_amount>=0),
 status text not null default 'draft' check(status in ('draft','submitted','under_review','partially_approved','approved','rejected','closed')),
 event_date date,
 description text,
 created_by uuid default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null (project_id),
 foreign key(contract_id,company_id) references public.contracts(id,company_id) on delete set null (contract_id)
);
create table if not exists public.project_tasks (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 project_id uuid not null,
 parent_task_id uuid,
 task_code text,
 title text not null,
 baseline_start date,
 baseline_finish date,
 actual_start date,
 actual_finish date,
 weight numeric(8,4) not null default 0 check(weight>=0 and weight<=100),
 progress_percent numeric(5,2) not null default 0 check(progress_percent>=0 and progress_percent<=100),
 status text not null default 'not_started' check(status in ('not_started','in_progress','delayed','completed','on_hold')),
 responsible text,
 notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(id,company_id),
 foreign key(project_id,company_id) references public.projects(id,company_id) on delete cascade,
 foreign key(parent_task_id,company_id) references public.project_tasks(id,company_id) on delete set null (parent_task_id)
);
create table if not exists public.quality_records (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 project_id uuid,
 document_id uuid,
 record_no text,
 title text not null,
 inspection_type text,
 inspected_at date not null default current_date,
 inspector text,
 status text not null default 'pending' check(status in ('pending','accepted','rejected','nonconformity','closed')),
 nonconformity_no text,
 description text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null (project_id),
 foreign key(document_id,company_id) references public.project_documents(id,company_id) on delete set null (document_id)
);
create table if not exists public.handover_events (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 project_id uuid not null,
 event_type text not null check(event_type in ('temporary','partial','final','defects_clearance')),
 event_date date,
 status text not null default 'planned' check(status in ('planned','requested','inspected','accepted','rejected','completed')),
 outstanding_items integer not null default 0 check(outstanding_items>=0),
 description text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(project_id,company_id) references public.projects(id,company_id) on delete cascade
);
create table if not exists public.project_cost_entries (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 project_id uuid,
 contract_id uuid,
 entry_type text not null check(entry_type in ('income','cost','payment','receipt','commitment')),
 title text not null,
 amount numeric(22,2) not null default 0 check(amount>=0),
 entry_date date not null default current_date,
 reference_no text,
 status text not null default 'draft' check(status in ('draft','registered','approved','paid','cancelled')),
 notes text,
 created_by uuid default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null (project_id),
 foreign key(contract_id,company_id) references public.contracts(id,company_id) on delete set null (contract_id)
);

create index if not exists contract_items_contract_idx on public.contract_items(company_id,contract_id);
create index if not exists progress_bills_contract_idx on public.progress_bills(company_id,contract_id);
create index if not exists progress_bill_items_bill_idx on public.progress_bill_items(company_id,progress_bill_id);
create index if not exists correspondence_project_date_idx on public.correspondence(company_id,project_id,letter_date desc);
create index if not exists claims_project_idx on public.claims(company_id,project_id);
create index if not exists project_tasks_project_idx on public.project_tasks(company_id,project_id);
create index if not exists quality_records_project_idx on public.quality_records(company_id,project_id);
create index if not exists handover_events_project_idx on public.handover_events(company_id,project_id);

do $$
declare t text;
begin
 foreach t in array array['contract_items','progress_bills','adjustments','correspondence','claims','project_tasks','quality_records','handover_events','project_cost_entries'] loop
  execute format('drop trigger if exists %I_set_updated_at on public.%I',t,t);
  execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()',t,t);
 end loop;
 foreach t in array array['contract_items','progress_bills','progress_bill_items','adjustments','correspondence','claims','project_tasks','quality_records','handover_events','project_cost_entries'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('create policy %I_member_access on public.%I for all to authenticated using (private.is_company_member(company_id)) with check (private.is_company_member(company_id))',t,t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 end loop;
end $$;

drop trigger if exists progress_bill_items_activity_log on public.progress_bill_items;
create trigger progress_bill_items_activity_log after insert or update or delete on public.progress_bill_items for each row execute function public.write_activity_log();
