-- Test only. Separate owner receipt gate; preserve synthetic receipt and historical run.
create table sm_messenger_test_gate.owner_run(
 singleton boolean primary key default true check(singleton),
 starts_at timestamptz not null,
 expires_at timestamptz not null,
 accepted_key text,
 accepted_at timestamptz,
 closed_at timestamptz,
 check(expires_at>starts_at and expires_at<=starts_at+interval '30 minutes'),
 check((accepted_key is null and accepted_at is null) or (accepted_key ~ '^[a-f0-9]{64}$' and accepted_at is not null))
);
alter table sm_messenger_test_gate.owner_run enable row level security;
revoke all on sm_messenger_test_gate.owner_run from public,anon,authenticated,service_role;
create function sm_messenger_test_gate.owner_ingest(p_token text,p_rows jsonb) returns jsonb
language plpgsql security definer set search_path='' as $f$
declare c sm_commerce_preview.messenger_webhook_config%rowtype; r sm_messenger_test_gate.owner_run%rowtype; k text; t timestamptz; n int;
begin
 if p_token is null or length(p_token) not between 32 and 256 then raise exception 'OWNER_INGEST_DENIED' using errcode='42501';end if;
 select * into c from sm_commerce_preview.messenger_webhook_config where singleton for update;
 if not found or c.enabled or c.synthetic_expires_at is not null or c.token_hash is distinct from encode(extensions.digest(p_token,'sha256'),'hex') then raise exception 'OWNER_INGEST_DENIED' using errcode='42501';end if;
 select * into r from sm_messenger_test_gate.owner_run where singleton for update;
 t:=clock_timestamp();
 if not found or r.closed_at is not null or t<r.starts_at or t>=r.expires_at then raise exception 'OWNER_INGEST_DENIED' using errcode='42501';end if;
 if p_rows is null or jsonb_typeof(p_rows)<>'array' or length(p_rows::text)>250 then raise exception 'INVALID_OWNER_ROW';end if;
 if jsonb_array_length(p_rows)<>1 then raise exception 'INVALID_OWNER_ROW';end if;
 if jsonb_typeof(p_rows->0)<>'object' or (p_rows->0)-array['event_key','kind']<>'{}'::jsonb or (p_rows->0->>'kind') is distinct from 'text' then raise exception 'INVALID_OWNER_ROW';end if;
 k:=p_rows->0->>'event_key';
 if k is null or k !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_OWNER_ROW';end if;
 if r.accepted_key is not null then
  if k is distinct from r.accepted_key or not exists(select 1 from sm_commerce_preview.messenger_webhook_receipts where event_key=k and receipt_source='owner_test' and test_only) then raise exception 'OWNER_SLOT_CONSUMED' using errcode='42501';end if;
  return jsonb_build_object('inserted',0,'duplicates',1,'test_only',true);
 end if;
 insert into sm_commerce_preview.messenger_webhook_receipts(event_key,kind,receipt_source) values(k,'text','owner_test') on conflict(event_key) do nothing;
 get diagnostics n=row_count;
 if n<>1 then raise exception 'OWNER_EVENT_ALREADY_EXISTS' using errcode='42501';end if;
 update sm_messenger_test_gate.owner_run set accepted_key=k,accepted_at=t where singleton;
 return jsonb_build_object('inserted',1,'duplicates',0,'test_only',true);
end $f$;
revoke all on function sm_messenger_test_gate.owner_ingest(text,jsonb) from public,anon,authenticated,service_role;
create function public.sm_preview_messenger_owner_ingest(p_token text,p_rows jsonb) returns jsonb
language sql security invoker set search_path='' as $f$ select sm_messenger_test_gate.owner_ingest(p_token,p_rows) $f$;
revoke all on function public.sm_preview_messenger_owner_ingest(text,jsonb) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';