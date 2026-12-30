create or replace function private.sync_progress_bill_gross_amount()
returns trigger language plpgsql security definer set search_path=''
as $$
declare old_bill uuid; new_bill uuid;
begin
 if tg_op in ('UPDATE','DELETE') then old_bill:=old.progress_bill_id; end if;
 if tg_op in ('INSERT','UPDATE') then new_bill:=new.progress_bill_id; end if;
 if old_bill is not null then
  update public.progress_bills b set gross_amount=coalesce((select sum(i.amount) from public.progress_bill_items i where i.progress_bill_id=old_bill),0)
  where b.id=old_bill;
 end if;
 if new_bill is not null and new_bill is distinct from old_bill then
  update public.progress_bills b set gross_amount=coalesce((select sum(i.amount) from public.progress_bill_items i where i.progress_bill_id=new_bill),0)
  where b.id=new_bill;
 elsif new_bill is not null and old_bill is null then
  update public.progress_bills b set gross_amount=coalesce((select sum(i.amount) from public.progress_bill_items i where i.progress_bill_id=new_bill),0)
  where b.id=new_bill;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end;
$$;
revoke all on function private.sync_progress_bill_gross_amount() from public,anon,authenticated;
drop trigger if exists progress_bill_items_sync_gross on public.progress_bill_items;
create trigger progress_bill_items_sync_gross
after insert or update or delete on public.progress_bill_items
for each row execute function private.sync_progress_bill_gross_amount();
