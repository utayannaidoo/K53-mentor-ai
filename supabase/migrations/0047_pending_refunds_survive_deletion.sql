-- 0047: pending_refunds — an owed refund outlives the account it belongs to
-- ============================================================================
-- 0028 tied every queued money-back refund to its learner with ON DELETE
-- CASCADE. Deleting the account (POST /api/account/delete) therefore deleted
-- a refund still waiting on a cron retry ("insufficient balance") along with
-- it, and the money was never paid back.
--
-- Now the row survives, unlinked: user_id becomes nullable and the foreign key
-- SETs NULL. Paying needs only transaction_reference (the Paystack charge), so
-- the refund cron, Paystack's refund webhooks and /admin/refunds all keep
-- working on an unlinked row.
--
-- receipt_email is the one thing an unlinked row cannot look up any more: the
-- address its "refund processed" receipt goes to (it used to come from
-- profiles, which cascades). The delete route copies it onto every row still
-- owed, just before it deletes the user. It is held only while the refund is
-- owed: the trigger below clears it in the same write that settles the row
-- (Paystack confirmed, or an EFT repayment recorded), after the receipt has
-- been queued. A row never receives it unless its account is being deleted.
--
-- Everything else stays as 0028/0045/0046 left it: RLS on with no policies
-- (service role only), the unique transaction_reference that stops a charge
-- being queued twice, and pending_refunds_user_id_idx, which a null value does
-- not affect. No policy, RPC or check constraint reads user_id.
--
-- Re-runnable, like the other refund migrations (prod applies them by hand).

alter table public.pending_refunds alter column user_id drop not null;

-- 0028 declared the key inline, so Postgres named it pending_refunds_user_id_fkey.
alter table public.pending_refunds drop constraint if exists pending_refunds_user_id_fkey;
alter table public.pending_refunds
  add constraint pending_refunds_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

alter table public.pending_refunds add column if not exists receipt_email text;

create or replace function public.pending_refunds_scrub_receipt()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'refunded' then
    new.receipt_email := null;
  end if;
  return new;
end;
$$;

revoke all on function public.pending_refunds_scrub_receipt() from public, anon, authenticated;

drop trigger if exists pending_refunds_scrub_receipt on public.pending_refunds;
create trigger pending_refunds_scrub_receipt
  before insert or update on public.pending_refunds
  for each row execute function public.pending_refunds_scrub_receipt();

comment on column public.pending_refunds.user_id is
  'The learner the refund is owed to. Null once their account is deleted: the refund is still owed and still paid, by transaction_reference.';
comment on column public.pending_refunds.receipt_email is
  'Where the refund receipt goes once the account is deleted. Copied by the delete route onto rows still owed; cleared by trigger when the row is settled.';
