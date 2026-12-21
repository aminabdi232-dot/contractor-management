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
 insert into public.contract_amendment_sequences(company_id,contract_id,last_value)
 values(p_company_id,p_contract_id,v_last+1)
 on conflict(company_id,contract_id) do update
 set last_value=greatest(public.contract_amendment_sequences.last_value+1,excluded.last_value)
 returning last_value into v_next;
 return regexp_replace(v_contract_no,'^[A-Za-z]{3}-','ELP-')||'-'||lpad(v_next::text,3,'0');
end;
$$;
revoke all on function public.next_contract_amendment_no(uuid,uuid) from public, anon;
grant execute on function public.next_contract_amendment_no(uuid,uuid) to authenticated;
