CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES ('project-documents','project-documents',false,52428800,ARRAY['application/pdf','image/png','image/jpeg','image/webp','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain']) ON CONFLICT(id) DO NOTHING;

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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  base_amount numeric(22,2) DEFAULT 0 NOT NULL,
  coefficient numeric(12,6) DEFAULT 1 NOT NULL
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  project_access_mode text DEFAULT 'company'::text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.company_invitations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  email text NOT NULL,
  role text NOT NULL,
  status text DEFAULT 'pending'::text NOT NULL,
  invited_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  expires_at timestamp with time zone DEFAULT (now() + '7 days'::interval) NOT NULL,
  accepted_at timestamp with time zone
);

CREATE TABLE IF NOT EXISTS public.company_memberships (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text DEFAULT 'viewer'::text NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  joined_at timestamp with time zone DEFAULT now() NOT NULL,
  email text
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
ALTER TABLE public.adjustments ADD CONSTRAINT adjustments_base_amount_check CHECK ((base_amount >= (0)::numeric));
ALTER TABLE public.adjustments ADD CONSTRAINT adjustments_coefficient_check CHECK ((coefficient >= (0)::numeric));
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
ALTER TABLE public.companies ADD CONSTRAINT companies_project_access_mode_check CHECK ((project_access_mode = ANY (ARRAY['company'::text, 'assigned'::text])));
ALTER TABLE public.company_invitations ADD CONSTRAINT company_invitations_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.company_invitations ADD CONSTRAINT company_invitations_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.company_invitations ADD CONSTRAINT company_invitations_pkey PRIMARY KEY (id);
ALTER TABLE public.company_invitations ADD CONSTRAINT company_invitations_role_check CHECK ((role = ANY (ARRAY['company_admin'::text, 'project_manager'::text, 'technical_manager'::text, 'finance_manager'::text, 'contract_manager'::text, 'staff'::text, 'viewer'::text])));
ALTER TABLE public.company_invitations ADD CONSTRAINT company_invitations_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'revoked'::text, 'expired'::text, 'failed'::text])));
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
CREATE INDEX company_invitations_company_status_idx ON public.company_invitations USING btree (company_id, status, created_at DESC);
CREATE UNIQUE INDEX company_invitations_one_pending_email ON public.company_invitations USING btree (company_id, lower(email)) WHERE (status = 'pending'::text);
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

