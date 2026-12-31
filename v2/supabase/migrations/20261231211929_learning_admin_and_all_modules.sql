-- Central learning is deliberately independent of ordinary company data and of user deletion.
alter table private.suggestion_memory drop constraint suggestion_memory_module_key_check;
alter table private.suggestion_memory add constraint suggestion_memory_module_key_check check(module_key in ('projects','entities','tenders','contracts','amendments','employees','references','documents','technical','quantities','planning','billing','bill_items','adjustment','correspondence','claims','subcontractors','quality','handover','finance','team','project_access','reports','settings'));
alter table private.suggestion_memory add column context_label text, add column choice_label text, add column options jsonb;
alter table private.suggestion_memory_history add column context_label text, add column choice_label text;
create table private.learning_admins (
 user_id uuid primary key references auth.users(id) on delete cascade,
 granted_at timestamptz not null default now()
);
create table private.suggestion_corrections (
 module_key text not null, context_key text not null, choice_key text not null,
 replacement_key text, replacement_label text, reason text not null,
 updated_at timestamptz not null default now(),
 primary key(module_key,context_key,choice_key)
);
create table private.suggestion_correction_history (
 id bigint generated always as identity primary key,
 module_key text not null, context_key text not null, choice_key text not null,
 action text not null, replacement_key text, replacement_label text, reason text not null,
 actor_id uuid not null, recorded_at timestamptz not null default now()
);
alter table private.learning_admins enable row level security;
alter table private.suggestion_corrections enable row level security;
alter table private.suggestion_correction_history enable row level security;
revoke all on private.learning_admins,private.suggestion_corrections,private.suggestion_correction_history from public,anon,authenticated;
create function private.is_learning_admin() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from private.learning_admins where user_id=auth.uid())
$$;
create function private.learning_module_allowed(c uuid,m text,a text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and
 case when m in ('team','project_access') then private.is_company_admin(c)
 when m in ('projects','entities','tenders','contracts','amendments','employees','references','documents','technical','quantities','planning','billing','bill_items','adjustment','correspondence','claims','subcontractors','quality','handover','finance','reports','settings')
 then private.has_module_permission(c,case m when 'amendments' then 'contracts' when 'references' then 'documents' when 'bill_items' then 'billing' else m end,a)
 else false end
$$;
create or replace function private.record_suggestion_choices(c uuid,m text,items jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare item jsonb; changed integer; ispref boolean; ch text; opts jsonb; ctx_label text; ch_label text;
begin
 if not private.learning_module_allowed(c,m,'view') then raise exception 'Permission denied' using errcode='42501'; end if;
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)>1000 then raise exception 'Invalid feedback batch'; end if;
 for item in select value from jsonb_array_elements(items) loop
  ch:=item->>'choice'; ispref:=coalesce(item->>'event' like 'pref:%',false) and (ch is null or ch like 'pref:%');
  if not ispref and not (private.learning_module_allowed(c,m,'create') or private.learning_module_allowed(c,m,'update')) then raise exception 'Permission denied' using errcode='42501'; end if;
  if ch is not null and not (
   (ispref and ch ~ '^pref:[a-zA-Z0-9:_-]{1,90}$') or
   (not ispref and ch ~ '^option:[a-zA-Z0-9:_-]{1,90}$') or
   (not ispref and m='quantities' and ch ~ '^1404:[0-9]{2,3}:[0-9]{5,6}$') or
   (not ispref and m='contracts' and ch ~ '^[a-f0-9]{64}$')
  ) then raise exception 'Invalid choice'; end if;
  ctx_label:=left(nullif(btrim(item->>'contextLabel'),''),500);
  ch_label:=left(nullif(btrim(item->>'choiceLabel'),''),400);
  opts:=item->'options';
  if opts is not null and (jsonb_typeof(opts) is distinct from 'array' or jsonb_array_length(opts)>100 or octet_length(opts::text)>50000) then raise exception 'Invalid options'; end if;
  if opts is not null and exists(select 1 from jsonb_array_elements(opts) o where coalesce(o->>'key','') !~ '^[a-zA-Z0-9:_-]{1,100}$' or length(coalesce(o->>'label',''))>400) then raise exception 'Invalid option metadata'; end if;
  insert into private.suggestion_memory(company_id,module_key,event_key,context_key,choice_key,context_label,choice_label,options)
   values(c,m,item->>'event',item->>'context',ch,ctx_label,ch_label,opts)
  on conflict(company_id,module_key,event_key) do update set context_key=excluded.context_key,choice_key=excluded.choice_key,updated_at=clock_timestamp(),
    context_label=coalesce(excluded.context_label,suggestion_memory.context_label),choice_label=coalesce(excluded.choice_label,suggestion_memory.choice_label),options=coalesce(excluded.options,suggestion_memory.options)
  where (suggestion_memory.context_key,suggestion_memory.choice_key,suggestion_memory.context_label,suggestion_memory.choice_label,suggestion_memory.options)
   is distinct from (excluded.context_key,excluded.choice_key,coalesce(excluded.context_label,suggestion_memory.context_label),coalesce(excluded.choice_label,suggestion_memory.choice_label),coalesce(excluded.options,suggestion_memory.options));
  get diagnostics changed=row_count;
  if changed>0 then insert into private.suggestion_memory_history(company_id,module_key,event_key,context_key,choice_key,actor_id,context_label,choice_label)
    values(c,m,item->>'event',item->>'context',ch,auth.uid(),ctx_label,ch_label); end if;
 end loop;
end $$;
create or replace function private.rank_suggestion_choices(c uuid,m text,keys text[])
returns table(context_key text,choice_key text,votes bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.learning_module_allowed(c,m,'view') then raise exception 'Permission denied' using errcode='42501'; end if;
 if coalesce(cardinality(keys),0)>1000 then raise exception 'Invalid context batch'; end if;
 return query select x.context_key,x.effective,count(*) from (
   select s.context_key,case when r.choice_key is null then s.choice_key else r.replacement_key end as effective
   from private.suggestion_memory s left join private.suggestion_corrections r on r.module_key=s.module_key and r.context_key=s.context_key and r.choice_key=s.choice_key
   where s.module_key=m and s.context_key=any(keys) and s.choice_key is not null
 ) x where x.effective is not null and not exists(select 1 from private.suggestion_corrections r where r.module_key=m and r.context_key=x.context_key and r.choice_key=x.effective)
 group by x.context_key,x.effective;
end $$;
create function private.list_learning_memory(m text,q text,p int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.is_learning_admin() then raise exception 'Permission denied' using errcode='42501'; end if;
 with grouped as (
 select s.module_key,s.context_key,s.choice_key,max(s.context_label) context_label,max(s.choice_label) choice_label,
 count(*) filter(where s.current) votes,count(distinct s.company_id) filter(where s.current) companies,max(s.updated_at) updated_at
 from (
  select module_key,context_key,choice_key,context_label,choice_label,company_id,updated_at,true as current from private.suggestion_memory
  union all
  select module_key,context_key,choice_key,context_label,choice_label,company_id,recorded_at,false as current from private.suggestion_memory_history
 ) s where s.choice_key is not null and (coalesce(m,'')='' or s.module_key=m)
 group by s.module_key,s.context_key,s.choice_key
 ), matched as (
 select g.*,r.replacement_key,r.replacement_label,r.reason,r.updated_at corrected_at
 from grouped g left join private.suggestion_corrections r using(module_key,context_key,choice_key)
 where coalesce(q,'')='' or concat_ws(' ',g.context_label,g.choice_label,g.choice_key,g.context_key,g.module_key) ilike '%'||left(q,150)||'%'
 ), page as (
 select * from matched order by updated_at desc,module_key,context_key,choice_key limit 25 offset greatest(0,least(coalesce(p,0),10000))*25
 )
 select jsonb_build_object('total',(select count(*) from matched),'rows',coalesce((select jsonb_agg(to_jsonb(page) order by updated_at desc,module_key,context_key,choice_key) from page),'[]'::jsonb)) into result;
 return result;
end $$;
create function private.learning_memory_detail(m text,k text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.is_learning_admin() then raise exception 'Permission denied' using errcode='42501'; end if;
 select jsonb_build_object(
 'options',coalesce((select jsonb_agg(to_jsonb(o) order by o.label) from (
   select key,max(label) label from (
    select s.choice_key key,coalesce(s.choice_label,s.choice_key) label from private.suggestion_memory s where s.module_key=m and s.context_key=k and s.choice_key is not null
    union all select v->>'key',v->>'label' from private.suggestion_memory s cross join lateral jsonb_array_elements(coalesce(s.options,'[]'::jsonb)) v where s.module_key=m and s.context_key=k
   ) a group by key
 ) o),'[]'::jsonb),
 'observations',coalesce((select jsonb_agg(to_jsonb(h) order by recorded_at desc) from (select s.recorded_at,s.event_key,s.choice_key,s.choice_label,s.context_label,s.actor_id,coalesce(c.name,s.company_id::text) company from private.suggestion_memory_history s left join public.companies c on c.id=s.company_id where s.module_key=m and s.context_key=k order by s.recorded_at desc,s.id desc limit 100) h),'[]'::jsonb),
 'corrections',coalesce((select jsonb_agg(to_jsonb(h) order by recorded_at desc) from (select action,choice_key,replacement_key,replacement_label,reason,actor_id,recorded_at from private.suggestion_correction_history where module_key=m and context_key=k order by recorded_at desc,id desc limit 100) h),'[]'::jsonb)
 ) into result;
 return result;
end $$;
create function private.correct_learning_memory(m text,k text,old_choice text,action text,replacement text,label text,note text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not private.is_learning_admin() then raise exception 'Permission denied' using errcode='42501'; end if;
 if action not in ('disable','replace','restore') or coalesce(length(btrim(note)),0) not between 1 and 1000 then raise exception 'Invalid correction'; end if;
 if not exists(select 1 from private.suggestion_memory s where s.module_key=m and s.context_key=k and s.choice_key=old_choice) and not exists(select 1 from private.suggestion_memory_history s where s.module_key=m and s.context_key=k and s.choice_key=old_choice) then raise exception 'Original choice not found'; end if;
 if action='replace' then
  if replacement is null or replacement=old_choice or replacement !~ '^[a-zA-Z0-9:_-]{1,100}$' then raise exception 'Invalid replacement'; end if;
  if exists(select 1 from private.suggestion_corrections r where r.module_key=m and r.context_key=k and (r.choice_key=replacement or r.replacement_key=old_choice)) then raise exception 'Restore the related correction first'; end if;
  if not (m='quantities' and old_choice ~ '^1404:' and replacement ~ '^1404:[0-9]{2,3}:[0-9]{5,6}$') and not exists(
   select 1 from private.suggestion_memory s where s.module_key=m and s.context_key=k and (s.choice_key=replacement or exists(select 1 from jsonb_array_elements(coalesce(s.options,'[]'::jsonb)) o where o->>'key'=replacement))
  ) then raise exception 'Replacement not in context options'; end if;
 else replacement:=null;label:=null; end if;
 if action='restore' then delete from private.suggestion_corrections r where r.module_key=m and r.context_key=k and r.choice_key=old_choice;
 else insert into private.suggestion_corrections(module_key,context_key,choice_key,replacement_key,replacement_label,reason) values(m,k,old_choice,replacement,left(label,400),btrim(note))
 on conflict(module_key,context_key,choice_key) do update set replacement_key=excluded.replacement_key,replacement_label=excluded.replacement_label,reason=excluded.reason,updated_at=clock_timestamp(); end if;
 insert into private.suggestion_correction_history(module_key,context_key,choice_key,action,replacement_key,replacement_label,reason,actor_id) values(m,k,old_choice,action,replacement,left(label,400),btrim(note),auth.uid());
end $$;
create function public.is_learning_admin() returns boolean language sql stable security invoker set search_path='' as $$select private.is_learning_admin()$$;
create function public.list_learning_memory(m text,q text,p int) returns jsonb language sql stable security invoker set search_path='' as $$select private.list_learning_memory(m,q,p)$$;
create function public.learning_memory_detail(m text,k text) returns jsonb language sql stable security invoker set search_path='' as $$select private.learning_memory_detail(m,k)$$;
create function public.correct_learning_memory(m text,k text,old_choice text,action text,replacement text,label text,note text) returns void language sql security invoker set search_path='' as $$select private.correct_learning_memory(m,k,old_choice,action,replacement,label,note)$$;
revoke all on function private.is_learning_admin(),private.learning_module_allowed(uuid,text,text),private.list_learning_memory(text,text,int),private.learning_memory_detail(text,text),private.correct_learning_memory(text,text,text,text,text,text,text),public.is_learning_admin(),public.list_learning_memory(text,text,int),public.learning_memory_detail(text,text),public.correct_learning_memory(text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function private.is_learning_admin(),private.list_learning_memory(text,text,int),private.learning_memory_detail(text,text),private.correct_learning_memory(text,text,text,text,text,text,text),public.is_learning_admin(),public.list_learning_memory(text,text,int),public.learning_memory_detail(text,text),public.correct_learning_memory(text,text,text,text,text,text,text) to authenticated;
