create or replace function private.accept_company_invitations()
returns integer language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=(select auth.uid()); v_email text; v_count integer:=0;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select lower(u.email) into v_email from auth.users u where u.id=v_uid;
 if v_email is null or v_email='' then raise exception 'An email address is required to accept company invitations'; end if;
 update public.company_invitations set status='expired'
 where lower(email)=v_email and status='pending' and expires_at<=now();
 with pending as (
  select i.id,i.company_id,i.role from public.company_invitations i
  where lower(i.email)=v_email and i.status='pending' and i.expires_at>now() for update
 ), memberships as (
  insert into public.company_memberships(company_id,user_id,role,is_active,email)
  select p.company_id,v_uid,p.role,true,v_email from pending p
  on conflict(company_id,user_id) do update set is_active=true,role=excluded.role,email=excluded.email
  returning company_id
 )
 update public.company_invitations i set status='accepted',accepted_at=now()
 where i.id in(select id from pending);
 get diagnostics v_count=row_count;
 return v_count;
end;
$$;
