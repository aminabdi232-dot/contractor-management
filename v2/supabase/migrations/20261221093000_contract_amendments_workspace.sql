-- Historical prerequisite omitted by the hosted migration ledger.
-- Reuse an existing installation without overwriting its storage policies.
do $install$
begin
 if to_regclass('public.contract_amendments') is not null then
   if not exists(
     select 1 from pg_class where oid='public.contract_amendments'::regclass
       and relkind='r' and relrowsecurity
   ) or not exists (
     select 1 from storage.buckets where id='contract-amendments' and not public
   ) then
     raise exception 'Unexpected existing amendment schema or bucket. Compare manually';
   end if;
   return;
 end if;
create table if not exists public.contract_amendments (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 contract_id uuid null references public.contracts(id) on delete set null,
 amendment_no text, contract_no_snapshot text, contract_title_snapshot text,
 title text not null, kind text not null default 'combined', amendment_date date,
 amount_mode text not null default 'delta' check(amount_mode in ('delta','total')),
 amount_delta numeric(20,0) not null default 0, new_total numeric(20,0), base_amount numeric(20,0) not null default 0,
 duration_mode text not null default 'months' check(duration_mode in ('months','end_date')),
 duration_months numeric(10,2), new_end_date date, changes text not null default '', description text not null default '',
 status text not null default 'draft', signers jsonb not null default '[]'::jsonb,
 signed_file_path text, signed_file_name text, generated_text text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists contract_amendments_company_idx on public.contract_amendments(company_id,created_at desc);
create index if not exists contract_amendments_contract_idx on public.contract_amendments(contract_id,created_at);
alter table public.contract_amendments enable row level security;
drop policy if exists contract_amendments_select on public.contract_amendments;
create policy contract_amendments_select on public.contract_amendments for select to authenticated using(private.has_module_permission(company_id,'contracts','view'));
drop policy if exists contract_amendments_insert on public.contract_amendments;
create policy contract_amendments_insert on public.contract_amendments for insert to authenticated with check(private.has_module_permission(company_id,'contracts','create'));
drop policy if exists contract_amendments_update on public.contract_amendments;
create policy contract_amendments_update on public.contract_amendments for update to authenticated using(private.has_module_permission(company_id,'contracts','update')) with check(private.has_module_permission(company_id,'contracts','update'));
drop policy if exists contract_amendments_delete on public.contract_amendments;
create policy contract_amendments_delete on public.contract_amendments for delete to authenticated using(private.has_module_permission(company_id,'contracts','delete'));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('contract-amendments','contract-amendments',false,52428800,array['application/pdf','image/jpeg','image/png']) on conflict(id) do nothing;
drop policy if exists contract_amendments_storage_select on storage.objects;
create policy contract_amendments_storage_select on storage.objects for select to authenticated using(bucket_id='contract-amendments' and private.has_module_permission(((storage.foldername(name))[1])::uuid,'contracts','view'));
drop policy if exists contract_amendments_storage_insert on storage.objects;
create policy contract_amendments_storage_insert on storage.objects for insert to authenticated with check(bucket_id='contract-amendments' and private.has_module_permission(((storage.foldername(name))[1])::uuid,'contracts','create'));
drop policy if exists contract_amendments_storage_update on storage.objects;
create policy contract_amendments_storage_update on storage.objects for update to authenticated using(bucket_id='contract-amendments' and private.has_module_permission(((storage.foldername(name))[1])::uuid,'contracts','update')) with check(bucket_id='contract-amendments' and private.has_module_permission(((storage.foldername(name))[1])::uuid,'contracts','update'));

end;
$install$;
