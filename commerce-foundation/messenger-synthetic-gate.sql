-- Isolated synthetic UAT gate; existing owner/message ingress remains disabled.
alter table sm_commerce_preview.messenger_webhook_config
 add column synthetic_starts_at timestamptz,
 add column synthetic_expires_at timestamptz,
 add column synthetic_event_key text,
 add constraint messenger_synthetic_window_check check (
 (synthetic_starts_at is null and synthetic_expires_at is null and synthetic_event_key is null)
 or (synthetic_starts_at is not null and synthetic_expires_at is not null and synthetic_event_key is not null
 and synthetic_event_key ~ '^[a-f0-9]{64}$'
 and synthetic_expires_at > synthetic_starts_at
 and synthetic_expires_at <= synthetic_starts_at + interval '30 minutes'));
alter table sm_commerce_preview.messenger_webhook_receipts add column receipt_source text not null default 'owner_test' check(receipt_source in ('owner_test','synthetic_uat'));
create schema sm_messenger_test_gate;
revoke all on schema sm_messenger_test_gate from public,anon,authenticated,service_role;
create function sm_messenger_test_gate.ingest(p_token text,p_rows jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare c sm_commerce_preview.messenger_webhook_config%rowtype; k text; inserted_count int;
begin
 -- Row lock serializes authorization, expiry checks and receipt insertion.
 if p_token is null or length(p_token) not between 32 and 256 then raise exception 'INGEST_DENIED' using errcode='42501'; end if;
 select * into c from sm_commerce_preview.messenger_webhook_config where singleton for update;
 if not found or c.enabled or c.synthetic_starts_at is null or c.synthetic_expires_at is null or c.synthetic_event_key is null
 or clock_timestamp()<c.synthetic_starts_at or clock_timestamp()>=c.synthetic_expires_at
 or c.token_hash is distinct from encode(extensions.digest(p_token,'sha256'),'hex')
 then raise exception 'INGEST_DENIED' using errcode='42501'; end if;
 if p_rows is null or jsonb_typeof(p_rows)<>'array' or length(p_rows::text)>250 then raise exception 'INVALID_TEST_ROW';end if;
 if jsonb_array_length(p_rows)<>1 then raise exception 'INVALID_TEST_ROW';end if;
 if jsonb_typeof(p_rows->0)<>'object' or (p_rows->0)-array['event_key','kind']<>'{}'::jsonb or (p_rows->0->>'kind') is distinct from 'text' then raise exception 'INVALID_TEST_ROW';end if;
 k:=p_rows->0->>'event_key';
 if k is distinct from c.synthetic_event_key then raise exception 'TEST_EVENT_DENIED' using errcode='42501';end if;
 insert into sm_commerce_preview.messenger_webhook_receipts(event_key,kind,receipt_source) values(k,'text','synthetic_uat') on conflict(event_key) do nothing;
 get diagnostics inserted_count=row_count;
 return jsonb_build_object('inserted',inserted_count,'duplicates',1-inserted_count,'test_only',true);
end $fn$;
revoke all on function sm_messenger_test_gate.ingest(text,jsonb) from public,anon,authenticated,service_role;
-- Public invoker wrapper exposes no privileged data, only a token- and time-gated one-event operation.
create or replace function public.sm_preview_messenger_ingest(p_token text,p_rows jsonb) returns jsonb language sql security invoker set search_path='' as $fn$ select sm_messenger_test_gate.ingest(p_token,p_rows) $fn$;
revoke all on function public.sm_preview_messenger_ingest(text,jsonb) from public,anon,authenticated,service_role;
-- Grants are activated separately and only for anon; no access to the commerce schema.
notify pgrst,'reload schema';
