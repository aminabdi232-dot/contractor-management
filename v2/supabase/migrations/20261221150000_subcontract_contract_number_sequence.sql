create table if not exists public.subcontract_contract_sequences (
  company_id uuid not null references public.companies(id) on delete cascade,
  parent_contract_id uuid not null references public.contracts(id) on delete cascade,
  last_value integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key(company_id,parent_contract_id)
);

alter table public.subcontract_contract_sequences enable row level security;
grant select,insert,update on public.subcontract_contract_sequences to authenticated;
drop policy if exists subcontract_sequence_select on public.subcontract_contract_sequences;
create policy subcontract_sequence_select on public.subcontract_contract_sequences for select to authenticated using (private.has_module_permission(company_id,'contracts','view'));
drop policy if exists subcontract_sequence_insert on public.subcontract_contract_sequences;
create policy subcontract_sequence_insert on public.subcontract_contract_sequences for insert to authenticated with check (private.has_module_permission(company_id,'contracts','create'));
drop policy if exists subcontract_sequence_update on public.subcontract_contract_sequences;
create policy subcontract_sequence_update on public.subcontract_contract_sequences for update to authenticated using (private.has_module_permission(company_id,'contracts','create')) with check (private.has_module_permission(company_id,'contracts','create'));

create or replace function public.next_subcontract_no(p_company_id uuid,p_parent_contract_id uuid)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_parent_no text;
  v_parts text[];
  v_prefix text;
  v_last_existing integer;
  v_next integer;
begin
  if auth.uid() is null or not private.has_module_permission(p_company_id,'contracts','create') then
    raise exception 'دسترسی ایجاد قرارداد پیمانکار جزء ندارید.';
  end if;

  select contract_no
    into v_parent_no
    from public.contracts
   where id=p_parent_contract_id
     and company_id=p_company_id
     and contract_role='upstream';

  if v_parent_no is null or length(trim(v_parent_no))=0 then
    raise exception 'قرارداد مادر باید شماره معتبر داشته باشد.';
  end if;

  v_parts := string_to_array(trim(v_parent_no),'-');
  if array_length(v_parts,1) < 3
     or v_parts[1] !~ '^[A-Za-z]{3}$'
     or v_parts[2] !~ '^[0-9]{3}$'
     or v_parts[3] !~ '^[0-9]+$' then
    raise exception 'ساختار شماره قرارداد مادر معتبر نیست؛ الگوی مورد انتظار مانند GHP-405-175 است.';
  end if;

  v_prefix := upper(v_parts[1])||'-'||v_parts[2]||'-'||v_parts[3];

  select coalesce(max((regexp_match(contract_no,'-([0-9]+)$'))[1]::integer),0)
    into v_last_existing
    from public.contracts
   where company_id=p_company_id
     and parent_contract_id=p_parent_contract_id
     and contract_role='downstream'
     and contract_no like v_prefix||'-%';

  insert into public.subcontract_contract_sequences(company_id,parent_contract_id,last_value)
  values(p_company_id,p_parent_contract_id,v_last_existing+1)
  on conflict(company_id,parent_contract_id) do update
    set last_value=greatest(public.subcontract_contract_sequences.last_value+1,excluded.last_value),
        updated_at=now()
  returning last_value into v_next;

  return v_prefix||'-'||lpad(v_next::text,3,'0');
end;
$$;

revoke all on function public.next_subcontract_no(uuid,uuid) from public,anon;
grant execute on function public.next_subcontract_no(uuid,uuid) to authenticated;
