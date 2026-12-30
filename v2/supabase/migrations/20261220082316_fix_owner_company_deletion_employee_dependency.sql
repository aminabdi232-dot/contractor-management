create or replace function public.delete_company_as_owner(p_company_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'احراز هویت معتبر نیست.';
  end if;

  if not exists (
    select 1
    from public.company_memberships cm
    where cm.company_id = p_company_id
      and cm.user_id = auth.uid()
      and cm.role = 'owner'
      and cm.is_active = true
  ) then
    raise exception 'فقط مالک فعال شرکت اجازه حذف شرکت را دارد.';
  end if;

  -- Employees reference entities with ON DELETE RESTRICT.
  -- Remove these dependent rows before cascading the company deletion.
  delete from public.employees
  where company_id = p_company_id;

  delete from public.companies
  where id = p_company_id;

  if not found then
    raise exception 'شرکت موردنظر پیدا نشد.';
  end if;
end;
$$;

revoke all on function public.delete_company_as_owner(uuid) from public;
revoke all on function public.delete_company_as_owner(uuid) from anon;
grant execute on function public.delete_company_as_owner(uuid) to authenticated;
