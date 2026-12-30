-- A pre-cutover image for an explicitly scoped replacement. The application
-- roles cannot create, browse, change or remove these recovery records.
create table private.import_restore_points (
  company_id uuid not null,
  batch text not null check(length(btrim(batch)) between 1 and 120),
  saved_at timestamptz not null default now(),
  records jsonb not null check(jsonb_typeof(records)='object'),
  primary key(company_id,batch)
);
alter table private.import_restore_points enable row level security;
revoke all on private.import_restore_points from public,anon,authenticated;
