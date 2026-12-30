create or replace function public.write_activity_log()
returns trigger
language plpgsql
set search_path = 'public'
as $$
declare
  target_company uuid;
  target_id uuid;
begin
  if tg_op = 'DELETE' then
    target_company := old.company_id;
    target_id := old.id;
  else
    target_company := new.company_id;
    target_id := new.id;
  end if;

  -- During ON DELETE CASCADE from companies, child-row triggers may fire
  -- after the parent company is no longer visible. Do not create orphan logs.
  if target_company is null or not exists (
    select 1 from public.companies c where c.id = target_company
  ) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  insert into public.activity_log(company_id, actor_id, entity_table, entity_id, action, summary)
  values (
    target_company,
    (select auth.uid()),
    tg_table_name,
    target_id,
    lower(tg_op),
    case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end
  );

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
