-- Super Mango private harvest concierge planning engine; no dispatch, no new public API.
create schema sm_harvest_v1;
revoke all on schema sm_harvest_v1 from public,anon,authenticated,service_role;
create table sm_harvest_v1.calendar (
 season integer not null check(season between 2027 and 2100),
 item_code text not null check(item_code in ('green_sweet','green_sour','gobindobhog','gopalbhog','himsagar','langra','haribhanga','amrapali','fazli','bari4','gourmati','ashwina','nak_fozli','banana_mango')),
 label_bn text not null,
 label_en text not null,
 planned_window text,
 harvest_on date,
 harvest_verified_at timestamptz,
 harvest_evidence text,
 sale_on date,
 sale_ready boolean not null default false,
 sale_evidence text,
 primary key(season,item_code),
 check(harvest_on is null or extract(year from harvest_on)=season),
 check(harvest_verified_at is null or (harvest_on is not null and nullif(trim(harvest_evidence),'') is not null)),
 check(not sale_ready or (harvest_verified_at is not null and sale_on is not null and sale_on>=harvest_on and extract(year from sale_on)=season and nullif(trim(sale_evidence),'') is not null))
);
create table sm_harvest_v1.media (
 id uuid primary key default gen_random_uuid(),
 season integer not null check(season between 2027 and 2100),
 item_code text not null check(item_code in ('welcome','green_sweet','green_sour','gobindobhog','gopalbhog','himsagar','langra','haribhanga','amrapali','fazli','bari4','gourmati','ashwina','nak_fozli','banana_mango')),
 stage text not null check(stage in ('welcome','d15','d7','d1','sale')),
 lang text not null check(lang in ('bn','en')),
 version integer not null check(version>0),
 drive_file_id text not null check(drive_file_id ~ '^[A-Za-z0-9_-]{10,150}$'),
 mime_type text not null check(mime_type in ('image/jpeg','image/png','image/webp','video/mp4')),
 approved_at timestamptz,
 approval_evidence text,
 revoked_at timestamptz,
 unique(season,item_code,stage,lang,version),
 check((item_code='welcome')=(stage='welcome')),
 check(approved_at is null or nullif(trim(approval_evidence),'') is not null)
);
alter table sm_harvest_v1.calendar enable row level security;
alter table sm_harvest_v1.media enable row level security;
revoke all on all tables in schema sm_harvest_v1 from public,anon,authenticated,service_role;
insert into sm_harvest_v1.calendar(season,item_code,label_bn,label_en,planned_window) values
(2027,'green_sweet','মিষ্টি কাঁচা আম','Sweet green mango','March–April (planning only)'),
(2027,'green_sour','টক কাঁচা আম','Sour green mango','March–April (planning only)'),
(2027,'gobindobhog','গোবিন্দভোগ','Gobindobhog','May'),
(2027,'gopalbhog','গোপালভোগ','Gopalbhog','May'),
(2027,'himsagar','হিমসাগর','Himsagar','May–June'),
(2027,'langra','ল্যাংড়া','Langra','May–June'),
(2027,'haribhanga','হাঁড়িভাঙ্গা','Haribhanga','June'),
(2027,'amrapali','আম্রপালি','Amrapali','June'),
(2027,'fazli','ফজলি','Fazli','June'),
(2027,'bari4','বারি আম-৪','BARI-4','July'),
(2027,'gourmati','গৌড়মতি','Gourmati','July'),
(2027,'ashwina','আশ্বিনা','Ashwina','July'),
(2027,'nak_fozli','নাক ফজলি','Nak-Fozli',null),
(2027,'banana_mango','বানানা আম','Banana Mango',null);
create function sm_harvest_v1.matches(p jsonb,item text) returns boolean
language sql immutable security invoker set search_path='' as $f$
select coalesce(case when item in ('green_sweet','green_sour') then
 jsonb_typeof(p->'preferences')='array' and (p->'preferences') ? item
 when item in ('gobindobhog','gopalbhog','himsagar','langra','haribhanga','amrapali','fazli','bari4','gourmati','ashwina','nak_fozli','banana_mango') then
 jsonb_typeof(p->'preferences')='array' and (p->'preferences') ? 'ripe' and jsonb_typeof(p->'varieties')='array' and (p->'varieties') ? item
 else false end,false);
