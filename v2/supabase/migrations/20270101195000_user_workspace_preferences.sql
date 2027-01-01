-- A single setting per row keeps unrelated changes on different devices independent.
create table public.user_workspace_preferences (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 company_id uuid not null references public.companies(id) on delete cascade,
 preference_key text not null check (char_length(preference_key) between 1 and 220 and preference_key like 'eng-v2-%'),
 preference_value text not null check (octet_length(preference_value)<=65536),
 primary key (user_id,company_id,preference_key)
);
alter table public.user_workspace_preferences enable row level security;
revoke all on public.user_workspace_preferences from public, anon, authenticated;
grant select,insert,update on public.user_workspace_preferences to authenticated;
create policy own_active_workspace on public.user_workspace_preferences
 for all to authenticated
 using (user_id=(select auth.uid()) and company_id in (
  select m.company_id from public.company_memberships m
  where m.user_id=(select auth.uid()) and m.is_active
 ))
 with check (user_id=(select auth.uid()) and company_id in (
  select m.company_id from public.company_memberships m
  where m.user_id=(select auth.uid()) and m.is_active
 ));
create index user_workspace_preferences_company_idx on public.user_workspace_preferences(company_id);
