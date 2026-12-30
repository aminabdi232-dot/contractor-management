drop policy if exists company_role_permissions_update_admin on public.company_role_permissions;
create policy company_role_permissions_update_admin on public.company_role_permissions for update to authenticated
using(private.is_company_admin(company_id) and role not in ('owner','company_admin'))
with check(private.is_company_admin(company_id) and role not in ('owner','company_admin'));
drop policy if exists company_role_permissions_delete_admin on public.company_role_permissions;
create policy company_role_permissions_delete_admin on public.company_role_permissions for delete to authenticated
using(private.is_company_admin(company_id) and role not in ('owner','company_admin'));
