alter table sm_campaign_v20.meta_ad_leads add column if not exists provider_profile jsonb;
create or replace function public.sm_meta_leads_ingest_v1(p_rows jsonb) returns jsonb language plpgsql security definer set search_path='' as $f$
declare added integer;
begin
 if p_rows is null or jsonb_typeof(p_rows)<>'array' then raise exception 'INVALID_LEAD_BATCH';end if;
 if jsonb_array_length(p_rows) not between 1 and 20 then raise exception 'INVALID_LEAD_BATCH';end if;
 if exists(select 1 from jsonb_to_recordset(p_rows) as r(id text,page_id text,form_id text,ad_id text,submitted_at timestamptz,name text,phone text,email text,provider_profile jsonb) where id is null or id !~ '^[0-9]{1,30}$' or page_id is null or page_id !~ '^[0-9]{1,30}$' or form_id is null or form_id !~ '^[0-9]{1,30}$' or ad_id is null or ad_id !~ '^[0-9]{1,30}$' or submitted_at is null or length(coalesce(name,''))>150 or length(coalesce(phone,''))>45 or length(coalesce(email,''))>254 or (provider_profile is not null and (jsonb_typeof(provider_profile)<>'object' or length(provider_profile::text)>24000))) then raise exception 'INVALID_LEAD_RECORD';end if;
 insert into sm_campaign_v20.meta_ad_leads(id,page_id,form_id,ad_id,submitted_at,name,phone,email,provider_profile)
 select id,page_id,form_id,ad_id,submitted_at,name,phone,email,case when provider_profile is null then null else provider_profile||jsonb_build_object('followup',jsonb_build_object('status','held_for_owner_review','review_on',((now() at time zone 'Asia/Dhaka')::date+1)::text,'channel_consent','unverified','dispatch_enabled',false,'action','Review imported answers and verify contact permission','harvest_offsets_days',jsonb_build_array(15,7,1,0),'harvest_schedule_status','awaiting_verified_dates_and_consent')) end
 from jsonb_to_recordset(p_rows) as r(id text,page_id text,form_id text,ad_id text,submitted_at timestamptz,name text,phone text,email text,provider_profile jsonb)
 on conflict(id) do nothing;
 get diagnostics added=row_count;
 return jsonb_build_object('accepted',added,'duplicates',jsonb_array_length(p_rows)-added);
end $f$;
create or replace function public.sm_meta_leads_list_v1() returns jsonb language plpgsql security definer set search_path='' as $f$
declare caller uuid:=auth.uid();
begin
 if caller is null or not exists(select 1 from public.sm_members where user_id=caller and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 return jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.submitted_at desc,r.id desc) from (select id,form_id,ad_id,submitted_at,name,phone,email,csv_profile,provider_profile from sm_campaign_v20.meta_ad_leads order by submitted_at desc,id desc limit 100)r),'[]'::jsonb));
end $f$;
create or replace view sm_customer360_v1.sources with (security_invoker=true) as
select 'meta:'||m.id as source_key,'meta'::text as source,m.submitted_at as occurred_at,nullif(trim(m.name),'') as name,sm_customer360_v1.normalize_phone(m.phone) as phone,nullif(trim(m.email),'') as email,'reported'::text as identity_status,coalesce(m.provider_profile,'{}'::jsonb)||coalesce(m.csv_profile,'{}'::jsonb) as profile,'new'::text as stage from sm_campaign_v20.meta_ad_leads m
union all
select 'priority:'||l.id,'priority',l.created_at,nullif(trim(l.profile->>'customer_name'),''),sm_customer360_v1.normalize_phone(l.phone),null::text,'reported',coalesce(l.profile,'{}'::jsonb),l.state from sm_campaign_v20.leads l where l.withdrawn_at is null and l.state<>'withdrawn'
union all
select 'thread:'||t.id,t.channel,t.last_inbound,nullif(trim(p.display_name),''),null::text,null::text,case when p.name_source='verified' then 'name_reviewed' else 'reported' end,jsonb_build_object('classification',p.classification,'name_source',p.name_source,'needs_reply',t.needs_reply,'unread',t.unread),'conversation' from sm_live_crm_v22.threads t join sm_live_crm_v22.thread_profiles p on p.thread_id=t.id where p.classification='live';
revoke all on sm_customer360_v1.sources from public,anon,authenticated;
