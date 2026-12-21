create table if not exists public.contract_amendment_versions (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete cascade,
 amendment_id uuid not null references public.contract_amendments(id) on delete cascade,
 version_no integer not null,
 snapshot jsonb not null,
 changed_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(),
 unique(amendment_id,version_no)
);
alter table public.contract_amendment_versions enable row level security;
drop policy if exists contract_amendment_versions_select on public.contract_amendment_versions;
create policy contract_amendment_versions_select on public.contract_amendment_versions
 for select to authenticated using (private.has_module_permission(company_id,'contracts','view'));
grant select on public.contract_amendment_versions to authenticated;

create or replace function private.capture_contract_amendment_version()
returns trigger language plpgsql security definer
set search_path = ''
as $$
declare v_version integer;
begin
 if old.status='signed' and not exists (
  select 1 from public.company_memberships m
  where m.company_id=old.company_id and m.user_id=auth.uid()
   and m.is_active=true and m.role in ('owner','company_admin')
 ) then
  raise exception 'الحاقیه امضاشده فقط توسط مدیر شرکت قابل تغییر است.';
 end if;
 select coalesce(max(version_no),0)+1 into v_version
 from public.contract_amendment_versions where amendment_id=old.id;
 insert into public.contract_amendment_versions(company_id,amendment_id,version_no,snapshot,changed_by)
 values(old.company_id,old.id,v_version,to_jsonb(old),auth.uid());
 return new;
end;
$$;
revoke all on function private.capture_contract_amendment_version() from public, anon, authenticated;
drop trigger if exists contract_amendment_version_before_update on public.contract_amendments;
create trigger contract_amendment_version_before_update before update on public.contract_amendments
 for each row execute function private.capture_contract_amendment_version();

create unique index if not exists contract_amendments_company_number_uidx
 on public.contract_amendments(company_id,amendment_no)
 where amendment_no is not null and length(trim(amendment_no))>0;

create table if not exists public.contract_amendment_sequences (
 company_id uuid not null references public.companies(id) on delete cascade,
 contract_id uuid not null references public.contracts(id) on delete cascade,
 last_value integer not null default 0 check(last_value>=0),
 primary key(company_id,contract_id)
);
alter table public.contract_amendment_sequences enable row level security;
drop policy if exists contract_amendment_sequences_select on public.contract_amendment_sequences;
create policy contract_amendment_sequences_select on public.contract_amendment_sequences for select to authenticated
 using(private.has_module_permission(company_id,'contracts','create'));
drop policy if exists contract_amendment_sequences_insert on public.contract_amendment_sequences;
create policy contract_amendment_sequences_insert on public.contract_amendment_sequences for insert to authenticated
 with check(private.has_module_permission(company_id,'contracts','create'));
drop policy if exists contract_amendment_sequences_update on public.contract_amendment_sequences;
create policy contract_amendment_sequences_update on public.contract_amendment_sequences for update to authenticated
 using(private.has_module_permission(company_id,'contracts','create'))
 with check(private.has_module_permission(company_id,'contracts','create'));
grant select,insert,update on public.contract_amendment_sequences to authenticated;

create or replace function public.next_contract_amendment_no(p_company_id uuid,p_contract_id uuid)
returns text language plpgsql security invoker
set search_path = ''
as $$
declare v_contract_no text; v_last integer; v_next integer;
begin
 if auth.uid() is null or not private.has_module_permission(p_company_id,'contracts','create') then
  raise exception 'دسترسی ایجاد الحاقیه ندارید.';
 end if;
 select contract_no into v_contract_no from public.contracts where id=p_contract_id and company_id=p_company_id;
 if v_contract_no is null or length(trim(v_contract_no))=0 then
  raise exception 'قرارداد مرتبط باید شماره قرارداد داشته باشد.';
 end if;
 select coalesce(max(((regexp_match(amendment_no,'-([0-9]+)$'))[1])::integer),0)
 into v_last from public.contract_amendments where company_id=p_company_id and contract_id=p_contract_id;
 insert into public.contract_amendment_sequences(company_id,contract_id,last_value) values(p_company_id,p_contract_id,v_last+1)
 on conflict(company_id,contract_id) do update set last_value=public.contract_amendment_sequences.last_value+1
 returning last_value into v_next;
 return regexp_replace(v_contract_no,'^[A-Za-z]{3}-','ELP-')||'-'||lpad(v_next::text,3,'0');
end;
$$;
revoke all on function public.next_contract_amendment_no(uuid,uuid) from public, anon;
grant execute on function public.next_contract_amendment_no(uuid,uuid) to authenticated;
