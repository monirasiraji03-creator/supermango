-- Owner-authorized, one-shot synthetic cloud UAT. No customer messages.
create table sm_messenger_test_gate.cloud_run(
 singleton boolean primary key default true check(singleton),
 run_id uuid not null unique,
 owner_id uuid not null,
 authorized_until timestamptz not null,
 claimed_at timestamptz,
 finished_at timestamptz
);
alter table sm_messenger_test_gate.cloud_run enable row level security;
revoke all on sm_messenger_test_gate.cloud_run from public,anon,authenticated,service_role;
create function sm_messenger_test_gate.cloud_run_control(p_op text,p_run uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $f$
declare c sm_messenger_test_gate.cloud_run%rowtype; t timestamptz; e timestamptz; m text; k text; n int;
begin
 select * into c from sm_messenger_test_gate.cloud_run where singleton for update;
 if not found or (select auth.uid()) is distinct from c.owner_id or not sm_private.is_admin() then raise exception 'OWNER_REQUIRED' using errcode='42501'; end if;
 if p_op='claim' then
  t:=date_trunc('milliseconds',clock_timestamp());
  if c.claimed_at is not null or c.finished_at is not null or t>=c.authorized_until then raise exception 'RUN_CLOSED' using errcode='42501';end if;
  e:=least(t+interval '5 minutes',c.authorized_until);
  if e<=t+interval '60 seconds' then raise exception 'RUN_WINDOW_TOO_SHORT' using errcode='42501';end if;
  m:='sm-cloud-synthetic-'||c.run_id::text;
  k:=encode(extensions.digest(convert_to('328899030304755','UTF8')||decode('00','hex')||convert_to(m,'UTF8'),'sha256'),'hex');
  update sm_commerce_preview.messenger_webhook_config set synthetic_starts_at=t,synthetic_expires_at=e,synthetic_event_key=k
  where singleton and not enabled and synthetic_expires_at is null;
  if not found then raise exception 'INGRESS_NOT_CLOSED';end if;
  update sm_messenger_test_gate.cloud_run set claimed_at=t where singleton;
  return jsonb_build_object('run_id',c.run_id,'mid',m,'start_ms',(extract(epoch from t)*1000)::bigint,'end_ms',(extract(epoch from e)*1000)::bigint,'test_only',true);
 elsif p_op='finish' then
  if p_run is distinct from c.run_id or c.claimed_at is null or c.finished_at is not null then raise exception 'RUN_CLOSED' using errcode='42501';end if;
  k:=encode(extensions.digest(convert_to('328899030304755','UTF8')||decode('00','hex')||convert_to('sm-cloud-synthetic-'||c.run_id::text,'UTF8'),'sha256'),'hex');
  update sm_commerce_preview.messenger_webhook_config set synthetic_starts_at=null,synthetic_expires_at=null,synthetic_event_key=null where singleton and not enabled and synthetic_event_key=k;
  if not found then raise exception 'INGRESS_STATE_UNCERTAIN';end if;
  update sm_messenger_test_gate.cloud_run set finished_at=clock_timestamp() where singleton;
  select count(*) into n from sm_commerce_preview.messenger_webhook_receipts where event_key=k and receipt_source='synthetic_uat' and test_only;
  return jsonb_build_object('closed',true,'receipt_count',n,'test_only',true);
 end if;
 raise exception 'INVALID_OPERATION';
end $f$;
revoke all on function sm_messenger_test_gate.cloud_run_control(text,uuid) from public,anon,authenticated,service_role;
create function public.sm_preview_messenger_cloud_control(p_op text,p_run uuid default null) returns jsonb
language sql security invoker set search_path='' as $f$ select sm_messenger_test_gate.cloud_run_control(p_op,p_run) $f$;
revoke all on function public.sm_preview_messenger_cloud_control(text,uuid) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';