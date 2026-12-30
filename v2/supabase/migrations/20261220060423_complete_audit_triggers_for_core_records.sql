drop trigger if exists contract_items_activity_log on public.contract_items;
create trigger contract_items_activity_log after insert or update or delete on public.contract_items
for each row execute function public.write_activity_log();
drop trigger if exists project_members_activity_log on public.project_members;
create trigger project_members_activity_log after insert or update or delete on public.project_members
for each row execute function public.write_activity_log();
drop trigger if exists company_memberships_activity_log on public.company_memberships;
create trigger company_memberships_activity_log after insert or update or delete on public.company_memberships
for each row execute function public.write_activity_log();
