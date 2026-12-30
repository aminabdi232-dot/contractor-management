-- Add lifecycle options without changing existing contracts.
alter table public.contracts drop constraint contracts_status_check;
alter table public.contracts add constraint contracts_status_check check
 (status in ('draft','active','suspended','completed','terminated','closed','temporary_handover','final_handover','rescinded','settled'));

create table public.contract_status_history (
 id bigint generated always as identity primary key,
 contract_id uuid not null references public.contracts(id) on delete cascade,
 previous_status text not null,
 new_status text not null,
 actor_id uuid references auth.users(id) on delete set null,
 changed_at timestamptz not null default now()
);
create index contract_status_history_contract_idx on public.contract_status_history(contract_id,changed_at desc,id desc);
alter table public.contract_status_history enable row level security;
revoke all on public.contract_status_history from public,anon,authenticated;
grant select on public.contract_status_history to authenticated;
-- The existing contract SELECT policy, including its restrictive project guard,
-- determines whether a history row is visible. No client can insert/update/delete history.
create policy contract_status_history_read on public.contract_status_history for select to authenticated
 using (exists(select 1 from public.contracts c where c.id=contract_id));
create function private.record_contract_status_history()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.contract_status_history(contract_id,previous_status,new_status,actor_id)
 values(new.id,old.status,new.status,(select auth.uid()));
 return new;
end;
$$;
revoke all on function private.record_contract_status_history() from public,anon,authenticated;
create trigger contract_status_history_after_update after update of status on public.contracts
 for each row when (old.status is distinct from new.status)
 execute function private.record_contract_status_history();
