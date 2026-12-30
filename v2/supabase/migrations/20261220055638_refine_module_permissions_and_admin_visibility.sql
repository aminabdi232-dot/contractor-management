create or replace function private.has_module_permission(target_company uuid,target_module text,target_action text)
returns boolean language sql stable security definer set search_path=''
as $$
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
$$;
revoke all on function private.has_module_permission(uuid,text,text) from public,anon;
grant execute on function private.has_module_permission(uuid,text,text) to authenticated;

drop policy if exists company_role_permissions_read_role on public.company_role_permissions;
create policy company_role_permissions_read_role on public.company_role_permissions for select to authenticated
using (
 private.is_company_admin(company_id)
 or (
  private.is_company_member(company_id)
  and exists(select 1 from public.company_memberships m
   where m.company_id=company_role_permissions.company_id and m.user_id=(select auth.uid())
   and m.is_active and m.role=company_role_permissions.role)
 )
);
drop trigger if exists company_role_permissions_set_updated_at on public.company_role_permissions;
create trigger company_role_permissions_set_updated_at before update on public.company_role_permissions
for each row execute function public.set_updated_at();
