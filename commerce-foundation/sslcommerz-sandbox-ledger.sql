-- Sandbox-only ledger. Apply independently of commerce receipts.
create schema if not exists sm_payment_sandbox;

create table sm_payment_sandbox.attempts (
  transaction_id text primary key check (transaction_id ~ '^SMUAT-[0-9a-f]{20}$'),
  test_order_id uuid not null unique,
  amount_poisha integer not null check (amount_poisha between 1000 and 50000000),
  bank_reference text unique,
  settled_at timestamptz,
  check ((bank_reference is null) = (settled_at is null))
);

alter table sm_payment_sandbox.attempts enable row level security;
revoke all on schema sm_payment_sandbox from public, anon, authenticated;
grant usage on schema sm_payment_sandbox to service_role;
grant select, insert on sm_payment_sandbox.attempts to service_role;
grant update (bank_reference, settled_at) on sm_payment_sandbox.attempts to service_role;

create function public.sm_settle_sslcommerz_sandbox(
  p_transaction_id text, p_amount_poisha integer, p_bank_reference text
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  attempt sm_payment_sandbox.attempts%rowtype;
begin
  if p_bank_reference is null or length(p_bank_reference) not between 1 and 100 then
    raise exception 'INVALID_BANK_REFERENCE';
  end if;
  select * into attempt
    from sm_payment_sandbox.attempts
    where transaction_id = p_transaction_id
    for update;
  if not found or attempt.amount_poisha is distinct from p_amount_poisha then
    raise exception 'SANDBOX_ATTEMPT_MISMATCH';
  end if;
  if attempt.settled_at is not null then
    if attempt.bank_reference is distinct from p_bank_reference then
      raise exception 'SANDBOX_RECEIPT_CONFLICT';
    end if;
    return false;
  end if;
  update sm_payment_sandbox.attempts
    set bank_reference = p_bank_reference, settled_at = clock_timestamp()
    where transaction_id = p_transaction_id;
  return true;
end;
$$;

revoke all on function public.sm_settle_sslcommerz_sandbox(text, integer, text)
  from public, anon, authenticated;
grant execute on function public.sm_settle_sslcommerz_sandbox(text, integer, text)
  to service_role;

create function public.sm_find_sslcommerz_sandbox(p_transaction_id text)
returns table ("amountPoisha" integer, settled boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select amount_poisha, settled_at is not null from sm_payment_sandbox.attempts
    where transaction_id = p_transaction_id;
$$;

revoke all on function public.sm_find_sslcommerz_sandbox(text)
  from public, anon, authenticated;
grant execute on function public.sm_find_sslcommerz_sandbox(text) to service_role;
