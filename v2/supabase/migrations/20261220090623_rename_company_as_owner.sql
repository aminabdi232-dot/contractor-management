create or replace function public.rename_company_as_owner(p_company_id uuid, p_new_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_name text := btrim(p_new_name);
begin
  if v_user_id is null then
    raise exception 'احراز هویت انجام نشده است';
  end if;
  if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 160 then
    raise exception 'نام شرکت باید بین ۲ تا ۱۶۰ نویسه باشد';
  end if;
  if not exists (
    select 1 from public.company_memberships m
    where m.company_id = p_company_id
      and m.user_id = v_user_id
      and m.role = 'owner'
      and m.is_active = true
  ) then
    raise exception 'فقط مالک شرکت مجاز به ویرایش نام شرکت است';
  end if;
  update public.companies
  set name = v_name, updated_at = now()
  where id = p_company_id;
  if not found then
    raise exception 'شرکت موردنظر پیدا نشد';
  end if;
end;
$$;
revoke all on function public.rename_company_as_owner(uuid, text) from public;
grant execute on function public.rename_company_as_owner(uuid, text) to authenticated;