CREATE OR REPLACE FUNCTION private.accept_company_invitations()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid:=(select auth.uid()); v_email text; v_count integer:=0;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select lower(u.email) into v_email from auth.users u where u.id=v_uid;
 if v_email is null or v_email='' then raise exception 'An email address is required to accept company invitations'; end if;
 update public.company_invitations set status='expired'
 where lower(email)=v_email and status='pending' and expires_at<=now();
 with pending as (
  select i.id,i.company_id,i.role from public.company_invitations i
  where lower(i.email)=v_email and i.status='pending' and i.expires_at>now() for update
 ), memberships as (
  insert into public.company_memberships(company_id,user_id,role,is_active,email)
  select p.company_id,v_uid,p.role,true,v_email from pending p
  on conflict(company_id,user_id) do update set is_active=true,role=excluded.role,email=excluded.email
  returning company_id
 )
 update public.company_invitations i set status='accepted',accepted_at=now()
 where i.id in(select id from pending);
 get diagnostics v_count=row_count;
 return v_count;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.attach_project_document_file(target_document uuid, target_path text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare doc record; expected_folder text;
begin
 if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
 select d.id,d.company_id,d.project_id,d.uploaded_by,d.storage_path into doc
 from public.project_documents d where d.id=target_document;
 if not found then raise exception 'Document not found'; end if;
 if doc.storage_path is null and doc.uploaded_by=(select auth.uid()) then
   if not private.has_module_permission(doc.company_id,'documents','create') then raise exception 'Create permission required'; end if;
 else
   if not private.has_module_permission(doc.company_id,'documents','update') then raise exception 'Update permission required'; end if;
 end if;
 expected_folder:=doc.company_id::text||'/'||coalesce(doc.project_id::text,'general')||'/'||doc.id::text||'/';
 if left(target_path,length(expected_folder))<>expected_folder then raise exception 'Invalid document storage path'; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='project-documents' and o.name=target_path) then
   raise exception 'Uploaded object not found';
 end if;
 update public.project_documents set storage_path=target_path where id=target_document;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.calculate_adjustment_amount()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.base_index is null or new.current_index is null then
   new.adjusted_amount:=0;
 elsif new.base_index<=0 then
   raise exception 'Base index must be greater than zero';
 else
   new.adjusted_amount:=round(new.base_amount*new.coefficient*((new.current_index/new.base_index)-1),2);
 end if;
 return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.can_access_project_document_path(object_name text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare parts text[] := storage.foldername(object_name); company_uuid uuid; project_uuid uuid;
begin
 if array_length(parts,1)<3 then return false; end if;
 begin company_uuid:=parts[1]::uuid; exception when others then return false; end;
 if parts[2]='general' then return private.is_company_member(company_uuid); end if;
 begin project_uuid:=parts[2]::uuid; exception when others then return false; end;
 if not exists(select 1 from public.projects p where p.id=project_uuid and p.company_id=company_uuid) then return false; end if;
 return private.has_project_access(company_uuid,project_uuid);
end;
$function$
;

CREATE OR REPLACE FUNCTION private.create_company_with_owner_impl(company_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare new_company uuid; role_name text; module_name text;
declare can_v boolean; can_c boolean; can_u boolean; can_d boolean; owner_email text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(coalesce(company_name,'')))=0 then raise exception 'Company name is required'; end if;
 select u.email into owner_email from auth.users u where u.id=auth.uid();
 insert into public.companies(name,created_by) values(trim(company_name),auth.uid()) returning id into new_company;
 insert into public.company_memberships(company_id,user_id,role,email) values(new_company,auth.uid(),'owner',owner_email);
 foreach role_name in array array['owner','company_admin','project_manager','technical_manager','finance_manager','contract_manager','staff','viewer'] loop
  foreach module_name in array array['projects','entities','tenders','contracts','employees','documents','technical','quantities','planning','billing','adjustment','correspondence','claims','subcontractors','quality','handover','finance','reports','settings','team','project_access'] loop
   can_v := role_name in ('owner','company_admin')
     or (role_name='project_manager' and module_name not in ('settings','team','project_access'))
     or (role_name='technical_manager' and module_name in ('projects','entities','documents','technical','quantities','planning','quality','handover','claims','correspondence','reports'))
     or (role_name='finance_manager' and module_name in ('projects','entities','contracts','tenders','billing','adjustment','finance','claims','correspondence','reports'))
     or (role_name='contract_manager' and module_name in ('projects','entities','tenders','contracts','subcontractors','claims','correspondence','documents','reports'))
     or (role_name='staff' and module_name in ('projects','entities','documents','technical','planning','quality','correspondence','handover'))
     or role_name='viewer';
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

CREATE OR REPLACE FUNCTION private.has_bill_project_access(target_company uuid, target_bill uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select private.has_project_access(target_company,
   (select b.project_id from public.progress_bills b where b.id=target_bill and b.company_id=target_company));
$function$
;

CREATE OR REPLACE FUNCTION private.has_contract_project_access(target_company uuid, target_contract uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select private.has_project_access(target_company,
   (select c.project_id from public.contracts c where c.id=target_contract and c.company_id=target_company));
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

CREATE OR REPLACE FUNCTION private.has_project_access(target_company uuid, target_project uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select case
  when (select auth.uid()) is null then false
  when target_project is null then private.is_company_member(target_company)
  when private.is_company_admin(target_company) then true
  when exists(select 1 from public.companies c where c.id=target_company and c.project_access_mode='company')
    then private.is_company_member(target_company)
  else exists(select 1 from public.project_members pm
    where pm.company_id=target_company and pm.project_id=target_project
      and pm.user_id=(select auth.uid()) and pm.is_active)
 end;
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

CREATE OR REPLACE FUNCTION private.is_company_owner(target_company uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from public.company_memberships m
  where m.company_id=target_company and m.user_id=(select auth.uid())
  and m.is_active and m.role='owner');
$function$
;

CREATE OR REPLACE FUNCTION private.sync_progress_bill_gross_amount()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare old_bill uuid; new_bill uuid;
begin
 if tg_op in ('UPDATE','DELETE') then old_bill:=old.progress_bill_id; end if;
 if tg_op in ('INSERT','UPDATE') then new_bill:=new.progress_bill_id; end if;
 if old_bill is not null then
  update public.progress_bills b set gross_amount=coalesce((select sum(i.amount) from public.progress_bill_items i where i.progress_bill_id=old_bill),0)
  where b.id=old_bill;
 end if;
 if new_bill is not null and new_bill is distinct from old_bill then
  update public.progress_bills b set gross_amount=coalesce((select sum(i.amount) from public.progress_bill_items i where i.progress_bill_id=new_bill),0)
  where b.id=new_bill;
 elsif new_bill is not null and old_bill is null then
  update public.progress_bills b set gross_amount=coalesce((select sum(i.amount) from public.progress_bill_items i where i.progress_bill_id=new_bill),0)
  where b.id=new_bill;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.accept_company_invitations()
 RETURNS integer
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$ select private.accept_company_invitations(); $function$
;

CREATE OR REPLACE FUNCTION public.attach_project_document_file(document_id uuid, storage_path text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$ select private.attach_project_document_file(document_id,storage_path); $function$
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
ALTER TABLE public.company_invitations ENABLE ROW LEVEL SECURITY;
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
CREATE POLICY project_scope_guard ON public.adjustments AS restrictive FOR ALL TO authenticated USING ((private.has_contract_project_access(company_id, contract_id) AND private.has_bill_project_access(company_id, progress_bill_id))) WITH CHECK ((private.has_contract_project_access(company_id, contract_id) AND private.has_bill_project_access(company_id, progress_bill_id)));
CREATE POLICY claims_delete_permission ON public.claims AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'claims'::text, 'delete'::text));
CREATE POLICY claims_insert_permission ON public.claims AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'claims'::text, 'create'::text));
CREATE POLICY claims_select_permission ON public.claims AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'claims'::text, 'view'::text));
CREATE POLICY claims_update_permission ON public.claims AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'claims'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'claims'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.claims AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
CREATE POLICY companies_read_access ON public.companies AS permissive FOR SELECT TO authenticated USING (((created_by = ( SELECT auth.uid() AS uid)) OR private.is_company_member(id)));
CREATE POLICY companies_update_admin ON public.companies AS permissive FOR UPDATE TO authenticated USING (private.is_company_admin(id)) WITH CHECK (private.is_company_admin(id));
CREATE POLICY company_invitations_admin_read ON public.company_invitations AS permissive FOR SELECT TO authenticated USING (private.is_company_admin(company_id));
CREATE POLICY company_invitations_admin_update ON public.company_invitations AS permissive FOR UPDATE TO authenticated USING (private.is_company_admin(company_id)) WITH CHECK (private.is_company_admin(company_id));
CREATE POLICY company_memberships_protect_owner_delete ON public.company_memberships AS restrictive FOR DELETE TO authenticated USING (((role <> 'owner'::text) AND ((role <> 'company_admin'::text) OR private.is_company_owner(company_id))));
CREATE POLICY company_memberships_protect_owner_update ON public.company_memberships AS restrictive FOR UPDATE TO authenticated USING (((role <> 'owner'::text) AND ((role <> 'company_admin'::text) OR private.is_company_owner(company_id)))) WITH CHECK (((role <> 'owner'::text) AND ((role <> 'company_admin'::text) OR private.is_company_owner(company_id))));
CREATE POLICY memberships_admin_delete ON public.company_memberships AS permissive FOR DELETE TO authenticated USING (private.is_company_admin(company_id));
CREATE POLICY memberships_admin_manage ON public.company_memberships AS permissive FOR UPDATE TO authenticated USING (private.is_company_admin(company_id)) WITH CHECK (private.is_company_admin(company_id));
CREATE POLICY memberships_read_company ON public.company_memberships AS permissive FOR SELECT TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_company_admin(company_id)));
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
CREATE POLICY project_scope_guard ON public.contract_items AS restrictive FOR ALL TO authenticated USING (private.has_contract_project_access(company_id, contract_id)) WITH CHECK (private.has_contract_project_access(company_id, contract_id));
CREATE POLICY contracts_delete_permission ON public.contracts AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'contracts'::text, 'delete'::text));
CREATE POLICY contracts_insert_permission ON public.contracts AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'contracts'::text, 'create'::text));
CREATE POLICY contracts_select_permission ON public.contracts AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'contracts'::text, 'view'::text));
CREATE POLICY contracts_update_permission ON public.contracts AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'contracts'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'contracts'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.contracts AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
CREATE POLICY correspondence_delete_permission ON public.correspondence AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'correspondence'::text, 'delete'::text));
CREATE POLICY correspondence_insert_permission ON public.correspondence AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'correspondence'::text, 'create'::text));
CREATE POLICY correspondence_select_permission ON public.correspondence AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'correspondence'::text, 'view'::text));
CREATE POLICY correspondence_update_permission ON public.correspondence AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'correspondence'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'correspondence'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.correspondence AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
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
CREATE POLICY project_scope_guard ON public.handover_events AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
CREATE POLICY progress_bill_items_delete_permission ON public.progress_bill_items AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'delete'::text));
CREATE POLICY progress_bill_items_insert_permission ON public.progress_bill_items AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'billing'::text, 'create'::text));
CREATE POLICY progress_bill_items_select_permission ON public.progress_bill_items AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'view'::text));
CREATE POLICY progress_bill_items_update_permission ON public.progress_bill_items AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'billing'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.progress_bill_items AS restrictive FOR ALL TO authenticated USING (private.has_bill_project_access(company_id, progress_bill_id)) WITH CHECK (private.has_bill_project_access(company_id, progress_bill_id));
CREATE POLICY progress_bills_delete_permission ON public.progress_bills AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'delete'::text));
CREATE POLICY progress_bills_insert_permission ON public.progress_bills AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'billing'::text, 'create'::text));
CREATE POLICY progress_bills_select_permission ON public.progress_bills AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'view'::text));
CREATE POLICY progress_bills_update_permission ON public.progress_bills AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'billing'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'billing'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.progress_bills AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
CREATE POLICY project_cost_entries_delete_permission ON public.project_cost_entries AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'finance'::text, 'delete'::text));
CREATE POLICY project_cost_entries_insert_permission ON public.project_cost_entries AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'finance'::text, 'create'::text));
CREATE POLICY project_cost_entries_select_permission ON public.project_cost_entries AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'finance'::text, 'view'::text));
CREATE POLICY project_cost_entries_update_permission ON public.project_cost_entries AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'finance'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'finance'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.project_cost_entries AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
CREATE POLICY project_documents_delete_permission ON public.project_documents AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'documents'::text, 'delete'::text));
CREATE POLICY project_documents_insert_permission ON public.project_documents AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'documents'::text, 'create'::text));
CREATE POLICY project_documents_select_permission ON public.project_documents AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'documents'::text, 'view'::text));
CREATE POLICY project_documents_update_permission ON public.project_documents AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'documents'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'documents'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.project_documents AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
CREATE POLICY project_members_delete_admin ON public.project_members AS permissive FOR DELETE TO authenticated USING (private.is_company_admin(company_id));
CREATE POLICY project_members_insert_admin ON public.project_members AS permissive FOR INSERT TO authenticated WITH CHECK (private.is_company_admin(company_id));
CREATE POLICY project_members_read_member ON public.project_members AS permissive FOR SELECT TO authenticated USING (private.is_company_member(company_id));
CREATE POLICY project_members_scope_guard ON public.project_members AS restrictive FOR ALL TO authenticated USING ((private.is_company_admin(company_id) OR (user_id = ( SELECT auth.uid() AS uid)))) WITH CHECK (private.is_company_admin(company_id));
CREATE POLICY project_members_update_admin ON public.project_members AS permissive FOR UPDATE TO authenticated USING (private.is_company_admin(company_id)) WITH CHECK (private.is_company_admin(company_id));
CREATE POLICY project_scope_guard ON public.project_tasks AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
CREATE POLICY project_tasks_delete_permission ON public.project_tasks AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'planning'::text, 'delete'::text));
CREATE POLICY project_tasks_insert_permission ON public.project_tasks AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'planning'::text, 'create'::text));
CREATE POLICY project_tasks_select_permission ON public.project_tasks AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'planning'::text, 'view'::text));
CREATE POLICY project_tasks_update_permission ON public.project_tasks AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'planning'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'planning'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.projects AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, id)) WITH CHECK (private.has_project_access(company_id, id));
CREATE POLICY projects_delete_permission ON public.projects AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'projects'::text, 'delete'::text));
CREATE POLICY projects_insert_permission ON public.projects AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'projects'::text, 'create'::text));
CREATE POLICY projects_select_permission ON public.projects AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'projects'::text, 'view'::text));
CREATE POLICY projects_update_permission ON public.projects AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'projects'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'projects'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.quality_records AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
CREATE POLICY quality_records_delete_permission ON public.quality_records AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'quality'::text, 'delete'::text));
CREATE POLICY quality_records_insert_permission ON public.quality_records AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'quality'::text, 'create'::text));
CREATE POLICY quality_records_select_permission ON public.quality_records AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'quality'::text, 'view'::text));
CREATE POLICY quality_records_update_permission ON public.quality_records AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'quality'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'quality'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.technical_reviews AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
CREATE POLICY technical_reviews_delete_permission ON public.technical_reviews AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'technical'::text, 'delete'::text));
CREATE POLICY technical_reviews_insert_permission ON public.technical_reviews AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'technical'::text, 'create'::text));
CREATE POLICY technical_reviews_select_permission ON public.technical_reviews AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'technical'::text, 'view'::text));
CREATE POLICY technical_reviews_update_permission ON public.technical_reviews AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'technical'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'technical'::text, 'update'::text));
CREATE POLICY project_scope_guard ON public.tenders AS restrictive FOR ALL TO authenticated USING (private.has_project_access(company_id, project_id)) WITH CHECK (private.has_project_access(company_id, project_id));
CREATE POLICY tenders_delete_permission ON public.tenders AS permissive FOR DELETE TO authenticated USING (private.has_module_permission(company_id, 'tenders'::text, 'delete'::text));
CREATE POLICY tenders_insert_permission ON public.tenders AS permissive FOR INSERT TO authenticated WITH CHECK (private.has_module_permission(company_id, 'tenders'::text, 'create'::text));
CREATE POLICY tenders_select_permission ON public.tenders AS permissive FOR SELECT TO authenticated USING (private.has_module_permission(company_id, 'tenders'::text, 'view'::text));
CREATE POLICY tenders_update_permission ON public.tenders AS permissive FOR UPDATE TO authenticated USING (private.has_module_permission(company_id, 'tenders'::text, 'update'::text)) WITH CHECK (private.has_module_permission(company_id, 'tenders'::text, 'update'::text));

