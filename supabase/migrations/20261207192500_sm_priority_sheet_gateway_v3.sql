create table sm_campaign_v20.sheet_gateway(singleton boolean primary key default true check(singleton),key_hash text check(key_hash is null or key_hash ~ '^[a-f0-9]{64}$'),enabled boolean not null default false,check(not enabled or key_hash is not null));
alter table sm_campaign_v20.sheet_gateway enable row level security;
revoke all on sm_campaign_v20.sheet_gateway from public,anon,authenticated,service_role;
grant select(singleton,key_hash,enabled) on sm_campaign_v20.sheet_gateway to service_role;
insert into sm_campaign_v20.sheet_gateway(singleton) values(true);
CREATE OR REPLACE FUNCTION public.sm_campaign_sheet_sync_v3(op text, payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare rid uuid; rev integer; n integer; result jsonb;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 if jsonb_typeof(payload->'sync_key') is distinct from 'string' or payload->>'sync_key' !~ '^[a-f0-9]{64}$' or not exists(select 1 from sm_campaign_v20.sheet_gateway where singleton and enabled and key_hash=encode(extensions.digest(payload->>'sync_key','sha256'),'hex')) then raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 if op='health' then return jsonb_build_object('ok',true);
 elsif op='pending' then
 select coalesce(jsonb_agg(to_jsonb(l)),'[]'::jsonb) into result from
 (select id,created_at,state,phone,pack_kg,source,campaign,profile,consent_version,qualified_at,withdrawn_at,sync_revision from sm_campaign_v20.leads where sheet_synced_revision<sync_revision order by (state='withdrawn') desc,created_at limit 100) l;
 return jsonb_build_object('rows',result);
 elsif op='ack' then
 rid:=(payload->>'id')::uuid;rev:=(payload->>'revision')::integer;
 update sm_campaign_v20.leads set sheet_synced_revision=rev,sheet_synced_at=now() where id=rid and sync_revision=rev and sheet_synced_revision<rev;
 get diagnostics n=row_count;return jsonb_build_object('ok',n=1);
 else raise exception 'INVALID_OPERATION'; end if;
end $function$
;
