CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE TABLE IF NOT EXISTS public.activity_log (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  company_id uuid NOT NULL,
  actor_id uuid,
  entity_table text NOT NULL,
  entity_id uuid,
  action text NOT NULL,
  summary jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.adjustments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  contract_id uuid,
  progress_bill_id uuid,
  index_period text NOT NULL,
  base_index numeric(18,6),
  current_index numeric(18,6),
  adjusted_amount numeric(22,2) DEFAULT 0 NOT NULL,
  status text DEFAULT 'draft'::text NOT NULL,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.claims (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid,
  contract_id uuid,
  claim_no text,
  title text NOT NULL,
  cause text,
  requested_days integer DEFAULT 0 NOT NULL,
  approved_days integer DEFAULT 0 NOT NULL,
  requested_amount numeric(22,2) DEFAULT 0 NOT NULL,
  approved_amount numeric(22,2) DEFAULT 0 NOT NULL,
  status text DEFAULT 'draft'::text NOT NULL,
  event_date date,
  description text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.companies (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  legal_name text,
  national_id text,
  registration_no text,
  economic_code text,
  phone text,
  email text,
  address text,
  logo_path text,
  created_by uuid DEFAULT auth.uid() NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.company_memberships (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text DEFAULT 'viewer'::text NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  joined_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.company_role_permissions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  role text NOT NULL,
  module_key text NOT NULL,
  can_view boolean DEFAULT false NOT NULL,
  can_create boolean DEFAULT false NOT NULL,
  can_update boolean DEFAULT false NOT NULL,
  can_delete boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.contract_items (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  contract_id uuid NOT NULL,
  item_no text,
  description text NOT NULL,
  unit text,
  quantity numeric(20,4) DEFAULT 0 NOT NULL,
  unit_price numeric(20,2) DEFAULT 0 NOT NULL,
  amount numeric(22,2) GENERATED ALWAYS AS (round((quantity * unit_price), 2)) STORED,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.contracts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid,
  tender_id uuid,
  parent_contract_id uuid,
  contract_no text,
  title text NOT NULL,
  contract_kind text DEFAULT 'main'::text NOT NULL,
  counterparty_entity_id uuid,
  contract_amount numeric(20,2) DEFAULT 0 NOT NULL,
  currency text DEFAULT 'IRR'::text NOT NULL,
  sign_date date,
  start_date date,
  end_date date,
  status text DEFAULT 'draft'::text NOT NULL,
  description text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.correspondence (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid,
  contract_id uuid,
  letter_no text,
  subject text NOT NULL,
  direction text NOT NULL,
  sender_entity_id uuid,
  receiver_entity_id uuid,
  letter_date date DEFAULT CURRENT_DATE NOT NULL,
  response_due date,
  status text DEFAULT 'open'::text NOT NULL,
  body text,
  attachment_path text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.employees (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  entity_id uuid NOT NULL,
  user_id uuid,
  employee_no text,
  job_title text,
  department text,
  employment_status text DEFAULT 'active'::text NOT NULL,
  hire_date date,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.entities (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  entity_type text NOT NULL,
  display_name text NOT NULL,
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
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.handover_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid NOT NULL,
  event_type text NOT NULL,
  event_date date,
  status text DEFAULT 'planned'::text NOT NULL,
  outstanding_items integer DEFAULT 0 NOT NULL,
  description text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.progress_bill_items (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  progress_bill_id uuid NOT NULL,
  contract_item_id uuid,
  description text NOT NULL,
  unit text,
  quantity numeric(20,4) DEFAULT 0 NOT NULL,
  unit_price numeric(20,2) DEFAULT 0 NOT NULL,
  amount numeric(22,2) GENERATED ALWAYS AS (round((quantity * unit_price), 2)) STORED,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.progress_bills (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid,
  contract_id uuid,
  bill_no text,
  bill_type text DEFAULT 'interim'::text NOT NULL,
  period_start date,
  period_end date,
  gross_amount numeric(22,2) DEFAULT 0 NOT NULL,
  deductions numeric(22,2) DEFAULT 0 NOT NULL,
  net_amount numeric(22,2) GENERATED ALWAYS AS ((gross_amount - deductions)) STORED,
  status text DEFAULT 'draft'::text NOT NULL,
  submission_date date,
  approval_date date,
  notes text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.project_cost_entries (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid,
  contract_id uuid,
  entry_type text NOT NULL,
  title text NOT NULL,
  amount numeric(22,2) DEFAULT 0 NOT NULL,
  entry_date date DEFAULT CURRENT_DATE NOT NULL,
  reference_no text,
  status text DEFAULT 'draft'::text NOT NULL,
  notes text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.project_documents (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid,
  contract_id uuid,
  document_no text,
  title text NOT NULL,
  document_type text DEFAULT 'other'::text NOT NULL,
  discipline text,
  revision text,
  document_date date,
  status text DEFAULT 'draft'::text NOT NULL,
  storage_path text,
  description text,
  uploaded_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.project_members (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  project_role text DEFAULT 'member'::text NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.project_tasks (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid NOT NULL,
  parent_task_id uuid,
  task_code text,
  title text NOT NULL,
  baseline_start date,
  baseline_finish date,
  actual_start date,
  actual_finish date,
  weight numeric(8,4) DEFAULT 0 NOT NULL,
  progress_percent numeric(5,2) DEFAULT 0 NOT NULL,
  status text DEFAULT 'not_started'::text NOT NULL,
  responsible text,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  code text,
  name text NOT NULL,
  project_type text DEFAULT 'general'::text NOT NULL,
  execution_location text,
  employer_entity_id uuid,
  consultant_entity_id uuid,
  project_manager_id uuid,
  status text DEFAULT 'planning'::text NOT NULL,
  start_date date,
  planned_end_date date,
  actual_end_date date,
  description text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.quality_records (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid,
  document_id uuid,
  record_no text,
  title text NOT NULL,
  inspection_type text,
  inspected_at date DEFAULT CURRENT_DATE NOT NULL,
  inspector text,
  status text DEFAULT 'pending'::text NOT NULL,
  nonconformity_no text,
  description text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.technical_reviews (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid,
  contract_id uuid,
  document_id uuid,
  review_type text DEFAULT 'drawing'::text NOT NULL,
  title text NOT NULL,
  reference_no text,
  review_status text DEFAULT 'submitted'::text NOT NULL,
  submitted_at date,
  decision_date date,
  responsible text,
  comments text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.tenders (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  project_id uuid,
  tender_no text,
  title text NOT NULL,
  employer_entity_id uuid,
  tender_type text,
  submission_deadline date,
  estimated_amount numeric(20,2) DEFAULT 0 NOT NULL,
  status text DEFAULT 'draft'::text NOT NULL,
  notes text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.activity_log ADD CONSTRAINT activity_log_action_check CHECK ((action = ANY (ARRAY['insert'::text, 'update'::text, 'delete'::text])));
ALTER TABLE public.activity_log ADD CONSTRAINT activity_log_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.activity_log ADD CONSTRAINT activity_log_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.activity_log ADD CONSTRAINT activity_log_pkey PRIMARY KEY (id);
ALTER TABLE public.adjustments ADD CONSTRAINT adjustments_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.adjustments ADD CONSTRAINT adjustments_contract_id_company_id_fkey FOREIGN KEY (contract_id, company_id) REFERENCES contracts(id, company_id) ON DELETE SET NULL (contract_id);
ALTER TABLE public.adjustments ADD CONSTRAINT adjustments_pkey PRIMARY KEY (id);
ALTER TABLE public.adjustments ADD CONSTRAINT adjustments_progress_bill_id_company_id_fkey FOREIGN KEY (progress_bill_id, company_id) REFERENCES progress_bills(id, company_id) ON DELETE SET NULL (progress_bill_id);
ALTER TABLE public.adjustments ADD CONSTRAINT adjustments_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'calculated'::text, 'submitted'::text, 'approved'::text, 'paid'::text])));
ALTER TABLE public.claims ADD CONSTRAINT claims_approved_amount_check CHECK ((approved_amount >= (0)::numeric));
ALTER TABLE public.claims ADD CONSTRAINT claims_approved_days_check CHECK ((approved_days >= 0));
ALTER TABLE public.claims ADD CONSTRAINT claims_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.claims ADD CONSTRAINT claims_contract_id_company_id_fkey FOREIGN KEY (contract_id, company_id) REFERENCES contracts(id, company_id) ON DELETE SET NULL (contract_id);
ALTER TABLE public.claims ADD CONSTRAINT claims_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.claims ADD CONSTRAINT claims_pkey PRIMARY KEY (id);
ALTER TABLE public.claims ADD CONSTRAINT claims_project_id_company_id_fkey FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE SET NULL (project_id);
ALTER TABLE public.claims ADD CONSTRAINT claims_requested_amount_check CHECK ((requested_amount >= (0)::numeric));
ALTER TABLE public.claims ADD CONSTRAINT claims_requested_days_check CHECK ((requested_days >= 0));
ALTER TABLE public.claims ADD CONSTRAINT claims_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'submitted'::text, 'under_review'::text, 'partially_approved'::text, 'approved'::text, 'rejected'::text, 'closed'::text])));
ALTER TABLE public.companies ADD CONSTRAINT companies_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.companies ADD CONSTRAINT companies_name_check CHECK ((length(TRIM(BOTH FROM name)) > 0));
ALTER TABLE public.companies ADD CONSTRAINT companies_pkey PRIMARY KEY (id);
ALTER TABLE public.company_memberships ADD CONSTRAINT company_memberships_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.company_memberships ADD CONSTRAINT company_memberships_company_id_user_id_key UNIQUE (company_id, user_id);
ALTER TABLE public.company_memberships ADD CONSTRAINT company_memberships_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.company_memberships ADD CONSTRAINT company_memberships_pkey PRIMARY KEY (id);
ALTER TABLE public.company_memberships ADD CONSTRAINT company_memberships_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'company_admin'::text, 'project_manager'::text, 'technical_manager'::text, 'finance_manager'::text, 'contract_manager'::text, 'staff'::text, 'viewer'::text])));
ALTER TABLE public.company_memberships ADD CONSTRAINT company_memberships_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.company_role_permissions ADD CONSTRAINT company_role_permissions_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.company_role_permissions ADD CONSTRAINT company_role_permissions_company_id_role_module_key_key UNIQUE (company_id, role, module_key);
ALTER TABLE public.company_role_permissions ADD CONSTRAINT company_role_permissions_pkey PRIMARY KEY (id);
ALTER TABLE public.company_role_permissions ADD CONSTRAINT company_role_permissions_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'company_admin'::text, 'project_manager'::text, 'technical_manager'::text, 'finance_manager'::text, 'contract_manager'::text, 'staff'::text, 'viewer'::text])));
ALTER TABLE public.contract_items ADD CONSTRAINT contract_items_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.contract_items ADD CONSTRAINT contract_items_contract_id_company_id_fkey FOREIGN KEY (contract_id, company_id) REFERENCES contracts(id, company_id) ON DELETE CASCADE;
ALTER TABLE public.contract_items ADD CONSTRAINT contract_items_description_check CHECK ((length(TRIM(BOTH FROM description)) > 0));
ALTER TABLE public.contract_items ADD CONSTRAINT contract_items_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.contract_items ADD CONSTRAINT contract_items_pkey PRIMARY KEY (id);
ALTER TABLE public.contract_items ADD CONSTRAINT contract_items_quantity_check CHECK ((quantity >= (0)::numeric));
ALTER TABLE public.contract_items ADD CONSTRAINT contract_items_unit_price_check CHECK ((unit_price >= (0)::numeric));
ALTER TABLE public.contracts ADD CONSTRAINT contracts_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.contracts ADD CONSTRAINT contracts_contract_amount_check CHECK ((contract_amount >= (0)::numeric));
ALTER TABLE public.contracts ADD CONSTRAINT contracts_contract_kind_check CHECK ((contract_kind = ANY (ARRAY['main'::text, 'subcontract'::text, 'secondary_subcontract'::text, 'supply'::text, 'consultancy'::text, 'other'::text])));
ALTER TABLE public.contracts ADD CONSTRAINT contracts_counterparty_fk FOREIGN KEY (counterparty_entity_id, company_id) REFERENCES entities(id, company_id) ON DELETE SET NULL (counterparty_entity_id);
ALTER TABLE public.contracts ADD CONSTRAINT contracts_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.contracts ADD CONSTRAINT contracts_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.contracts ADD CONSTRAINT contracts_parent_fk FOREIGN KEY (parent_contract_id, company_id) REFERENCES contracts(id, company_id) ON DELETE SET NULL (parent_contract_id);
ALTER TABLE public.contracts ADD CONSTRAINT contracts_pkey PRIMARY KEY (id);
ALTER TABLE public.contracts ADD CONSTRAINT contracts_project_fk FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE SET NULL (project_id);
ALTER TABLE public.contracts ADD CONSTRAINT contracts_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'suspended'::text, 'completed'::text, 'terminated'::text, 'closed'::text])));
ALTER TABLE public.contracts ADD CONSTRAINT contracts_tender_fk FOREIGN KEY (tender_id, company_id) REFERENCES tenders(id, company_id) ON DELETE SET NULL (tender_id);
ALTER TABLE public.contracts ADD CONSTRAINT contracts_title_check CHECK ((length(TRIM(BOTH FROM title)) > 0));
ALTER TABLE public.correspondence ADD CONSTRAINT correspondence_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.correspondence ADD CONSTRAINT correspondence_contract_id_company_id_fkey FOREIGN KEY (contract_id, company_id) REFERENCES contracts(id, company_id) ON DELETE SET NULL (contract_id);
ALTER TABLE public.correspondence ADD CONSTRAINT correspondence_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.correspondence ADD CONSTRAINT correspondence_direction_check CHECK ((direction = ANY (ARRAY['incoming'::text, 'outgoing'::text, 'internal'::text])));
ALTER TABLE public.correspondence ADD CONSTRAINT correspondence_pkey PRIMARY KEY (id);
ALTER TABLE public.correspondence ADD CONSTRAINT correspondence_project_id_company_id_fkey FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE SET NULL (project_id);
ALTER TABLE public.correspondence ADD CONSTRAINT correspondence_receiver_entity_id_company_id_fkey FOREIGN KEY (receiver_entity_id, company_id) REFERENCES entities(id, company_id) ON DELETE SET NULL (receiver_entity_id);
ALTER TABLE public.correspondence ADD CONSTRAINT correspondence_sender_entity_id_company_id_fkey FOREIGN KEY (sender_entity_id, company_id) REFERENCES entities(id, company_id) ON DELETE SET NULL (sender_entity_id);
ALTER TABLE public.correspondence ADD CONSTRAINT correspondence_status_check CHECK ((status = ANY (ARRAY['open'::text, 'in_progress'::text, 'answered'::text, 'closed'::text, 'archived'::text])));
ALTER TABLE public.employees ADD CONSTRAINT employees_company_id_employee_no_key UNIQUE (company_id, employee_no);
ALTER TABLE public.employees ADD CONSTRAINT employees_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.employees ADD CONSTRAINT employees_employment_status_check CHECK ((employment_status = ANY (ARRAY['active'::text, 'inactive'::text, 'on_leave'::text])));
ALTER TABLE public.employees ADD CONSTRAINT employees_entity_fk FOREIGN KEY (entity_id, company_id) REFERENCES entities(id, company_id) ON DELETE RESTRICT;
ALTER TABLE public.employees ADD CONSTRAINT employees_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.employees ADD CONSTRAINT employees_pkey PRIMARY KEY (id);
ALTER TABLE public.employees ADD CONSTRAINT employees_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.entities ADD CONSTRAINT entities_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.entities ADD CONSTRAINT entities_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.entities ADD CONSTRAINT entities_display_name_check CHECK ((length(TRIM(BOTH FROM display_name)) > 0));
ALTER TABLE public.entities ADD CONSTRAINT entities_entity_type_check CHECK ((entity_type = ANY (ARRAY['person'::text, 'organization'::text])));
ALTER TABLE public.entities ADD CONSTRAINT entities_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.entities ADD CONSTRAINT entities_pkey PRIMARY KEY (id);
ALTER TABLE public.handover_events ADD CONSTRAINT handover_events_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.handover_events ADD CONSTRAINT handover_events_event_type_check CHECK ((event_type = ANY (ARRAY['temporary'::text, 'partial'::text, 'final'::text, 'defects_clearance'::text])));
ALTER TABLE public.handover_events ADD CONSTRAINT handover_events_outstanding_items_check CHECK ((outstanding_items >= 0));
ALTER TABLE public.handover_events ADD CONSTRAINT handover_events_pkey PRIMARY KEY (id);
ALTER TABLE public.handover_events ADD CONSTRAINT handover_events_project_id_company_id_fkey FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE CASCADE;
ALTER TABLE public.handover_events ADD CONSTRAINT handover_events_status_check CHECK ((status = ANY (ARRAY['planned'::text, 'requested'::text, 'inspected'::text, 'accepted'::text, 'rejected'::text, 'completed'::text])));
ALTER TABLE public.progress_bill_items ADD CONSTRAINT progress_bill_items_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.progress_bill_items ADD CONSTRAINT progress_bill_items_contract_item_id_company_id_fkey FOREIGN KEY (contract_item_id, company_id) REFERENCES contract_items(id, company_id) ON DELETE SET NULL (contract_item_id);
ALTER TABLE public.progress_bill_items ADD CONSTRAINT progress_bill_items_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.progress_bill_items ADD CONSTRAINT progress_bill_items_pkey PRIMARY KEY (id);
ALTER TABLE public.progress_bill_items ADD CONSTRAINT progress_bill_items_progress_bill_id_company_id_fkey FOREIGN KEY (progress_bill_id, company_id) REFERENCES progress_bills(id, company_id) ON DELETE CASCADE;
ALTER TABLE public.progress_bill_items ADD CONSTRAINT progress_bill_items_quantity_check CHECK ((quantity >= (0)::numeric));
ALTER TABLE public.progress_bill_items ADD CONSTRAINT progress_bill_items_unit_price_check CHECK ((unit_price >= (0)::numeric));
ALTER TABLE public.progress_bills ADD CONSTRAINT progress_bills_bill_type_check CHECK ((bill_type = ANY (ARRAY['interim'::text, 'final'::text, 'advance'::text, 'settlement'::text])));
ALTER TABLE public.progress_bills ADD CONSTRAINT progress_bills_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.progress_bills ADD CONSTRAINT progress_bills_contract_id_company_id_fkey FOREIGN KEY (contract_id, company_id) REFERENCES contracts(id, company_id) ON DELETE SET NULL (contract_id);
ALTER TABLE public.progress_bills ADD CONSTRAINT progress_bills_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.progress_bills ADD CONSTRAINT progress_bills_deductions_check CHECK ((deductions >= (0)::numeric));
ALTER TABLE public.progress_bills ADD CONSTRAINT progress_bills_gross_amount_check CHECK ((gross_amount >= (0)::numeric));
ALTER TABLE public.progress_bills ADD CONSTRAINT progress_bills_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.progress_bills ADD CONSTRAINT progress_bills_pkey PRIMARY KEY (id);
ALTER TABLE public.progress_bills ADD CONSTRAINT progress_bills_project_id_company_id_fkey FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE SET NULL (project_id);
ALTER TABLE public.progress_bills ADD CONSTRAINT progress_bills_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'submitted'::text, 'under_review'::text, 'approved'::text, 'rejected'::text, 'paid'::text])));
ALTER TABLE public.project_cost_entries ADD CONSTRAINT project_cost_entries_amount_check CHECK ((amount >= (0)::numeric));
ALTER TABLE public.project_cost_entries ADD CONSTRAINT project_cost_entries_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.project_cost_entries ADD CONSTRAINT project_cost_entries_contract_id_company_id_fkey FOREIGN KEY (contract_id, company_id) REFERENCES contracts(id, company_id) ON DELETE SET NULL (contract_id);
ALTER TABLE public.project_cost_entries ADD CONSTRAINT project_cost_entries_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.project_cost_entries ADD CONSTRAINT project_cost_entries_entry_type_check CHECK ((entry_type = ANY (ARRAY['income'::text, 'cost'::text, 'payment'::text, 'receipt'::text, 'commitment'::text])));
ALTER TABLE public.project_cost_entries ADD CONSTRAINT project_cost_entries_pkey PRIMARY KEY (id);
ALTER TABLE public.project_cost_entries ADD CONSTRAINT project_cost_entries_project_id_company_id_fkey FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE SET NULL (project_id);
ALTER TABLE public.project_cost_entries ADD CONSTRAINT project_cost_entries_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'registered'::text, 'approved'::text, 'paid'::text, 'cancelled'::text])));
ALTER TABLE public.project_documents ADD CONSTRAINT project_documents_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.project_documents ADD CONSTRAINT project_documents_contract_fk FOREIGN KEY (contract_id, company_id) REFERENCES contracts(id, company_id) ON DELETE SET NULL (contract_id);
ALTER TABLE public.project_documents ADD CONSTRAINT project_documents_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.project_documents ADD CONSTRAINT project_documents_pkey PRIMARY KEY (id);
ALTER TABLE public.project_documents ADD CONSTRAINT project_documents_project_fk FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE SET NULL (project_id);
ALTER TABLE public.project_documents ADD CONSTRAINT project_documents_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'submitted'::text, 'under_review'::text, 'approved'::text, 'rejected'::text, 'superseded'::text])));
ALTER TABLE public.project_documents ADD CONSTRAINT project_documents_title_check CHECK ((length(TRIM(BOTH FROM title)) > 0));
ALTER TABLE public.project_documents ADD CONSTRAINT project_documents_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES auth.users(id);
ALTER TABLE public.project_members ADD CONSTRAINT project_members_pkey PRIMARY KEY (id);
ALTER TABLE public.project_members ADD CONSTRAINT project_members_project_id_company_id_fkey FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE CASCADE;
ALTER TABLE public.project_members ADD CONSTRAINT project_members_project_id_user_id_key UNIQUE (project_id, user_id);
ALTER TABLE public.project_members ADD CONSTRAINT project_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.project_tasks ADD CONSTRAINT project_tasks_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.project_tasks ADD CONSTRAINT project_tasks_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.project_tasks ADD CONSTRAINT project_tasks_parent_task_id_company_id_fkey FOREIGN KEY (parent_task_id, company_id) REFERENCES project_tasks(id, company_id) ON DELETE SET NULL (parent_task_id);
ALTER TABLE public.project_tasks ADD CONSTRAINT project_tasks_pkey PRIMARY KEY (id);
ALTER TABLE public.project_tasks ADD CONSTRAINT project_tasks_progress_percent_check CHECK (((progress_percent >= (0)::numeric) AND (progress_percent <= (100)::numeric)));
ALTER TABLE public.project_tasks ADD CONSTRAINT project_tasks_project_id_company_id_fkey FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE CASCADE;
ALTER TABLE public.project_tasks ADD CONSTRAINT project_tasks_status_check CHECK ((status = ANY (ARRAY['not_started'::text, 'in_progress'::text, 'delayed'::text, 'completed'::text, 'on_hold'::text])));
ALTER TABLE public.project_tasks ADD CONSTRAINT project_tasks_weight_check CHECK (((weight >= (0)::numeric) AND (weight <= (100)::numeric)));
ALTER TABLE public.projects ADD CONSTRAINT projects_company_id_code_key UNIQUE (company_id, code);
ALTER TABLE public.projects ADD CONSTRAINT projects_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.projects ADD CONSTRAINT projects_consultant_entity_fk FOREIGN KEY (consultant_entity_id, company_id) REFERENCES entities(id, company_id) ON DELETE SET NULL (consultant_entity_id);
ALTER TABLE public.projects ADD CONSTRAINT projects_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.projects ADD CONSTRAINT projects_employer_entity_fk FOREIGN KEY (employer_entity_id, company_id) REFERENCES entities(id, company_id) ON DELETE SET NULL (employer_entity_id);
ALTER TABLE public.projects ADD CONSTRAINT projects_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.projects ADD CONSTRAINT projects_name_check CHECK ((length(TRIM(BOTH FROM name)) > 0));
ALTER TABLE public.projects ADD CONSTRAINT projects_pkey PRIMARY KEY (id);
ALTER TABLE public.projects ADD CONSTRAINT projects_project_manager_id_fkey FOREIGN KEY (project_manager_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.projects ADD CONSTRAINT projects_status_check CHECK ((status = ANY (ARRAY['planning'::text, 'active'::text, 'paused'::text, 'completed'::text, 'cancelled'::text, 'archived'::text])));
ALTER TABLE public.quality_records ADD CONSTRAINT quality_records_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.quality_records ADD CONSTRAINT quality_records_document_id_company_id_fkey FOREIGN KEY (document_id, company_id) REFERENCES project_documents(id, company_id) ON DELETE SET NULL (document_id);
ALTER TABLE public.quality_records ADD CONSTRAINT quality_records_pkey PRIMARY KEY (id);
ALTER TABLE public.quality_records ADD CONSTRAINT quality_records_project_id_company_id_fkey FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE SET NULL (project_id);
ALTER TABLE public.quality_records ADD CONSTRAINT quality_records_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text, 'nonconformity'::text, 'closed'::text])));
ALTER TABLE public.technical_reviews ADD CONSTRAINT technical_reviews_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.technical_reviews ADD CONSTRAINT technical_reviews_contract_id_company_id_fkey FOREIGN KEY (contract_id, company_id) REFERENCES contracts(id, company_id) ON DELETE SET NULL (contract_id);
ALTER TABLE public.technical_reviews ADD CONSTRAINT technical_reviews_document_id_company_id_fkey FOREIGN KEY (document_id, company_id) REFERENCES project_documents(id, company_id) ON DELETE SET NULL (document_id);
ALTER TABLE public.technical_reviews ADD CONSTRAINT technical_reviews_pkey PRIMARY KEY (id);
ALTER TABLE public.technical_reviews ADD CONSTRAINT technical_reviews_project_id_company_id_fkey FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE SET NULL (project_id);
ALTER TABLE public.technical_reviews ADD CONSTRAINT technical_reviews_review_status_check CHECK ((review_status = ANY (ARRAY['draft'::text, 'submitted'::text, 'under_review'::text, 'approved'::text, 'approved_with_comments'::text, 'rejected'::text, 'resubmit'::text])));
ALTER TABLE public.technical_reviews ADD CONSTRAINT technical_reviews_review_type_check CHECK ((review_type = ANY (ARRAY['drawing'::text, 'shop_drawing'::text, 'material_submittal'::text, 'rfi'::text, 'technical_query'::text, 'method_statement'::text, 'other'::text])));
ALTER TABLE public.tenders ADD CONSTRAINT tenders_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.tenders ADD CONSTRAINT tenders_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.tenders ADD CONSTRAINT tenders_employer_entity_fk FOREIGN KEY (employer_entity_id, company_id) REFERENCES entities(id, company_id) ON DELETE SET NULL (employer_entity_id);
ALTER TABLE public.tenders ADD CONSTRAINT tenders_estimated_amount_check CHECK ((estimated_amount >= (0)::numeric));
ALTER TABLE public.tenders ADD CONSTRAINT tenders_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.tenders ADD CONSTRAINT tenders_pkey PRIMARY KEY (id);
ALTER TABLE public.tenders ADD CONSTRAINT tenders_project_fk FOREIGN KEY (project_id, company_id) REFERENCES projects(id, company_id) ON DELETE SET NULL (project_id);
ALTER TABLE public.tenders ADD CONSTRAINT tenders_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'preparing'::text, 'submitted'::text, 'won'::text, 'lost'::text, 'cancelled'::text, 'converted'::text])));
ALTER TABLE public.tenders ADD CONSTRAINT tenders_title_check CHECK ((length(TRIM(BOTH FROM title)) > 0));

