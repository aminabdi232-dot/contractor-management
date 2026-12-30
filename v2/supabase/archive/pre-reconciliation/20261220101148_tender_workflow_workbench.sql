-- Tender workbench: structured workflow data, checklist and private attachments.
alter table public.tenders
  add column if not exists workflow_data jsonb not null default '{}'::jsonb,
  add column if not exists workflow_checklist jsonb not null default '{}'::jsonb,
  add column if not exists workflow_files jsonb not null default '[]'::jsonb;

create index if not exists tenders_company_role_created_idx
  on public.tenders(company_id,tender_role,created_at desc);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values(
  'tender-documents',
  'tender-documents',
  false,
  52428800,
  array[
    'application/pdf',
    'image/jpeg','image/png','image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain','application/zip','application/octet-stream'
  ]
)
on conflict(id) do update set
  public=false,
  file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

create or replace function private.can_access_tender_file(object_name text, required_action text)
returns boolean
language plpgsql
stable
security definer
set search_path=''
as $$
declare
  parts text[];
  company_uuid uuid;
  tender_uuid uuid;
  project_uuid uuid;
begin
  if (select auth.uid()) is null then return false; end if;
  parts:=string_to_array(object_name,'/');
  if array_length(parts,1)<3 then return false; end if;
  begin
    company_uuid:=parts[1]::uuid;
    tender_uuid:=parts[2]::uuid;
  exception when others then
    return false;
  end;
  select t.project_id into project_uuid
  from public.tenders t
  where t.id=tender_uuid and t.company_id=company_uuid;
  if not found then return false; end if;
  if not private.is_company_member(company_uuid) then return false; end if;
  if project_uuid is not null and not private.has_project_access(company_uuid,project_uuid) then return false; end if;
  return private.has_module_permission(company_uuid,'tenders',required_action);
end;
$$;

revoke all on function private.can_access_tender_file(text,text) from public,anon;
grant execute on function private.can_access_tender_file(text,text) to authenticated;

drop policy if exists tender_documents_select on storage.objects;
create policy tender_documents_select
on storage.objects for select to authenticated
using(bucket_id='tender-documents' and private.can_access_tender_file(name,'view'));

drop policy if exists tender_documents_insert on storage.objects;
create policy tender_documents_insert
on storage.objects for insert to authenticated
with check(bucket_id='tender-documents' and private.can_access_tender_file(name,'create'));

drop policy if exists tender_documents_delete on storage.objects;
create policy tender_documents_delete
on storage.objects for delete to authenticated
using(bucket_id='tender-documents' and private.can_access_tender_file(name,'delete'));
