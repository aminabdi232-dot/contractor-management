create table if not exists public.technical_reviews (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 project_id uuid,
 contract_id uuid,
 document_id uuid,
 review_type text not null default 'drawing' check(review_type in ('drawing','shop_drawing','material_submittal','rfi','technical_query','method_statement','other')),
 title text not null,
 reference_no text,
 review_status text not null default 'submitted' check(review_status in ('draft','submitted','under_review','approved','approved_with_comments','rejected','resubmit')),
 submitted_at date,
 decision_date date,
 responsible text,
 comments text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(project_id,company_id) references public.projects(id,company_id) on delete set null (project_id),
 foreign key(contract_id,company_id) references public.contracts(id,company_id) on delete set null (contract_id),
 foreign key(document_id,company_id) references public.project_documents(id,company_id) on delete set null (document_id)
);
create index if not exists technical_reviews_project_idx on public.technical_reviews(company_id,project_id,created_at desc);
alter table public.technical_reviews enable row level security;
create policy technical_reviews_member_access on public.technical_reviews for all to authenticated
using(private.is_company_member(company_id)) with check(private.is_company_member(company_id));
grant select,insert,update,delete on public.technical_reviews to authenticated;
create trigger technical_reviews_set_updated_at before update on public.technical_reviews for each row execute function public.set_updated_at();
create trigger technical_reviews_activity_log after insert or update or delete on public.technical_reviews for each row execute function public.write_activity_log();