CREATE INDEX activity_company_created_idx ON public.activity_log USING btree (company_id, created_at DESC);
CREATE INDEX claims_project_idx ON public.claims USING btree (company_id, project_id);
CREATE INDEX contract_items_contract_idx ON public.contract_items USING btree (company_id, contract_id);
CREATE INDEX contracts_company_project_idx ON public.contracts USING btree (company_id, project_id);
CREATE INDEX contracts_parent_idx ON public.contracts USING btree (parent_contract_id);
CREATE INDEX correspondence_project_date_idx ON public.correspondence USING btree (company_id, project_id, letter_date DESC);
CREATE UNIQUE INDEX entities_company_national_id_uq ON public.entities USING btree (company_id, national_id) WHERE ((national_id IS NOT NULL) AND (national_id <> ''::text));
CREATE INDEX handover_events_project_idx ON public.handover_events USING btree (company_id, project_id);
CREATE INDEX progress_bill_items_bill_idx ON public.progress_bill_items USING btree (company_id, progress_bill_id);
CREATE INDEX progress_bills_contract_idx ON public.progress_bills USING btree (company_id, contract_id);
CREATE INDEX documents_company_project_idx ON public.project_documents USING btree (company_id, project_id);
CREATE INDEX project_tasks_project_idx ON public.project_tasks USING btree (company_id, project_id);
CREATE INDEX projects_company_status_idx ON public.projects USING btree (company_id, status);
CREATE INDEX quality_records_project_idx ON public.quality_records USING btree (company_id, project_id);
CREATE INDEX technical_reviews_project_idx ON public.technical_reviews USING btree (company_id, project_id, created_at DESC);
CREATE INDEX tenders_company_status_idx ON public.tenders USING btree (company_id, status);

