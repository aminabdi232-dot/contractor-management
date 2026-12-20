-- Allow the full status lifecycle used by the issuing-tender workflow.
alter table public.tenders drop constraint if exists tenders_status_check;
alter table public.tenders add constraint tenders_status_check
check (status = any (array[
  'draft'::text,
  'preparing'::text,
  'submitted'::text,
  'receiving_offers'::text,
  'evaluation'::text,
  'awarded'::text,
  'won'::text,
  'lost'::text,
  'cancelled'::text,
  'converted'::text
]));