$f$;
create function sm_harvest_v1.stages(harvest date,verified boolean,sale date,ready boolean,registered date,as_of date)
returns table(stage text,due_on date)
language sql immutable security invoker set search_path='' as $f$
select v.stage,v.due_on from (values
 ('d15'::text,harvest-15),('d7',harvest-7),('d1',harvest-1),
 ('sale',case when ready and sale>=harvest then sale end)
) v(stage,due_on)
where verified is true and harvest is not null and registered is not null and as_of is not null
and v.due_on>=greatest(registered,as_of);
$f$;
revoke all on all functions in schema sm_harvest_v1 from public,anon,authenticated,service_role;
create view sm_harvest_v1.preview with (security_invoker=true) as
with eligible as (
 select l.id,l.profile,l.lang,(l.created_at at time zone 'Asia/Dhaka')::date as registered_on,l.state,l.sheet_synced_revision=l.sync_revision as synced
 from sm_campaign_v20.leads l
 where l.state in ('unverified','qualified') and l.withdrawn_at is null and l.phone is not null and l.profile is not null
 and l.consent_version in ('SM-WAITLIST-V3-2026-12-07','SM-WAITLIST-V4-2026-12-07')
 and l.profile->>'contact_channel' in ('phone','whatsapp')
), candidates as (
 select e.id as lead_id,2027 as season,'welcome'::text as item_code,'welcome'::text as stage,e.registered_on as due_on,e.lang,e.profile->>'contact_channel' as channel,e.state,e.synced
 from eligible e
 union all
 select e.id,c.season,c.item_code,s.stage,s.due_on,e.lang,e.profile->>'contact_channel',e.state,e.synced
 from eligible e join sm_harvest_v1.calendar c on sm_harvest_v1.matches(e.profile,c.item_code)
 cross join lateral sm_harvest_v1.stages(c.harvest_on,c.harvest_verified_at is not null,c.sale_on,c.sale_ready,e.registered_on,(now() at time zone 'Asia/Dhaka')::date) s
)
select x.lead_id,x.season,x.item_code,x.stage,x.due_on,x.lang,x.channel,
 case when x.stage='welcome' and x.due_on<(now() at time zone 'Asia/Dhaka')::date then 'held_past_welcome_review'
 when x.state<>'qualified' then 'held_contact_unverified'
 when not x.synced then 'held_sheet_sync'
 when x.stage<>'welcome' and m.id is null then 'held_media_unapproved'
 else 'held_dispatch_not_enabled' end as hold_reason,
 m.id as approved_media_id,
 false as dispatch_enabled
from candidates x left join lateral (
 select id from sm_harvest_v1.media m
 where m.season=x.season and m.item_code=x.item_code and m.stage=x.stage and m.lang=x.lang
 and m.approved_at is not null and m.revoked_at is null
 order by m.version desc limit 1
) m on true;
create view sm_harvest_v1.daily_preview with (security_invoker=true) as
select lead_id,due_on,channel,jsonb_agg(jsonb_build_object('season',season,'item_code',item_code,'stage',stage,'hold_reason',hold_reason,'approved_media_id',approved_media_id) order by season,item_code,stage) as items,
count(*) as item_count,false as dispatch_enabled
from sm_harvest_v1.preview group by lead_id,due_on,channel;
revoke all on all tables in schema sm_harvest_v1 from public,anon,authenticated,service_role;
comment on schema sm_harvest_v1 is 'Private planning-only harvest concierge. No sender, cron, or API privileges. Views are live candidate previews, not a send ledger.';