CREATE OR REPLACE FUNCTION private.create_company_with_owner_impl(company_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION private.has_module_permission(target_company uuid, target_module text, target_action text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(
  select 1 from public.company_memberships m
  where m.company_id=target_company and m.user_id=(select auth.uid()) and m.is_active
   and (
    m.role in ('owner','company_admin')
    or exists(
      select 1 from public.company_role_permissions p
      where p.company_id=m.company_id and p.role=m.role and p.module_key=target_module
       and case target_action
        when 'view' then p.can_view
        when 'create' then p.can_create
        when 'update' then p.can_update
        when 'delete' then p.can_delete
        else false
       end
    )
   )
 );
$function$
;

CREATE OR REPLACE FUNCTION private.is_company_admin(target_company uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists (select 1 from public.company_memberships m
  where m.company_id=target_company and m.user_id=(select auth.uid())
  and m.is_active and m.role in ('owner','company_admin'));
$function$
;

CREATE OR REPLACE FUNCTION private.is_company_member(target_company uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists (select 1 from public.company_memberships m
  where m.company_id=target_company and m.user_id=(select auth.uid()) and m.is_active);
$function$
;

CREATE OR REPLACE FUNCTION public.create_company_with_owner(company_name text)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
 select private.create_company_with_owner_impl(company_name);
$function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ begin new.updated_at = now(); return new; end $function$
;

CREATE OR REPLACE FUNCTION public.write_activity_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare target_company uuid;
declare target_id uuid;
begin
 if tg_op='DELETE' then target_company:=old.company_id; target_id:=old.id;
 else target_company:=new.company_id; target_id:=new.id; end if;
 insert into public.activity_log(company_id,actor_id,entity_table,entity_id,action,summary)
 values(target_company,(select auth.uid()),tg_table_name,target_id,lower(tg_op),
 case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end);
 if tg_op='DELETE' then return old; else return new; end if;
end;
$function$
;

ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.correspondence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.handover_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_bill_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_cost_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quality_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technical_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenders ENABLE ROW LEVEL SECURITY;

CREATE POLICY activity_insert_member ON public.activity_log AS permissive FOR INSERT TO authenticated WITH CHECK ((private.is_company_member(company_id) AND (actor_id = ( SELECT auth.uid() AS uid))));
CREATE POLICY activity_read_member ON public.activity_log AS permissive FOR SELECT TO authenticated USING (private.is_company_member(company_id));
CREATE POLICY adjustments_delete_permission ON public.adjustments AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'adjustment'::text, 'delete'::text));
CREATE POLICY adjustments_insert_permission ON public.adjustments AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'adjustment'::text, 'create'::text));
CREATE POLICY adjustments_select_permission ON public.adjustments AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'adjustment'::text, 'view'::text));
CREATE POLICY adjustments_update_permission ON public.adjustments AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'adjustment'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'adjustment'::text, 'update'::text));
CREATE POLICY claims_delete_permission ON public.claims AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'claims'::text, 'delete'::text));
CREATE POLICY claims_insert_permission ON public.claims AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'claims'::text, 'create'::text));
CREATE POLICY claims_select_permission ON public.claims AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'claims'::text, 'view'::text));
CREATE POLICY claims_update_permission ON public.claims AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'claims'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'claims'::text, 'update'::text));
CREATE POLICY companies_read_access ON public.companies AS permissive FOR SELECT TO authenticated USING (((created_by = ( SELECT auth.uid() AS uid)) OR private.is_company_member(id)));
CREATE POLICY companies_update_admin ON public.companies AS permissive FOR UPDATE TO authenticated USING (private.is_company_admin(id)) WITH CHECK (private.is_company_admin(id));
CREATE POLICY memberships_admin_delete ON public.company_memberships AS permissive FOR DELETE TO authenticated USING (private.is_company_admin(company_id));
CREATE POLICY memberships_admin_manage ON public.company_memberships AS permissive FOR UPDATE TO authenticated USING (private.is_company_admin(company_id)) WITH CHECK (private.is_company_admin(company_id));
CREATE POLICY memberships_read_company ON public.company_memberships AS permissive FOR SELECT TO authenticated USING (private.is_company_member(company_id));
CREATE POLICY company_role_permissions_delete_admin ON public.company_role_permissions AS permissive FOR DELETE TO authenticated USING ((private.is_company_admin(company_id) AND (role <> ALL (ARRAY['owner'::text, 'company_admin'::text]))));
CREATE POLICY company_role_permissions_insert_admin ON public.company_role_permissions AS permissive FOR INSERT TO authenticated WITH CHECK (private.is_company_admin(company_id));
CREATE POLICY company_role_permissions_read_role ON public.company_role_permissions AS permissive FOR SELECT TO authenticated USING ((private.is_company_admin(company_id) OR (private.is_company_member(company_id) AND (EXISTS ( SELECT 1
   FROM company_memberships m
  WHERE ((m.company_id = company_role_permissions.company_id) AND (m.user_id = ( SELECT auth.uid() AS uid)) AND m.is_active AND (m.role = company_role_permissions.role)))))));
