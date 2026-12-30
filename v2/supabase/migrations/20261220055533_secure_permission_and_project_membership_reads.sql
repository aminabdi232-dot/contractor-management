drop policy if exists company_role_permissions_admin_manage on public.company_role_permissions;
drop policy if exists company_role_permissions_read_role on public.company_role_permissions;
drop policy if exists company_role_permissions_insert_admin on public.company_role_permissions;
drop policy if exists company_role_permissions_update_admin on public.company_role_permissions;
drop policy if exists company_role_permissions_delete_admin on public.company_role_permissions;
create policy company_role_permissions_read_role on public.company_role_permissions for select to authenticated
using (private.is_company_member(company_id) and exists(
 select 1 from public.company_memberships m
 where m.company_id=company_role_permissions.company_id and m.user_id=(select auth.uid())
 and m.is_active and m.role=company_role_permissions.role
));
create policy company_role_permissions_insert_admin on public.company_role_permissions for insert to authenticated
with check(private.is_company_admin(company_id));
create policy company_role_permissions_update_admin on public.company_role_permissions for update to authenticated
using(private.is_company_admin(company_id)) with check(private.is_company_admin(company_id));
create policy company_role_permissions_delete_admin on public.company_role_permissions for delete to authenticated
using(private.is_company_admin(company_id));

drop policy if exists project_members_member_access on public.project_members;
drop policy if exists project_members_read_member on public.project_members;
drop policy if exists project_members_insert_admin on public.project_members;
drop policy if exists project_members_update_admin on public.project_members;
drop policy if exists project_members_delete_admin on public.project_members;
create policy project_members_read_member on public.project_members for select to authenticated
using(private.is_company_member(company_id));
create policy project_members_insert_admin on public.project_members for insert to authenticated
with check(private.is_company_admin(company_id));
create policy project_members_update_admin on public.project_members for update to authenticated
using(private.is_company_admin(company_id)) with check(private.is_company_admin(company_id));
create policy project_members_delete_admin on public.project_members for delete to authenticated
using(private.is_company_admin(company_id));
