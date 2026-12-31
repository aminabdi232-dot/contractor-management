-- Enforce the v1 governed transaction workflow at the record boundary.
-- Existing unclassified/imported records are left untouched.
create or replace function public.validate_tender_transaction_policy()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  p jsonb := new.workflow_data->'transaction_policy';
  oldp jsonb;
  thresholds jsonb;
  category text;
  method text;
  small numeric; medium numeric; major numeric;
  expected_type text; min_days integer;
  ids text[] := array[]::text[];
  receipt_before integer := -1; evaluation_before integer := -1; award_before integer := -1;
  required_count integer := 0;
  complete_count integer := 0;
  seen_gap boolean := false;
  id text; key text;
begin
  if tg_op = 'UPDATE' then
    oldp := old.workflow_data->'transaction_policy';
    if oldp->>'mode' in ('regulated','free') and (p->>'mode') is distinct from oldp->>'mode' then
      raise exception 'مسیر ثبت‌شده معامله قابل حذف یا تغییر نیست.' using errcode='23514';
    end if;
  end if;
  if p is null then return new; end if;
  if jsonb_typeof(p) <> 'object' or coalesce(p->>'version','') <> '1' or coalesce(p->>'mode','') not in ('regulated','free') then
    raise exception 'مسیر معامله معتبر نیست.' using errcode='23514';
  end if;
  if p->>'mode' = 'free' then
    if coalesce(new.tender_type,'') not in ('public_single_stage','public_two_stage','limited','price_inquiry','negotiated','other') then
      raise exception 'نوع معامله را انتخاب کنید.' using errcode='23514';
    end if;
    return new;
  end if;
  thresholds := p->'thresholds';
  if coalesce(p->>'confirmed','') <> 'true' or coalesce(btrim(thresholds->>'basis'),'') = ''
     or coalesce(thresholds->>'small','') !~ '^[0-9]+$'
     or coalesce(thresholds->>'medium','') !~ '^[0-9]+$'
     or coalesce(thresholds->>'major','') !~ '^[0-9]+$' then
    raise exception 'نصاب‌ها و مرجع مصوب باید تأیید شوند.' using errcode='23514';
  end if;
  small := (thresholds->>'small')::numeric; medium := (thresholds->>'medium')::numeric; major := (thresholds->>'major')::numeric;
  if not (small > 0 and medium > small and major > medium and major <= 9007199254740991)
     or new.estimated_amount is null or new.estimated_amount <= 0 or new.estimated_amount > 9007199254740991
     or new.estimated_amount <> trunc(new.estimated_amount) then
    raise exception 'مبلغ و نصاب‌های معامله معتبر نیستند.' using errcode='23514';
  end if;
  category := case when new.estimated_amount<=small then 'small' when new.estimated_amount<=medium then 'medium' when new.estimated_amount<=major then 'major' else 'large' end;
  method := coalesce(p->>'method','');
  if p->>'category' is distinct from category
     or not (case category when 'small' then method in ('invoice','contract') when 'medium' then method in ('quotes','few-quotes') else method in ('public','limited','waiver','exempt') end) then
    raise exception 'روش معامله با طبقه و نصاب مصوب سازگار نیست.' using errcode='23514';
  end if;
  expected_type := case method when 'public' then case when p->>'evaluation'='two' then 'public_two_stage' else 'public_single_stage' end when 'limited' then 'limited' when 'quotes' then 'price_inquiry' when 'few-quotes' then 'price_inquiry' when 'waiver' then 'negotiated' else 'other' end;
  if new.tender_type is distinct from expected_type then raise exception 'نوع مناقصه با روش مصوب سازگار نیست.' using errcode='23514'; end if;
  if coalesce(btrim(new.title),'')='' or coalesce(btrim(new.workflow_data->>'scope_summary'),'')='' then
    raise exception 'عنوان و شرح نیاز الزامی است.' using errcode='23514';
  end if;
  foreach key in array array['requesting_unit','request_reference','estimate_reference','budget_reference','request_approval'] loop
    if coalesce(btrim(p->>key),'')='' then raise exception 'اطلاعات و تأییدهای اولیه کامل نیست.' using errcode='23514'; end if;
  end loop;
  if method in ('limited','few-quotes','waiver','exempt') and coalesce(btrim(p->>'justification'),'')='' then raise exception 'مستند توجیه روش معامله الزامی است.' using errcode='23514'; end if;
  if method='exempt' and coalesce(p->>'exception_reason','') not in ('exclusive','government','regulated','repair','consulting','other') then raise exception 'مورد عدم الزام باید مشخص شود.' using errcode='23514'; end if;
  if method in ('public','limited') then
    min_days := case p->>'work_type' when 'construction-domestic' then 5 when 'goods-domestic' then 3 when 'construction-international' then 20 when 'goods-international' then 10 else 0 end;
    if min_days=0 or coalesce(p->>'evaluation','') not in ('one','two') or coalesce(p->>'notice_date','') !~ '^\d{4}-\d{2}-\d{2}$'
       or new.submission_deadline is null or new.submission_deadline-(p->>'notice_date')::date < min_days then
      raise exception 'روش ارزیابی، نوع کار و فاصله مهلت پیشنهاد طبق مسیر ثبت‌شده کامل نیست.' using errcode='23514';
    end if;
  end if;
  -- The ordered task IDs mirror tenderPolicy.ts and the participant workbench.
  if new.tender_role='participating' then
    ids:=array['notice_seen','tender_docs','site_visit','guarantee_terms','eligibility','qualification','legal_docs','go_no_go','drawings','takeoff','pricing','supplier_quotes','risks','method','schedule','resources','experience','hse_quality','final_price','tax_insurance','bid_bond','financial_forms','final_check','envelopes','receipt','result'];
  elsif method in ('invoice','contract') then
    ids:=array['policy_market','policy_invoice']; evaluation_before:=cardinality(ids);
    ids:=ids||array['policy_expense_approval']; award_before:=cardinality(ids);
  elsif method in ('quotes','few-quotes') then
    if method='few-quotes' then ids:=array['policy_less_quotes']; end if;
    receipt_before:=cardinality(ids); ids:=ids||array['policy_quotes_received','policy_comparison']; evaluation_before:=cardinality(ids);
    ids:=ids||array['policy_internal_review','policy_ceo']; award_before:=cardinality(ids);
  elsif method in ('public','limited') then
    ids:=array['policy_method_approval'];
    if method='limited' then ids:=ids||array['policy_invitees']; end if;
    ids:=ids||array['policy_docs','policy_publish']; receipt_before:=cardinality(ids);
    ids:=ids||array['policy_receipt','policy_guarantees']; evaluation_before:=cardinality(ids);
    if p->>'evaluation'='two' then ids:=ids||array['policy_technical']; end if;
    ids:=ids||array['policy_prices','policy_commission'];
    if category='large' then ids:=ids||array['policy_board']; end if;
    ids:=ids||array['policy_award']; award_before:=cardinality(ids);
  else
    ids:=array['policy_exception_report','policy_board_preapproval']; evaluation_before:=cardinality(ids);
    ids:=ids||array['policy_approved_method','policy_final_selection']; award_before:=cardinality(ids);
  end if;
  if new.tender_role='issuing' then
    if method in ('contract','public','limited','waiver','exempt') or p->>'contract_needed'='true' then
      ids:=ids||array['policy_performance','policy_contract_review','policy_contract_sign'];
    else ids:=ids||array['policy_delivery']; end if;
    ids:=ids||array['policy_archive'];
  end if;
  foreach id in array ids loop
    if coalesce(new.workflow_checklist->>id,'false')='true' then
      if seen_gap or coalesce(btrim(p->'evidence'->id->>'reference'),'')='' then
        raise exception 'ثبت مستند و تکمیل اقدامات قبلی برای عبور از مرحله الزامی است.' using errcode='23514';
      end if;
      complete_count:=complete_count+1;
    else seen_gap:=true; end if;
  end loop;
  if tg_op='UPDATE' and oldp->>'mode'='regulated'
     and exists(select 1 from jsonb_each(coalesce(old.workflow_checklist,'{}'::jsonb)) where value='true'::jsonb)
     and ((oldp-'evidence') is distinct from (p-'evidence') or old.estimated_amount is distinct from new.estimated_amount
     or old.submission_deadline is distinct from new.submission_deadline or old.tender_role is distinct from new.tender_role
     or old.workflow_data->>'scope_summary' is distinct from new.workflow_data->>'scope_summary') then
    raise exception 'پس از ثبت اقدامات، مبنای مسیر و اطلاعات اولیه قابل تغییر نیست.' using errcode='23514';
  end if;
  if new.status in ('draft','preparing','cancelled','terminated') then return new; end if;
  if new.tender_role='participating' then
    required_count:=case when new.status='submitted' then cardinality(ids)-1 else cardinality(ids) end;
  else
    required_count:=case new.status when 'receiving_offers' then receipt_before when 'evaluation' then evaluation_before when 'awarded' then award_before else cardinality(ids) end;
  end if;
  if required_count<0 or complete_count<required_count then
    raise exception 'پیش از تغییر وضعیت، مراحل الزامی قبلی را تکمیل کنید.' using errcode='23514';
  end if;
  return new;
end
$$;
revoke all on function public.validate_tender_transaction_policy() from public, anon, authenticated;
create trigger tender_transaction_policy_gate before insert or update on public.tenders
for each row execute function public.validate_tender_transaction_policy();