CREATE POLICY company_role_permissions_update_admin ON public.company_role_permissions AS permissive FOR UPDATE TO authenticated USING ((private.is_company_admin(company_id) AND (role <> ALL (ARRAY['owner'::text, 'company_admin'::text])))) WITH CHECK ((private.is_company_admin(company_id) AND (role <> ALL (ARRAY['owner'::text, 'company_admin'::text]))));
CREATE POLICY contract_items_delete_permission ON public.contract_items AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'quantities'::text, 'delete'::text));
CREATE POLICY contract_items_insert_permission ON public.contract_items AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'quantities'::text, 'create'::text));
CREATE POLICY contract_items_select_permission ON public.contract_items AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'quantities'::text, 'view'::text));
CREATE POLICY contract_items_update_permission ON public.contract_items AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'quantities'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'quantities'::text, 'update'::text));
CREATE POLICY contracts_delete_permission ON public.contracts AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'contracts'::text, 'delete'::text));
CREATE POLICY contracts_insert_permission ON public.contracts AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'contracts'::text, 'create'::text));
CREATE POLICY contracts_select_permission ON public.contracts AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'contracts'::text, 'view'::text));
CREATE POLICY contracts_update_permission ON public.contracts AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'contracts'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'contracts'::text, 'update'::text));
CREATE POLICY correspondence_delete_permission ON public.correspondence AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'correspondence'::text, 'delete'::text));
CREATE POLICY correspondence_insert_permission ON public.correspondence AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'correspondence'::text, 'create'::text));
CREATE POLICY correspondence_select_permission ON public.correspondence AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'correspondence'::text, 'view'::text));
CREATE POLICY correspondence_update_permission ON public.correspondence AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'correspondence'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'correspondence'::text, 'update'::text));
CREATE POLICY employees_delete_permission ON public.employees AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'employees'::text, 'delete'::text));
CREATE POLICY employees_insert_permission ON public.employees AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'employees'::text, 'create'::text));
CREATE POLICY employees_select_permission ON public.employees AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'employees'::text, 'view'::text));
CREATE POLICY employees_update_permission ON public.employees AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'employees'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'employees'::text, 'update'::text));
CREATE POLICY entities_delete_permission ON public.entities AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'entities'::text, 'delete'::text));
CREATE POLICY entities_insert_permission ON public.entities AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'entities'::text, 'create'::text));
CREATE POLICY entities_select_permission ON public.entities AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'entities'::text, 'view'::text));
CREATE POLICY entities_update_permission ON public.entities AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'entities'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'entities'::text, 'update'::text));
CREATE POLICY handover_events_delete_permission ON public.handover_events AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'handover'::text, 'delete'::text));
CREATE POLICY handover_events_insert_permission ON public.handover_events AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'handover'::text, 'create'::text));
CREATE POLICY handover_events_select_permission ON public.handover_events AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'handover'::text, 'view'::text));
CREATE POLICY handover_events_update_permission ON public.handover_events AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'handover'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'handover'::text, 'update'::text));
CREATE POLICY progress_bill_items_delete_permission ON public.progress_bill_items AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'delete'::text));
CREATE POLICY progress_bill_items_insert_permission ON public.progress_bill_items AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'billing'::text, 'create'::text));
CREATE POLICY progress_bill_items_select_permission ON public.progress_bill_items AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'view'::text));
CREATE POLICY progress_bill_items_update_permission ON public.progress_bill_items AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'billing'::text, 'update'::text));
CREATE POLICY progress_bills_delete_permission ON public.progress_bills AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'delete'::text));
CREATE POLICY progress_bills_insert_permission ON public.progress_bills AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'billing'::text, 'create'::text));
CREATE POLICY progress_bills_select_permission ON public.progress_bills AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'view'::text));
CREATE POLICY progress_bills_update_permission ON public.progress_bills AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'billing'::text, 'update'::text));
CREATE POLICY project_cost_entries_delete_permission ON public.project_cost_entries AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'finance'::text, 'delete'::text));
CREATE POLICY project_cost_entries_insert_permission ON public.project_cost_entries AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'finance'::text, 'create'::text));
CREATE POLICY project_cost_entries_select_permission ON public.project_cost_entries AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'finance'::text, 'view'::text));
CREATE POLICY project_cost_entries_update_permission ON public.project_cost_entries AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'finance'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'finance'::text, 'update'::text));
CREATE POLICY project_documents_delete_permission ON public.project_documents AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'documents'::text, 'delete'::text));
CREATE POLICY project_documents_insert_permission ON public.project_documents AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'documents'::text, 'create'::text));
CREATE POLICY project_documents_select_permission ON public.project_documents AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'documents'::text, 'view'::text));
CREATE POLICY project_documents_update_permission ON public.project_documents AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'documents'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'documents'::text, 'update'::text));
CREATE POLICY project_members_delete_admin ON public.project_members AS permissive FOR DELETE TO authenticated USING (private.is_company_admin(company_id));
CREATE POLICY project_members_insert_admin ON public.project_members AS permissive FOR INSERT TO authenticated WITH CHECK (private.is_company_admin(company_id));
CREATE POLICY project_members_read_member ON public.project_members AS permissive FOR SELECT TO authenticated USING (private.is_company_member(company_id));
CREATE POLICY project_members_update_admin ON public.project_members AS permissive FOR UPDATE TO authenticated USING (private.is_company_admin(company_id)) WITH CHECK (private.is_company_admin(company_id));
CREATE POLICY project_tasks_delete_permission ON public.project_tasks AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'planning'::text, 'delete'::text));
CREATE POLICY project_tasks_insert_permission ON public.project_tasks AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'planning'::text, 'create'::text));
CREATE POLICY project_tasks_select_permission ON public.project_tasks AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'planning'::text, 'view'::text));
CREATE POLICY project_tasks_update_permission ON public.project_tasks AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'planning'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'planning'::text, 'update'::text));
CREATE POLICY projects_delete_permission ON public.projects AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'projects'::text, 'delete'::text));
CREATE POLICY projects_insert_permission ON public.projects AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'projects'::text, 'create'::text));
CREATE POLICY projects_select_permission ON public.projects AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'projects'::text, 'view'::text));
CREATE POLICY projects_update_permission ON public.projects AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'projects'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'projects'::text, 'update'::text));
CREATE POLICY quality_records_delete_permission ON public.quality_records AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'quality'::text, 'delete'::text));
CREATE POLICY quality_records_insert_permission ON public.quality_records AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'quality'::text, 'create'::text));
CREATE POLICY quality_records_select_permission ON public.quality_records AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'quality'::text, 'view'::text));
CREATE POLICY quality_records_update_permission ON public.quality_records AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'quality'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'quality'::text, 'update'::text));
CREATE POLICY technical_reviews_delete_permission ON public.technical_reviews AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'technical'::text, 'delete'::text));
CREATE POLICY technical_reviews_insert_permission ON public.technical_reviews AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'technical'::text, 'create'::text));
CREATE POLICY technical_reviews_select_permission ON public.technical_reviews AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'technical'::text, 'view'::text));
CREATE POLICY technical_reviews_update_permission ON public.technical_reviews AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'technical'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'technical'::text, 'update'::text));
CREATE POLICY tenders_delete_permission ON public.tenders AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'tenders'::text, 'delete'::text));
CREATE POLICY tenders_insert_permission ON public.tenders AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'tenders'::text, 'create'::text));
CREATE POLICY tenders_select_permission ON public.tenders AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'tenders'::text, 'view'::text));
CREATE POLICY tenders_update_permission ON public.tenders AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'tenders'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'tenders'::text, 'update'::text));

