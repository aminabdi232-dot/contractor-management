create table public.company_history(
 company_id uuid not null references public.companies(id) on delete restrict,
 owner_id uuid not null, source_table text not null, source_id text not null,
 project_id uuid, employee_id uuid, original jsonb not null,
 copied_at timestamptz not null default now(), primary key(company_id,source_table,source_id),
 foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null (project_id),
 foreign key(employee_id,company_id) references public.employees(id,company_id) on delete set null (employee_id)
);
alter table public.company_history enable row level security;
revoke all on public.company_history from public,anon,authenticated;
grant select on public.company_history to authenticated;
create policy history_owner on public.company_history for select to authenticated using (
 owner_id=(select auth.uid()) and exists(select from public.company_memberships m where m.user_id=(select auth.uid()) and m.company_id=company_history.company_id and m.role='owner' and m.is_active));
create table public.company_retirement_requests(
 company_id uuid primary key references public.companies(id) on delete restrict,
 requested_by uuid not null, requested_at timestamptz not null default now(),
 review_after timestamptz not null default (now()+interval '30 days'),
 file_buckets text[] not null default array['project-documents','tender-documents','contract-amendments']
);
alter table public.company_retirement_requests enable row level security;
revoke all on public.company_retirement_requests from public,anon,authenticated;
grant select,delete on public.company_retirement_requests to authenticated;
grant insert(company_id,requested_by) on public.company_retirement_requests to authenticated;
create policy retirement_owner on public.company_retirement_requests for all to authenticated using (
 exists(select from public.company_memberships m where m.user_id=(select auth.uid()) and m.company_id=company_retirement_requests.company_id and m.role='owner' and m.is_active))
 with check(requested_by=(select auth.uid()) and exists(select from public.company_memberships m where m.user_id=(select auth.uid()) and m.company_id=company_retirement_requests.company_id and m.role='owner' and m.is_active));
create table public.company_journal(
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete restrict,
 module text not null, title text not null check(length(btrim(title)) between 1 and 200), project_id uuid,
 reference_no text, amount numeric(22,2), status text, responsible text, details text,
 created_by uuid not null default auth.uid(), created_at timestamptz not null default now(),
 foreign key(project_id,company_id) references public.projects(id,company_id) on delete restrict
);
alter table public.company_journal enable row level security;
revoke all on public.company_journal from public,anon,authenticated;
grant select on public.company_journal to authenticated;
grant insert(company_id,module,title,project_id,reference_no,amount,status,responsible,details) on public.company_journal to authenticated;
create policy journal_owner on public.company_journal for all to authenticated using (
 exists(select from public.company_memberships m where m.user_id=(select auth.uid()) and m.company_id=company_journal.company_id and m.role='owner' and m.is_active))
 with check(created_by=(select auth.uid()) and exists(select from public.company_memberships m where m.user_id=(select auth.uid()) and m.company_id=company_journal.company_id and m.role='owner' and m.is_active));
