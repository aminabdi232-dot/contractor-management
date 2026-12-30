create or replace function private.attach_project_document_file(target_document uuid,target_path text)
returns void language plpgsql security definer set search_path=''
as $$
declare doc record; expected_folder text;
begin
 if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
 select d.id,d.company_id,d.project_id,d.uploaded_by,d.storage_path into doc
 from public.project_documents d where d.id=target_document;
 if not found then raise exception 'Document not found'; end if;
 if doc.storage_path is null and doc.uploaded_by=(select auth.uid()) then
   if not private.has_module_permission(doc.company_id,'documents','create') then raise exception 'Create permission required'; end if;
 else
   if not private.has_module_permission(doc.company_id,'documents','update') then raise exception 'Update permission required'; end if;
 end if;
 expected_folder:=doc.company_id::text||'/'||coalesce(doc.project_id::text,'general')||'/'||doc.id::text||'/';
 if left(target_path,length(expected_folder))<>expected_folder then raise exception 'Invalid document storage path'; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='project-documents' and o.name=target_path) then
   raise exception 'Uploaded object not found';
 end if;
 update public.project_documents set storage_path=target_path where id=target_document;
end;
$$;
revoke all on function private.attach_project_document_file(uuid,text) from public,anon;
grant execute on function private.attach_project_document_file(uuid,text) to authenticated;
create or replace function public.attach_project_document_file(document_id uuid,storage_path text)
returns void language sql security invoker set search_path='public'
as $$ select private.attach_project_document_file(document_id,storage_path); $$;
revoke all on function public.attach_project_document_file(uuid,text) from public,anon;
grant execute on function public.attach_project_document_file(uuid,text) to authenticated;
