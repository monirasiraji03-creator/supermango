-- CRM-08 additive private provider identity foundation. No channels activated.
create table sm_customer360_v1.social_accounts (
 id uuid primary key default gen_random_uuid(), platform text not null check(platform in ('facebook','instagram')),
 provider_account_id text not null check(length(trim(provider_account_id)) between 1 and 160),
 label text not null check(length(trim(label)) between 1 and 100), enabled boolean not null default false,
 verified_at timestamptz, verification_evidence text, created_at timestamptz not null default now(),
 unique(platform,provider_account_id), unique(id,platform),
 check(not enabled or (verified_at is not null and length(trim(coalesce(verification_evidence,''))) between 12 and 500))
);
create table sm_customer360_v1.social_identities (
 id uuid primary key default gen_random_uuid(), account_id uuid not null, platform text not null,
 source text not null check(source in ('instagram_dm','facebook_comment','instagram_comment')),
 provider_user_id text not null check(length(trim(provider_user_id)) between 1 and 160),
 display_name text check(length(display_name)<=200),
 classification text not null default 'unclassified' check(classification in ('unclassified','live','owner_test','validation_test')),
 verification_evidence text, first_seen timestamptz not null default now(), last_seen timestamptz not null default now(),
 foreign key(account_id,platform) references sm_customer360_v1.social_accounts(id,platform),
 unique(account_id,source,provider_user_id),unique(id,account_id,source),
 check((platform='facebook' and source='facebook_comment') or (platform='instagram' and source in ('instagram_dm','instagram_comment'))),
 check(last_seen>=first_seen), check(classification<>'live' or length(trim(coalesce(verification_evidence,''))) between 12 and 500)
);
create table sm_customer360_v1.social_interactions (
 id uuid primary key default gen_random_uuid(), identity_id uuid not null,account_id uuid not null,source text not null,
 provider_object_id text not null check(length(trim(provider_object_id)) between 1 and 200),
 parent_object_id text check(length(parent_object_id)<=200), kind text not null check(kind in ('message','comment')),
 origin text not null default 'unknown' check(origin in ('organic','paid','unknown')), ad_reference text check(length(ad_reference)<=200),
 attribution_evidence text, state text not null default 'active' check(state in ('active','edited','deleted')),
 occurred_at timestamptz not null,observed_at timestamptz not null default now(),
 foreign key(identity_id,account_id,source) references sm_customer360_v1.social_identities(id,account_id,source),
 unique(account_id,source,provider_object_id),
 check((source='instagram_dm' and kind='message') or (source in ('facebook_comment','instagram_comment') and kind='comment')),
 check(origin='unknown' or length(trim(coalesce(attribution_evidence,''))) between 12 and 500),check(ad_reference is null or origin='paid')
);
create index sm_social_interaction_identity_idx on sm_customer360_v1.social_interactions(identity_id);
alter table sm_customer360_v1.social_accounts enable row level security;
alter table sm_customer360_v1.social_identities enable row level security;
alter table sm_customer360_v1.social_interactions enable row level security;
revoke all on sm_customer360_v1.social_accounts,sm_customer360_v1.social_identities,sm_customer360_v1.social_interactions from public,anon,authenticated,service_role;
create or replace view sm_customer360_v1.sources as
SELECT 'meta:'::text || m.id AS source_key,
    'meta'::text AS source,
    m.submitted_at AS occurred_at,
    NULLIF(TRIM(BOTH FROM m.name), ''::text) AS name,
    sm_customer360_v1.normalize_phone(m.phone) AS phone,
    NULLIF(TRIM(BOTH FROM m.email), ''::text) AS email,
    'reported'::text AS identity_status,
    COALESCE(m.provider_profile, '{}'::jsonb) || COALESCE(m.csv_profile, '{}'::jsonb) AS profile,
    'new'::text AS stage
   FROM sm_campaign_v20.meta_ad_leads m
UNION ALL
 SELECT 'priority:'::text || l.id AS source_key,
    'priority'::text AS source,
    l.created_at AS occurred_at,
    NULLIF(TRIM(BOTH FROM l.profile ->> 'customer_name'::text), ''::text) AS name,
    sm_customer360_v1.normalize_phone(l.phone) AS phone,
    NULL::text AS email,
    'reported'::text AS identity_status,
    COALESCE(l.profile, '{}'::jsonb) AS profile,
    l.state AS stage
   FROM sm_campaign_v20.leads l
  WHERE l.withdrawn_at IS NULL AND l.state <> 'withdrawn'::text
UNION ALL
 SELECT 'thread:'::text || t.id AS source_key,
    t.channel AS source,
    t.last_inbound AS occurred_at,
    NULLIF(TRIM(BOTH FROM p.display_name), ''::text) AS name,
    c.phone,
    c.email,
        CASE
            WHEN p.name_source = 'owner_confirmed'::text THEN 'name_reviewed'::text
            ELSE 'reported'::text
        END AS identity_status,
    jsonb_build_object('classification', p.classification, 'name_source', p.name_source, 'needs_reply', t.needs_reply, 'unread', t.unread, 'address_reported', c.address, 'contact_source',
        CASE
            WHEN c.thread_id IS NOT NULL THEN 'owner_confirmed'::text
            ELSE 'unverified'::text
        END) || jsonb_build_object('intelligence', COALESCE(to_jsonb(i.*) - 'thread_id'::text, '{}'::jsonb)) AS profile,
    'conversation'::text AS stage
   FROM sm_live_crm_v22.threads t
     JOIN sm_live_crm_v22.thread_profiles p ON p.thread_id = t.id
     LEFT JOIN sm_live_crm_v22.thread_contact_details c ON c.thread_id = t.id
     LEFT JOIN sm_live_crm_v22.intent_v1 i ON i.thread_id = t.id
  WHERE p.classification = 'live'::text
union all
select 'social:'||i.id::text,i.source,i.last_seen,nullif(trim(i.display_name),''),null::text,null::text,'provider_reviewed'::text,
jsonb_build_object('classification',i.classification,'platform',i.platform,'account_label',a.label,'consent_status','not_granted','identity_namespace',i.source,'interaction_count',(select count(*) from sm_customer360_v1.social_interactions e where e.identity_id=i.id and e.state<>'deleted')),
'conversation'::text
from sm_customer360_v1.social_identities i join sm_customer360_v1.social_accounts a on a.id=i.account_id where a.enabled and i.classification='live';
revoke all on sm_customer360_v1.sources from public,anon,authenticated,service_role;
