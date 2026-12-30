drop policy if exists memberships_read_company on public.company_memberships;
create policy memberships_read_company on public.company_memberships
for select to authenticated
using (user_id=(select auth.uid()) or private.is_company_admin(company_id));
