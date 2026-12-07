-- Backward-compatible priority consent and special varieties; no customer rows modified.
CREATE OR REPLACE FUNCTION public.sm_campaign_capture_v20(worker_key text, op text, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare secret_hash text; ip text; phone text; ph text; receipt text; src text; camp text; kg int; lng text; n int; new_id uuid; profile_data jsonb; require_v3 boolean; slot timestamptz:=date_bin('15 minutes'::interval,now(),'2026-01-01 UTC'::timestamptz);
begin
 if worker_key is null or length(worker_key)<>64 then raise exception 'UNAUTHORIZED' using errcode='42501';end if;
 select key_hash,require_profile_v3 into secret_hash,require_v3 from sm_campaign_v20.gateway where singleton and enabled;
 if secret_hash is null or encode(extensions.digest(worker_key,'sha256'),'hex')<>secret_hash then raise exception 'UNAUTHORIZED' using errcode='42501';end if;
 if payload is null or jsonb_typeof(payload)<>'object' or length(payload::text)>3000 then raise exception 'INVALID_PAYLOAD';end if;
 ip:=payload->>'ip_hash';if ip is null or ip !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_PAYLOAD';end if;
 insert into sm_campaign_v20.rate_buckets values(slot,ip,1) on conflict(bucket,key) do update set n=sm_campaign_v20.rate_buckets.n+1 returning sm_campaign_v20.rate_buckets.n into n;
 if n>5 then return jsonb_build_object('ok',false,'code','RATE_LIMIT');end if;
 delete from sm_campaign_v20.rate_buckets where bucket<now()-interval '2 days';
 receipt:=payload->>'receipt';if receipt is null or receipt !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_PAYLOAD';end if;
 if op='withdraw' then
   update sm_campaign_v20.leads set state='withdrawn',phone=null,profile=null,withdrawn_at=now(),sync_revision=sync_revision+1 where receipt_hash=encode(extensions.digest(receipt,'sha256'),'hex') and state<>'withdrawn';
   return jsonb_build_object('ok',true);
 elsif op<>'join' then raise exception 'INVALID_OPERATION';end if;
 phone:=payload->>'phone';kg:=(payload->>'pack_kg')::int;lng:=payload->>'lang';src:=payload->>'source';camp:=payload->>'campaign';
 if phone is null or phone !~ '^01[3-9][0-9]{8}$' or kg is null or kg not in(3,5,10,20) or lng is null or lng not in('bn','en') or src is null or src !~ '^[a-zA-Z0-9_-]{1,40}$' or camp is null or camp !~ '^[a-zA-Z0-9_-]{1,60}$' or payload->'consent' is distinct from 'true'::jsonb then raise exception 'INVALID_PAYLOAD';end if;
 if require_v3 or payload ? 'profile_version' then
 if payload->'profile_version' is distinct from '3'::jsonb or (payload->>'consent_version' is null or payload->>'consent_version' not in ('SM-WAITLIST-V3-2026-12-07','SM-WAITLIST-V4-2026-12-07'))
 or jsonb_typeof(payload->'customer_name') is distinct from 'string' or length(trim(payload->>'customer_name')) not between 2 and 80 or payload->>'customer_name' ~ '[[:cntrl:]<>]'
 or jsonb_typeof(payload->'district_code') is distinct from 'string' or payload->>'district_code' !~ '^BD[0-9]{4}$'
 or jsonb_typeof(payload->'thana_code') is distinct from 'string' or not (payload->>'thana_code'='other' or (payload->>'thana_code' ~ '^BD[0-9]{8}$' and left(payload->>'thana_code',6)=payload->>'district_code'))
 or jsonb_typeof(payload->'area') is distinct from 'string' or length(payload->>'area')>100 or payload->>'area' ~ '[[:cntrl:]<>]'
 or jsonb_typeof(payload->'thana_other') is distinct from 'string' or length(payload->>'thana_other')>80 or payload->>'thana_other' ~ '[[:cntrl:]<>]' or (payload->>'thana_code'='other' and length(trim(payload->>'thana_other'))<2)
 or jsonb_typeof(payload->'contact_channel') is distinct from 'string' or payload->>'contact_channel' not in ('whatsapp','phone')
 or jsonb_typeof(payload->'marketing_consent') is distinct from 'boolean'
 or jsonb_typeof(payload->'preferences') is distinct from 'array' or jsonb_typeof(payload->'varieties') is distinct from 'array' then raise exception 'INVALID_PROFILE';end if;
 if jsonb_array_length(payload->'preferences') not between 1 and 4 or jsonb_array_length(payload->'varieties')>13
 or not ((payload->'preferences') <@ '["green_sweet","green_sour","ripe","unsure"]'::jsonb)
 or not ((payload->'varieties') <@ '["gobindobhog","gopalbhog","himsagar","langra","haribhanga","amrapali","fazli","bari4","gourmati","ashwina","nak_fozli","banana_mango","unsure"]'::jsonb)
 or ((payload->'preferences') ? 'ripe' and jsonb_array_length(payload->'varieties')=0) then raise exception 'INVALID_PREFERENCE';end if;
 profile_data:=jsonb_build_object('customer_name',trim(payload->>'customer_name'),'district_code',payload->>'district_code','thana_code',payload->>'thana_code','thana_other',case when payload->>'thana_code'='other' then trim(payload->>'thana_other') else '' end,'area',trim(payload->>'area'),'preferences',payload->'preferences','varieties',payload->'varieties','contact_channel',payload->>'contact_channel','marketing_consent',case when payload->>'consent_version'='SM-WAITLIST-V4-2026-12-07' then 'false'::jsonb else payload->'marketing_consent' end);
 end if;
 -- Serialize only new admissions to enforce a conservative free-tier daily cap.
 perform pg_advisory_xact_lock(20201202,20);
 if (select count(*) from sm_campaign_v20.leads where created_at>=date_trunc('day',now()))>=500 then return jsonb_build_object('ok',false,'code','RATE_LIMIT');end if;
 ph:=encode(extensions.digest(phone,'sha256'),'hex');
 insert into sm_campaign_v20.leads(phone,phone_hash,pack_kg,lang,source,campaign,receipt_hash,profile,consent_version) values(phone,ph,kg,lng,src,camp,encode(extensions.digest(receipt,'sha256'),'hex'),profile_data,case when profile_data is null then 'SM-WAITLIST-2026-12-02' else payload->>'consent_version' end) on conflict(phone_hash) do nothing returning id into new_id;
 return jsonb_build_object('ok',true,'new_registration',new_id is not null);
end $function$;
