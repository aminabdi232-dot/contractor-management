-- Publish the reversible request/cancel UI before enforcing this on a live
-- installation. No function or company records are dropped.
do $$
begin
  if to_regclass('public.company_retirement_requests') is null then
    raise exception 'Install the company retirement request workflow first';
  end if;
  revoke execute on function public.delete_company_as_owner(uuid)
    from public, anon, authenticated;
  if has_function_privilege('authenticated','public.delete_company_as_owner(uuid)','execute')
     or has_function_privilege('anon','public.delete_company_as_owner(uuid)','execute') then
    raise exception 'Inherited direct deletion access must be reviewed';
  end if;
end;
$$;