CREATE TRIGGER adjustments_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.adjustments FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER adjustments_calculate_amount BEFORE INSERT OR UPDATE OF base_amount, coefficient, base_index, current_index ON public.adjustments FOR EACH ROW EXECUTE FUNCTION private.calculate_adjustment_amount();
CREATE TRIGGER adjustments_set_updated_at BEFORE UPDATE ON public.adjustments FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER claims_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.claims FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER claims_set_updated_at BEFORE UPDATE ON public.claims FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER companies_set_updated_at BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER company_memberships_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.company_memberships FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER company_role_permissions_set_updated_at BEFORE UPDATE ON public.company_role_permissions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER contract_items_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.contract_items FOR EACH ROW EXECUTE FUNCTION write_activity_log();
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
CREATE TRIGGER progress_bill_items_sync_gross AFTER INSERT OR DELETE OR UPDATE ON public.progress_bill_items FOR EACH ROW EXECUTE FUNCTION private.sync_progress_bill_gross_amount();
CREATE TRIGGER progress_bills_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.progress_bills FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER progress_bills_set_updated_at BEFORE UPDATE ON public.progress_bills FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER project_cost_entries_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.project_cost_entries FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER project_cost_entries_set_updated_at BEFORE UPDATE ON public.project_cost_entries FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER project_documents_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.project_documents FOR EACH ROW EXECUTE FUNCTION write_activity_log();
CREATE TRIGGER project_documents_set_updated_at BEFORE UPDATE ON public.project_documents FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER project_members_activity_log AFTER INSERT OR DELETE OR UPDATE ON public.project_members FOR EACH ROW EXECUTE FUNCTION write_activity_log();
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
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.company_invitations TO authenticated;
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

