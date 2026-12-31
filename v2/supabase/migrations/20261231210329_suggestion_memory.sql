-- Durable system-wide recommendation feedback. Not linked to auth.users or
-- company foreign keys: deleting a user must not erase learned observations.
create table private.suggestion_memory (
 company_id uuid not null,
 module_key text not null check(module_key in ('quantities','contracts')),
 event_key text not null check(length(event_key) between 1 and 180),
 context_key text not null check(context_key ~ '^[a-f0-9]{64}$'),
 choice_key text check(choice_key ~ '^[a-zA-Z0-9:_-]{1,100}$'),
 updated_at timestamptz not null default now(),
 primary key(company_id,module_key,event_key)
);
create index suggestion_memory_context_idx on private.suggestion_memory(module_key,context_key,choice_key) where choice_key is not null;
create table private.suggestion_memory_history (
 id bigint generated always as identity primary key,
 company_id uuid not null, module_key text not null, event_key text not null,
 context_key text not null, choice_key text, actor_id uuid,
 recorded_at timestamptz not null default now()
);
alter table private.suggestion_memory enable row level security;
alter table private.suggestion_memory_history enable row level security;
revoke all on private.suggestion_memory,private.suggestion_memory_history from public,anon,authenticated;

create function private.record_suggestion_choices(c uuid,m text,items jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare item jsonb; changed integer;
begin
 if auth.uid() is null or m not in ('quantities','contracts') or not private.has_module_permission(c,m,'view')
 or not (private.has_module_permission(c,m,'create') or private.has_module_permission(c,m,'update')) then
  raise exception 'Permission denied' using errcode='42501';
 end if;
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)>1000 then raise exception 'Invalid feedback batch'; end if;
 for item in select value from jsonb_array_elements(items) loop
  if m='quantities' and item->>'choice' is not null and item->>'choice' !~ '^1404:[0-9]{2,3}:[0-9]{5,6}$' then raise exception 'Invalid catalog choice'; end if;
  if m='contracts' and item->>'choice' is not null and item->>'choice' !~ '^[a-f0-9]{64}$' then raise exception 'Invalid clause choice'; end if;
  insert into private.suggestion_memory(company_id,module_key,event_key,context_key,choice_key)
  values(c,m,item->>'event',item->>'context',item->>'choice')
  on conflict(company_id,module_key,event_key) do update set context_key=excluded.context_key,choice_key=excluded.choice_key,updated_at=clock_timestamp()
  where (suggestion_memory.context_key,suggestion_memory.choice_key) is distinct from (excluded.context_key,excluded.choice_key);
  get diagnostics changed=row_count;
  if changed>0 then insert into private.suggestion_memory_history(company_id,module_key,event_key,context_key,choice_key,actor_id)
    values(c,m,item->>'event',item->>'context',item->>'choice',auth.uid()); end if;
 end loop;
end $$;

-- Only aggregate choice identifiers/counts, not other companies' records,
-- free text, users, prices, contract clauses or identities.
create function private.rank_suggestion_choices(c uuid,m text,keys text[])
returns table(context_key text,choice_key text,votes bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or m not in ('quantities','contracts') or not private.has_module_permission(c,m,'view') then
  raise exception 'Permission denied' using errcode='42501';
 end if;
 if coalesce(cardinality(keys),0)>1000 then raise exception 'Invalid context batch'; end if;
 return query select s.context_key,s.choice_key,count(*) from private.suggestion_memory s
 where s.module_key=m and s.context_key=any(keys) and s.choice_key is not null
 group by s.context_key,s.choice_key;
end $$;

create function public.record_suggestion_choices(c uuid,m text,items jsonb) returns void
language sql security invoker set search_path='' as $$select private.record_suggestion_choices(c,m,items)$$;
create function public.rank_suggestion_choices(c uuid,m text,keys text[])
returns table(context_key text,choice_key text,votes bigint)
language sql stable security invoker set search_path='' as $$select * from private.rank_suggestion_choices(c,m,keys)$$;
revoke all on function private.record_suggestion_choices(uuid,text,jsonb),private.rank_suggestion_choices(uuid,text,text[]),public.record_suggestion_choices(uuid,text,jsonb),public.rank_suggestion_choices(uuid,text,text[]) from public,anon,authenticated;
grant execute on function private.record_suggestion_choices(uuid,text,jsonb),private.rank_suggestion_choices(uuid,text,text[]),public.record_suggestion_choices(uuid,text,jsonb),public.rank_suggestion_choices(uuid,text,text[]) to authenticated;
