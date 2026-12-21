revoke all on function public.rename_company_as_owner(uuid,text) from public, anon;
grant execute on function public.rename_company_as_owner(uuid,text) to authenticated;