CREATE POLICY project_documents_storage_delete ON storage.objects AS permissive FOR DELETE TO authenticated USING (((bucket_id = 'project-documents'::text) AND private.can_access_project_document_path(name) AND private.has_module_permission(((storage.foldername(name))[1])::uuid, 'documents'::text, 'delete'::text)));
CREATE POLICY project_documents_storage_insert ON storage.objects AS permissive FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'project-documents'::text) AND private.can_access_project_document_path(name) AND private.has_module_permission(((storage.foldername(name))[1])::uuid, 'documents'::text, 'create'::text)));
CREATE POLICY project_documents_storage_select ON storage.objects AS permissive FOR SELECT TO authenticated USING (((bucket_id = 'project-documents'::text) AND private.can_access_project_document_path(name) AND private.has_module_permission(((storage.foldername(name))[1])::uuid, 'documents'::text, 'view'::text)));

GRANT EXECUTE ON FUNCTION private.is_company_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_company_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_company_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_module_permission(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_project_access(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_contract_project_access(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_bill_project_access(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_access_project_document_path(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.accept_company_invitations() TO authenticated;
GRANT EXECUTE ON FUNCTION private.attach_project_document_file(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_company_invitations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.attach_project_document_file(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_company_with_owner(text) TO authenticated;

-- Tender and contract direction categories (2026-12-20)
ALTER TABLE public.tenders ADD COLUMN IF NOT EXISTS tender_role text NOT NULL DEFAULT 'participating';
ALTER TABLE public.tenders DROP CONSTRAINT IF EXISTS tenders_tender_role_check;
ALTER TABLE public.tenders ADD CONSTRAINT tenders_tender_role_check CHECK (tender_role IN ('participating','issuing'));
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS contract_role text NOT NULL DEFAULT 'upstream';
ALTER TABLE public.contracts DROP CONSTRAINT IF EXISTS contracts_contract_role_check;
ALTER TABLE public.contracts ADD CONSTRAINT contracts_contract_role_check CHECK (contract_role IN ('upstream','downstream'));
UPDATE public.contracts SET contract_role='downstream' WHERE contract_kind IN ('subcontract','secondary_subcontract');
CREATE INDEX IF NOT EXISTS tenders_company_role_created_idx ON public.tenders(company_id,tender_role,created_at DESC);
CREATE INDEX IF NOT EXISTS contracts_company_role_created_idx ON public.contracts(company_id,contract_role,created_at DESC);
