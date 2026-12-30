create table if not exists public.company_tender_settings (
  company_id uuid primary key references public.companies(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint company_tender_settings_object check (jsonb_typeof(settings) = 'object')
);
alter table public.company_tender_settings enable row level security;
drop policy if exists company_tender_settings_select_member on public.company_tender_settings;
create policy company_tender_settings_select_member on public.company_tender_settings for select to authenticated using (private.is_company_member(company_id));
drop policy if exists company_tender_settings_insert_admin on public.company_tender_settings;
create policy company_tender_settings_insert_admin on public.company_tender_settings for insert to authenticated with check (private.is_company_admin(company_id));
drop policy if exists company_tender_settings_update_admin on public.company_tender_settings;
create policy company_tender_settings_update_admin on public.company_tender_settings for update to authenticated using (private.is_company_admin(company_id)) with check (private.is_company_admin(company_id));
grant select, insert, update on public.company_tender_settings to authenticated;
