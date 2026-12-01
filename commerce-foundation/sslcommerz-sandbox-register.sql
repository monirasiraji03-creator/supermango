create function public.sm_register_sslcommerz_sandbox(
  p_transaction_id text, p_test_order_id uuid, p_amount_poisha integer
) returns void
language sql
security invoker
set search_path = ''
as $$
  insert into sm_payment_sandbox.attempts(transaction_id, test_order_id, amount_poisha)
  values (p_transaction_id, p_test_order_id, p_amount_poisha);
$$;
revoke all on function public.sm_register_sslcommerz_sandbox(text, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.sm_register_sslcommerz_sandbox(text, uuid, integer)
  to service_role;
