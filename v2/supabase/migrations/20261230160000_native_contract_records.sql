-- Structural support only. No account IDs, source documents or business rows.
alter table public.contracts
  add column internal_no text,
  alter column contract_amount drop not null;

-- The employer's reference can repeat. The internal reference is company-wide.
create unique index contracts_internal_number_uq on public.contracts
  (company_id,upper(btrim(internal_no))) where nullif(btrim(internal_no),'') is not null;

-- Unknown deductions must leave the generated net amount unknown. Existing
-- defaults and item-driven gross amounts continue to work for manual entries.
alter table public.progress_bills
  add column import_data jsonb,
  add column claimed_amount numeric(22,2),
  add column paid_amount numeric(22,2),
  add column payment_date date,
  add column materials_amount numeric(22,2),
  alter column deductions drop not null;

alter table public.adjustments
  add column import_data jsonb,
  add column reported_amount numeric(22,2),
  add column claimed_amount numeric(22,2),
  add column submission_date date,
  add column approval_date date,
  add column progress_bill_end_id uuid,
  add constraint adjustments_end_bill_company_fk
    foreign key (progress_bill_end_id,company_id) references public.progress_bills(id,company_id);

create index adjustments_range_end_idx on public.adjustments(progress_bill_end_id,company_id)
  where progress_bill_end_id is not null;
create index adjustments_range_start_idx on public.adjustments(progress_bill_id,company_id)
  where progress_bill_end_id is not null;

-- Keep the existing start-bill and contract policy. Both endpoints must be
-- within the caller's project access, including for previously scoped users.
create policy adjustment_end_project_guard on public.adjustments
  as restrictive for all to authenticated
  using (progress_bill_end_id is null or private.has_bill_project_access(company_id,progress_bill_end_id))
  with check (progress_bill_end_id is null or private.has_bill_project_access(company_id,progress_bill_end_id));

-- Only new ranges are subject to this rule. Single-bill adjustments and
-- previously entered free-form calculations retain their existing semantics.
create function private.check_adjustment_range()
returns trigger language plpgsql security invoker set search_path=''
as $$
declare endpoint_count integer;
begin
  if new.progress_bill_end_id is null then
    return new;
  end if;
  if new.contract_id is null or new.progress_bill_id is null
     or new.progress_bill_id = new.progress_bill_end_id then
    raise exception 'برای بازهٔ تعدیل، قرارداد و دو صورت‌وضعیت مجزا لازم است.' using errcode='23514';
  end if;
  perform 1 from public.progress_bills b
    where b.company_id=new.company_id and b.contract_id=new.contract_id
      and b.id in (new.progress_bill_id,new.progress_bill_end_id)
    order by b.id for share;
  get diagnostics endpoint_count=row_count;
  if endpoint_count<>2 then
    raise exception 'هر دو صورت‌وضعیت بازه باید متعلق به همین قرارداد باشند.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function private.check_adjustment_range() from public,anon,authenticated;
create trigger adjustments_check_range
  before insert or update of company_id,contract_id,progress_bill_id,progress_bill_end_id
  on public.adjustments for each row execute function private.check_adjustment_range();

-- A user with billing access alone must not silently break a range. This
-- trigger only checks existence and never exposes adjustment data to callers.
create function private.protect_adjustment_endpoint()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if new.contract_id is distinct from old.contract_id and exists (
    select 1 from public.adjustments a where a.company_id=old.company_id
      and a.progress_bill_end_id is not null
      and old.id in (a.progress_bill_id,a.progress_bill_end_id)
      and a.contract_id is distinct from new.contract_id
  ) then
    raise exception 'این صورت‌وضعیت در بازهٔ تعدیل استفاده شده است.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function private.protect_adjustment_endpoint() from public,anon,authenticated;
create trigger progress_bills_protect_range
  before update of contract_id on public.progress_bills
  for each row execute function private.protect_adjustment_endpoint();

-- A reported amount is independent of index-based calculations. Clearing
-- it switches the row back to the existing index formula.
create or replace function private.calculate_adjustment_amount()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
  if new.reported_amount is not null then
    new.adjusted_amount:=new.reported_amount;
  elsif new.base_index is null or new.current_index is null then
    new.adjusted_amount:=0;
  elsif new.base_index<=0 then
    raise exception 'Base index must be greater than zero';
  else
    new.adjusted_amount:=round(new.base_amount*new.coefficient*((new.current_index/new.base_index)-1),2);
  end if;
  return new;
