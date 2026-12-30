-- These checks and grants run only on a fresh instance, in the same
-- transaction. Never bulk-grant privileges across an existing public schema.
do $$
declare
  tab text;
  fn regprocedure;
begin
  foreach tab in array array[@TABLES@] loop
    if not exists (
      select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname=tab and c.relrowsecurity
    ) then
      raise exception 'Missing table or RLS for %',tab;
    end if;
    execute format('revoke all on table public.%I from public, anon',tab);
    execute format('revoke truncate,references,trigger on table public.%I from authenticated',tab);
  end loop;
  for fn in
    select p.oid::regprocedure
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname||'.'||p.proname in (@FUNCTIONS@)
  loop
    execute format('revoke execute on function %s from public,anon',fn);
  end loop;
  if (select count(*) from storage.buckets where not public
      and id in ('project-documents','tender-documents','contract-amendments'))<>3 then
    raise exception 'Expected three private buckets';
  end if;
end;
$$;

-- These two tables had RLS policies but relied on hosted default grants.
grant select,insert,update on public.contract_builder_options to authenticated;
grant select,insert,update,delete on public.contract_amendments to authenticated;

-- The client manages project mode, team roles and invitation revocation.
-- Creation/ownership, renaming and invitation details use the server APIs.
revoke insert,update,delete on public.companies from authenticated;
grant update(project_access_mode) on public.companies to authenticated;
revoke insert,update on public.company_memberships from authenticated;
grant update(role,is_active) on public.company_memberships to authenticated;
revoke insert,update,delete on public.company_invitations from authenticated;
grant update(status) on public.company_invitations to authenticated;
create policy invitation_revocation_guard on public.company_invitations
  as restrictive for update to authenticated
  using (status='pending') with check (status='revoked');

-- Only triggers may append event history. Audit summaries contain full records.
alter function public.write_activity_log() security definer;
alter function public.write_activity_log() set search_path='';
revoke execute on function public.write_activity_log() from public,anon,authenticated;
revoke insert,update,delete on public.activity_log from authenticated;
create policy audit_summary_guard on public.activity_log as restrictive
  for select to authenticated using (private.is_company_admin(company_id));

-- Keep an amendment, its numbering and its previous versions in the
-- same company and project scope as the related contract.
alter table public.contract_amendments
  add constraint amendment_company_contract_fk foreign key (contract_id,company_id)
    references public.contracts(id,company_id) on delete set null (contract_id),
  add constraint amendment_company_employer_fk foreign key (employer_entity_id,company_id)
    references public.entities(id,company_id) on delete set null (employer_entity_id);
create policy amendment_project_guard on public.contract_amendments as restrictive
  for all to authenticated
  using (private.has_contract_project_access(company_id,contract_id))
  with check (private.has_contract_project_access(company_id,contract_id));
create policy amendment_history_guard on public.contract_amendment_versions as restrictive
  for select to authenticated using (exists (
    select 1 from public.contract_amendments a
    where a.id=amendment_id and a.company_id=contract_amendment_versions.company_id
  ));
create policy amendment_number_guard on public.contract_amendment_sequences as restrictive
  for all to authenticated using (exists (
    select 1 from public.contracts c
    where c.id=contract_id and c.company_id=contract_amendment_sequences.company_id
  ));
create policy subcontract_number_guard on public.subcontract_contract_sequences as restrictive
  for all to authenticated using (exists (
    select 1 from public.contracts c
    where c.id=subcontract_contract_sequences.parent_contract_id
      and c.company_id=subcontract_contract_sequences.company_id
  ));
create policy amendment_file_guard on storage.objects as restrictive
  for all to authenticated using (
    bucket_id <> 'contract-amendments' or exists (
      select 1 from public.contract_amendments a
      where a.id::text=(storage.foldername(storage.objects.name))[2]
        and a.company_id::text=(storage.foldername(storage.objects.name))[1]
    )
  );
