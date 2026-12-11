alter table sm_live_crm_v22.thread_contact_details add column revision integer not null default 1 check(revision>0);
create table sm_live_crm_v22.thread_contact_history(thread_id uuid not null references sm_live_crm_v22.threads(id),revision integer not null,previous_record jsonb not null,archived_at timestamptz not null default now(),primary key(thread_id,revision));
alter table sm_live_crm_v22.thread_contact_history enable row level security;
revoke all on sm_live_crm_v22.thread_contact_history from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.sm_inbox_context_v1(p_op text, p_thread uuid, p jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a uuid:=auth.uid();sid text:=auth.jwt()->>'session_id';t sm_live_crm_v22.threads%rowtype;cls text;ph text;em text;ad text;proof text;ct jsonb;history jsonb;num bigint;rev integer;prior sm_live_crm_v22.thread_contact_details%rowtype;
begin
 if a is null or sid is null or sid !~ '^[0-9a-fA-F-]{36}$' or not sm_live_crm_v22.reply_actor(a,sid::uuid) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if p_thread is null or jsonb_typeof(p) is distinct from 'object' or length(p::text)>2500 then raise exception 'INVALID_CONTEXT_REQUEST';end if;
 select * into t from sm_live_crm_v22.threads where id=p_thread;
 if not found then raise exception 'THREAD_NOT_FOUND';end if;
 select classification into cls from sm_live_crm_v22.thread_profiles where thread_id=p_thread;
 if p_op='provider_ref' then
   if t.channel<>'messenger' or coalesce(cls,'unclassified') not in ('live','unclassified') then raise exception 'PROFILE_LOOKUP_NOT_ALLOWED';end if;
   return jsonb_build_object('thread_id',t.id,'account_ref',t.account_ref,'sender_ref',t.sender_ref);
 elsif p_op='read' then
   select jsonb_build_object('phone',phone,'email',email,'address',address,'source','owner_confirmed','updated_at',updated_at,'revision',revision) into ct from sm_live_crm_v22.thread_contact_details where thread_id=t.id;
   select count(*) into num from (select id from sm_live_crm_v22.messages where thread_id=t.id union all select request_id from sm_live_crm_v22.reply_ledger where thread_id=t.id and state='accepted') z;
   select coalesce(jsonb_agg(to_jsonb(z) order by occurred_at,event_id),'[]'::jsonb) into history from (
    select * from (select m.id::text event_id,'incoming'::text direction,m.occurred_at,m.kind,m.body,'received'::text state from sm_live_crm_v22.messages m where m.thread_id=t.id
      union all select r.request_id::text,'outgoing',coalesce(r.finished_at,r.created_at),'text',r.body,'accepted' from sm_live_crm_v22.reply_ledger r where r.thread_id=t.id and r.state='accepted') v order by occurred_at desc,event_id desc limit 200) z;
   return jsonb_build_object('thread_id',t.id,'channel',t.channel,'contact',coalesce(ct,'{}'::jsonb),'timeline',history,'total',num,'consent_status','UNVERIFIED','dispatch_enabled',false);
 elsif p_op='save_contact' then
   if coalesce(cls,'unclassified')<>'live' then raise exception 'LIVE_CLASSIFICATION_REQUIRED';end if;
   if (select count(*) from jsonb_object_keys(p))<>5 or not(p ?& array['phone','email','address','evidence','expected_revision']) or jsonb_typeof(p->'expected_revision') is distinct from 'number' or (p->>'expected_revision') !~ '^[0-9]{1,9}$' or jsonb_typeof(p->'evidence') is distinct from 'string' or exists(select 1 from jsonb_each(p) k where k.key in ('phone','email','address') and jsonb_typeof(k.value) not in ('string','null')) then raise exception 'INVALID_CONTACT';end if;
   ph:=nullif(trim(p->>'phone'),'');em:=nullif(trim(p->>'email'),'');ad:=nullif(trim(p->>'address'),'');proof:=trim(p->>'evidence');
   if ph is not null then ph:=sm_customer360_v1.normalize_phone(ph);if ph is null or ph !~ '^\+8801[3-9][0-9]{8}$' then raise exception 'PHONE_FORMAT_REVIEW';end if;end if;
   if proof is null or length(proof) not between 1 and 500 or (em is not null and (length(em)>254 or em !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) or (ad is not null and (length(ad)>300 or ad ~ '[[:cntrl:]]')) then raise exception 'INVALID_CONTACT';end if;
   perform 1 from sm_live_crm_v22.threads where id=t.id for update;
   select classification into cls from sm_live_crm_v22.thread_profiles where thread_id=t.id;
   if cls is distinct from 'live' then raise exception 'LIVE_CLASSIFICATION_REQUIRED';end if;
   select * into prior from sm_live_crm_v22.thread_contact_details where thread_id=t.id for update;
   rev:=coalesce(prior.revision,0);
   if rev<>(p->>'expected_revision')::integer then raise exception 'CONTACT_CHANGED_REFRESH';end if;
   if rev>0 then
     insert into sm_live_crm_v22.thread_contact_history(thread_id,revision,previous_record) values(t.id,rev,to_jsonb(prior));
   end if;
   insert into sm_live_crm_v22.thread_contact_details(thread_id,phone,email,address,evidence,updated_by,revision) values(t.id,ph,em,ad,proof,a,rev+1)
   on conflict(thread_id) do update set phone=excluded.phone,email=excluded.email,address=excluded.address,evidence=excluded.evidence,updated_by=excluded.updated_by,updated_at=now(),revision=excluded.revision;
   return jsonb_build_object('ok',true,'thread_id',t.id,'dispatch_enabled',false);
 else raise exception 'INVALID_CONTEXT_OPERATION';end if;
end $function$
;
create or replace view sm_customer360_v1.sources as  SELECT 'meta:'::text || m.id AS source_key,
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
    c.phone AS phone,
    c.email AS email,
        CASE
            WHEN p.name_source = 'owner_confirmed'::text THEN 'name_reviewed'::text
            ELSE 'reported'::text
        END AS identity_status,
    jsonb_build_object('classification', p.classification, 'name_source', p.name_source, 'needs_reply', t.needs_reply, 'unread', t.unread, 'address_reported', c.address, 'contact_source', CASE WHEN c.thread_id IS NOT NULL THEN 'owner_confirmed' ELSE 'unverified' END) AS profile,
    'conversation'::text AS stage
   FROM sm_live_crm_v22.threads t
     JOIN sm_live_crm_v22.thread_profiles p ON p.thread_id = t.id
     LEFT JOIN sm_live_crm_v22.thread_contact_details c ON c.thread_id = t.id
  WHERE p.classification = 'live'::text;
