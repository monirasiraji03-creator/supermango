create table sm_commerce_preview.messenger_webhook_config (
 singleton boolean primary key default true check(singleton),
 token_hash text not null check(token_hash ~ '^[a-f0-9]{64}$'),
 enabled boolean not null default false
);
create table sm_commerce_preview.messenger_webhook_receipts (
 event_key text primary key check(event_key ~ '^[a-f0-9]{64}$'),
 kind text not null check(kind in ('text','attachment','other')),
 received_at timestamptz not null default now(),
 test_only boolean not null default true check(test_only)
);
alter table sm_commerce_preview.messenger_webhook_config enable row level security;
alter table sm_commerce_preview.messenger_webhook_receipts enable row level security;
revoke all on sm_commerce_preview.messenger_webhook_config,sm_commerce_preview.messenger_webhook_receipts from public,anon,authenticated,service_role;
create function sm_commerce_preview.messenger_ingest(p_token text,p_rows jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare inserted_count int; n_rows int;
begin
 if p_token is null or length(p_token) not between 32 and 256 or not exists(select 1 from sm_commerce_preview.messenger_webhook_config where singleton and enabled and token_hash=encode(extensions.digest(p_token,'sha256'),'hex')) then raise exception 'INGEST_DISABLED_OR_DENIED' using errcode='42501'; end if;
 if p_rows is null or jsonb_typeof(p_rows)<>'array' or length(p_rows::text)>20000 then raise exception 'INVALID_ROWS';end if;
 n_rows:=jsonb_array_length(p_rows);
 if n_rows not between 1 and 100 then raise exception 'INVALID_ROWS';end if;
 if exists(select 1 from jsonb_array_elements(p_rows) x where jsonb_typeof(x)<>'object' or x-array['event_key','kind']<>'{}'::jsonb or coalesce(x->>'event_key','')!~'^[a-f0-9]{64}$' or coalesce(x->>'kind','') not in ('text','attachment','other')) then raise exception 'INVALID_ROWS';end if;
 insert into sm_commerce_preview.messenger_webhook_receipts(event_key,kind)
 select x->>'event_key',x->>'kind' from jsonb_array_elements(p_rows)x on conflict(event_key) do nothing;
 get diagnostics inserted_count=row_count;
 return jsonb_build_object('inserted',inserted_count,'duplicates',n_rows-inserted_count,'test_only',true);
end $fn$;
revoke all on function sm_commerce_preview.messenger_ingest(text,jsonb) from public,anon,authenticated,service_role;
create function public.sm_preview_messenger_ingest(p_token text,p_rows jsonb) returns jsonb language sql security invoker set search_path='' as $fn$ select sm_commerce_preview.messenger_ingest(p_token,p_rows) $fn$;
revoke all on function public.sm_preview_messenger_ingest(text,jsonb) from public,anon,authenticated,service_role;
-- Deliberately no execute grants and no config row. External ingress requires separate owner approval.
comment on table sm_commerce_preview.messenger_webhook_receipts is 'Owner-test receipt metadata only. No sender identifiers, message content, attachments or live customer records.';
notify pgrst,'reload schema';
