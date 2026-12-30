drop policy if exists companies_read_creator on public.companies;
drop policy if exists companies_read_member on public.companies;
create policy companies_read_access on public.companies for select to authenticated
using (created_by=(select auth.uid()) or private.is_company_member(id));
