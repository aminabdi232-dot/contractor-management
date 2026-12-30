alter table public.contract_amendments add column if not exists amendment_data jsonb not null default '{}'::jsonb;
