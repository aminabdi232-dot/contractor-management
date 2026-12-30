-- Optional V2 register. Existing contracts, financial records and documents are unchanged.
begin;
create table public.company_indicators (
  company_id uuid not null references public.companies(id) on delete cascade,
  ledger text not null check(ledger in ('contracts','billing','adjustment')),
  entry_key text not null check(length(entry_key) between 1 and 256),
  project_id uuid references public.projects(id) on delete restrict,
  payload jsonb not null check(jsonb_typeof(payload)='object' and length(payload::text)<=100000),
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key(company_id,ledger,entry_key),
  check (payload ? 'id' and payload->>'id' is not null and payload->>'id'=entry_key),
  check (case when ledger='contracts' then nullif(btrim(payload->>'internalNo'),'') is not null
              else nullif(btrim(payload->>'block'),'') is not null and coalesce(payload->>'no','') ~ '^[1-9][0-9]{0,8}$'
                and coalesce(payload->>'kind','')=case when ledger='billing' then 'work' else 'adjustment' end end),
  parent_key text generated always as (case when ledger='contracts' then nullif(payload->>'parentId','') end) stored,
  foreign key (company_id,ledger,parent_key)
    references public.company_indicators(company_id,ledger,entry_key) deferrable initially deferred,
  check (parent_key is null or parent_key <> entry_key)
);
create unique index company_indicator_numbers on public.company_indicators
  (company_id,upper(regexp_replace(translate(payload->>'internalNo','۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩','01234567890123456789'),'[[:space:]]','','g')))
  where ledger='contracts';
create unique index company_indicator_periods on public.company_indicators
  (company_id,ledger,upper(regexp_replace(payload->>'block','[[:space:]]','','g')),(payload->>'no'))
  where ledger in ('billing','adjustment');

-- A project-restricted member never inherits access to an unassigned import.
create function private.indicator_allowed(c uuid,p uuid,m text,a text)
returns boolean language sql stable security definer set search_path='' as $$
 select private.has_module_permission(c,m,a) and
 case when p is null then private.is_company_admin(c) or exists (
    select 1 from public.companies x where x.id=c and x.project_access_mode='company')
 else exists (select 1 from public.projects x where x.id=p and x.company_id=c)
      and private.has_project_access(c,p) end;
$$;
revoke all on function private.indicator_allowed(uuid,uuid,text,text) from public,anon;
grant execute on function private.indicator_allowed(uuid,uuid,text,text) to authenticated;
alter table public.company_indicators enable row level security;
revoke all on public.company_indicators from public,anon,authenticated;
grant select,delete on public.company_indicators to authenticated;
grant insert (company_id,ledger,entry_key,project_id,payload) on public.company_indicators to authenticated;
grant update (project_id,payload) on public.company_indicators to authenticated;
create policy indicator_read on public.company_indicators for select to authenticated
 using (private.indicator_allowed(company_id,project_id,ledger,'view'));
create policy indicator_add on public.company_indicators for insert to authenticated
 with check (private.indicator_allowed(company_id,project_id,ledger,'create'));
create policy indicator_edit on public.company_indicators for update to authenticated
 using (private.indicator_allowed(company_id,project_id,ledger,'update'))
 with check (private.indicator_allowed(company_id,project_id,ledger,'update'));
create policy indicator_remove on public.company_indicators for delete to authenticated
 using (private.indicator_allowed(company_id,project_id,ledger,'delete'));

create function private.indicator_edited() returns trigger
 language plpgsql set search_path='' as $$
begin
 new.revision:=old.revision+1;
 new.updated_at:=now();
 return new;
end;
$$;
revoke all on function private.indicator_edited() from public,anon,authenticated;
create trigger indicator_edited before update on public.company_indicators
 for each row execute function private.indicator_edited();

-- Every import is one transaction. One stale revision rolls it all back.
create function public.save_indicator_changes(p_company_id uuid,p_changes jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare
 item jsonb; rev integer; cnt integer:=0; loc uuid; col text; ident text; affected integer;
begin
 if auth.uid() is null or jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes)>2000 then
    raise exception 'درخواست ذخیره دفتر معتبر نیست.';
 end if;
 for item in select value from jsonb_array_elements(p_changes) loop
   rev := (item->>'revision')::integer;
   loc := nullif(item->>'project_id','')::uuid;
   col := item->>'ledger';
   ident := item->>'entry_key';
   if item->>'op'='delete' and rev>0 then
     delete from public.company_indicators where company_id=p_company_id and ledger=col and entry_key=ident and revision=rev;
   elsif item->>'op'='insert' and rev=0 then
     insert into public.company_indicators(company_id,ledger,entry_key,project_id,payload)
       values(p_company_id,col,ident,loc,item->'payload');
   elsif item->>'op'='update' and rev>0 then
     update public.company_indicators set payload=item->'payload',project_id=loc
       where company_id=p_company_id and ledger=col and entry_key=ident and revision=rev;
   else raise exception 'نوع عملیات یا نسخه معتبر نیست.';
   end if;
   get diagnostics affected=row_count;
   if affected<>1 then raise exception 'رکورد تغییر کرده یا دسترسی کافی نیست. دفتر را دوباره بارگذاری کنید.'; end if;
   cnt:=cnt+1;
 end loop;
 return cnt;
end;
$$;
revoke all on function public.save_indicator_changes(uuid,jsonb) from public,anon;
grant execute on function public.save_indicator_changes(uuid,jsonb) to authenticated;
commit;