CREATE TRIGGER adjustments_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.adjustments FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER adjustments_set_updated_at BEFORE UPDATE ON public.adjustments FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER claims_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.claims FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER claims_set_updated_at BEFORE UPDATE ON public.claims FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER companies_set_updated_at BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER company_role_permissions_set_updated_at BEFORE UPDATE ON public.company_role_permissions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER contract_items_set_updated_at BEFORE UPDATE ON public.contract_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER contracts_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER contracts_set_updated_at BEFORE UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER correspondence_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.correspondence FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER correspondence_set_updated_at BEFORE UPDATE ON public.correspondence FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER employees_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER employees_set_updated_at BEFORE UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER entities_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.entities FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER entities_set_updated_at BEFORE UPDATE ON public.entities FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER handover_events_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.handover_events FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER handover_events_set_updated_at BEFORE UPDATE ON public.handover_events FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER progress_bill_items_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.progress_bill_items FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER progress_bills_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.progress_bills FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER progress_bills_set_updated_at BEFORE UPDATE ON public.progress_bills FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER project_cost_entries_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.project_cost_entries FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER project_cost_entries_set_updated_at BEFORE UPDATE ON public.project_cost_entries FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER project_documents_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.project_documents FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER project_documents_set_updated_at BEFORE UPDATE ON public.project_documents FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER project_tasks_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.project_tasks FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER project_tasks_set_updated_at BEFORE UPDATE ON public.project_tasks FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER projects_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER projects_set_updated_at BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER quality_records_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.quality_records FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER quality_records_set_updated_at BEFORE UPDATE ON public.quality_records FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER technical_reviews_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.technical_reviews FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER technical_reviews_set_updated_at BEFORE UPDATE ON public.technical_reviews FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER tenders_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.tenders FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER tenders_set_updated_at BEFORE UPDATE ON public.tenders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.activity_log TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.adjustments TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.claims TO authenticated;
GRANT DELETE, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.companies TO authenticated;
GRANT DELETE, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.company_memberships TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.company_role_permissions TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.contract_items TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.contracts TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.correspondence TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.employees TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.entities TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.handover_events TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.progress_bill_items TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.progress_bills TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.project_cost_entries TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.project_documents TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.project_members TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.project_tasks TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.projects TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.quality_records TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.technical_reviews TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.tenders TO authenticated;

GRANT EXECUTE ON FUNCTION private.is_company_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_company_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_module_permission(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_company_with_owner_impl(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_company_with_owner(text) TO authenticated;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.write_activity_log() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_company_with_owner(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_company_with_owner(text) TO authenticated;

DROP TRIGGER IF EXISTS contract_items_activity_log ON public.contract_items;
CREATE TRIGGER contract_items_activity_log AFTER INSERT OR UPDATE OR DELETE ON public.contract_items
FOR EACH ROW EXECUTE FUNCTION public.write_activity_log();

DROP TRIGGER IF EXISTS project_members_activity_log ON public.project_members;
CREATE TRIGGER project_members_activity_log AFTER INSERT OR UPDATE OR DELETE ON public.project_members
FOR EACH ROW EXECUTE FUNCTION public.write_activity_log();

DROP TRIGGER IF EXISTS company_memberships_activity_log ON public.company_memberships;
CREATE TRIGGER company_memberships_activity_log AFTER INSERT OR UPDATE OR DELETE ON public.company_memberships
FOR EACH ROW EXECUTE FUNCTION public.write_activity_log();
