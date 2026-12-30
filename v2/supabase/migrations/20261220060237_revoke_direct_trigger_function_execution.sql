revoke all on function public.set_updated_at() from public,anon,authenticated;
revoke all on function public.write_activity_log() from public,anon,authenticated;
revoke all on function public.create_company_with_owner(text) from public,anon;
grant execute on function public.create_company_with_owner(text) to authenticated;