end;
$$;
revoke all on function private.calculate_adjustment_amount() from public,anon,authenticated;
drop trigger if exists adjustments_calculate_amount on public.adjustments;
create trigger adjustments_calculate_amount
  before insert or update of base_amount,coefficient,base_index,current_index,reported_amount,adjusted_amount
  on public.adjustments for each row execute function private.calculate_adjustment_amount();

-- Imported upstream references can differ completely from contract_no.
-- Read both number columns and any unused numbers reserved by the parent.
create or replace function public.next_subcontract_no(
  p_company_id uuid, p_parent_contract_id uuid, p_year text
)
returns text language plpgsql security invoker set search_path=''
as $$
declare
  v_internal text;
  v_official text;
  v_parts text[];
  v_reserved jsonb;
  v_prefix text;
  v_pattern text;
  v_imported boolean;
  v_last numeric;
  v_next integer;
begin
  if auth.uid() is null or not private.has_module_permission(p_company_id,'contracts','create') then
    raise exception 'دسترسی ایجاد قرارداد پیمانکار جزء ندارید.';
  end if;
  if p_year is null or p_year !~ '^[0-9]{3}$' then
    raise exception 'سال شماره قرارداد معتبر نیست.';
  end if;

  select upper(btrim(internal_no)),upper(btrim(contract_no)),contract_data->'reservedNumbers'
    into v_internal,v_official,v_reserved
    from public.contracts
    where id=p_parent_contract_id and company_id=p_company_id and contract_role='upstream';
  v_imported:=coalesce(v_internal ~ '^GHK-[0-9]{3}-[0-9]+$',false);
  v_parts:=string_to_array(case when v_imported then v_internal else v_official end,'-');
  if coalesce(array_length(v_parts,1),0)<3 or v_parts[1] !~ '^[A-Z]{3}$'
     or v_parts[3] !~ '^[0-9]+$' then
    raise exception 'شماره قرارداد مادر باید شامل کد سه‌حرفی شرکت و شناسه عددی قرارداد باشد.';
  end if;

  -- One parent sequence spans years for imported rows. Legacy parents retain
  -- their previous prefix/year matching. lpad must never shorten a long ID.
  v_parts[3]:=lpad(v_parts[3],greatest(3,length(v_parts[3])),'0');
  if v_imported then
    v_prefix:='GHP-'||p_year||'-'||v_parts[3];
    v_pattern:='^GHP-[0-9]{3}-'||v_parts[3]||'-';
  else
    v_prefix:=v_parts[1]||'-'||p_year||'-'||v_parts[3];
    v_pattern:='^'||v_prefix||'-';
  end if;

  with numbers(ref) as (
    select n.ref from public.contracts c
      cross join lateral (values (c.internal_no),(c.contract_no)) n(ref)
      where c.company_id=p_company_id and c.parent_contract_id=p_parent_contract_id
        and c.contract_role='downstream'
    union all
    select jsonb_array_elements_text(case when jsonb_typeof(v_reserved)='array'
                                         then v_reserved else '[]'::jsonb end)
  )
  select coalesce(max(substring(btrim(ref) from '-([0-9]+)$')::numeric),0)
    into v_last from numbers where upper(btrim(ref)) ~ v_pattern;
  if v_last>=2147483647 then
    raise exception 'ظرفیت شماره‌گذاری این قرارداد تکمیل شده است.';
  end if;
  insert into public.subcontract_contract_sequences(company_id,parent_contract_id,last_value)
    values(p_company_id,p_parent_contract_id,v_last::integer+1)
    on conflict(company_id,parent_contract_id) do update
      set last_value=greatest(public.subcontract_contract_sequences.last_value+1,excluded.last_value),
          updated_at=now()
    returning last_value into v_next;
  return v_prefix||'-'||lpad(v_next::text,greatest(3,length(v_next::text)),'0');
end;
$$;
revoke all on function public.next_subcontract_no(uuid,uuid,text) from public,anon;
grant execute on function public.next_subcontract_no(uuid,uuid,text) to authenticated;
