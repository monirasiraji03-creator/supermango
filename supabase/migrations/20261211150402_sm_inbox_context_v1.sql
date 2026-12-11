create table sm_live_crm_v22.thread_contact_details(
 thread_id uuid primary key references sm_live_crm_v22.threads(id),
 phone text check(phone is null or phone ~ '^\+8801[3-9][0-9]{8}$'),
 email text check(email is null or (length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
 address text check(address is null or (length(address)<=300 and address !~ '[[:cntrl:]]')),
 evidence text not null check(length(evidence) between 1 and 500),
 updated_by uuid not null,updated_at timestamptz not null default now()
);
alter table sm_live_crm_v22.thread_contact_details enable row level security;
revoke all on sm_live_crm_v22.thread_contact_details from public,anon,authenticated;
create or replace function public.sm_inbox_context_v1(p_op text,p_thread uuid,p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid();sid text:=auth.jwt()->>'session_id';t sm_live_crm_v22.threads%rowtype;cls text;ph text;em text;ad text;proof text;ct jsonb;history jsonb;num bigint;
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
   select jsonb_build_object('phone',phone,'email',email,'address',address,'source','owner_confirmed','updated_at',updated_at) into ct from sm_live_crm_v22.thread_contact_details where thread_id=t.id;
   select count(*) into num from (select id from sm_live_crm_v22.messages where thread_id=t.id union all select request_id from sm_live_crm_v22.reply_ledger where thread_id=t.id and state='accepted') z;
   select coalesce(jsonb_agg(to_jsonb(z) order by occurred_at,event_id),'[]'::jsonb) into history from (
    select * from (select m.id::text event_id,'incoming'::text direction,m.occurred_at,m.kind,m.body,'received'::text state from sm_live_crm_v22.messages m where m.thread_id=t.id
      union all select r.request_id::text,'outgoing',coalesce(r.finished_at,r.created_at),'text',r.body,'accepted' from sm_live_crm_v22.reply_ledger r where r.thread_id=t.id and r.state='accepted') v order by occurred_at desc,event_id desc limit 200) z;
   return jsonb_build_object('thread_id',t.id,'channel',t.channel,'contact',coalesce(ct,'{}'::jsonb),'timeline',history,'total',num,'consent_status','UNVERIFIED','dispatch_enabled',false);
 elsif p_op='save_contact' then
   if coalesce(cls,'unclassified')<>'live' then raise exception 'LIVE_CLASSIFICATION_REQUIRED';end if;
   if (select count(*) from jsonb_object_keys(p))<>4 or not(p ?& array['phone','email','address','evidence']) or jsonb_typeof(p->'evidence') is distinct from 'string' or exists(select 1 from jsonb_each(p) k where k.key in ('phone','email','address') and jsonb_typeof(k.value) not in ('string','null')) then raise exception 'INVALID_CONTACT';end if;
   ph:=nullif(trim(p->>'phone'),'');em:=nullif(trim(p->>'email'),'');ad:=nullif(trim(p->>'address'),'');proof:=trim(p->>'evidence');
   if ph is not null then ph:=sm_customer360_v1.normalize_phone(ph);if ph is null or ph !~ '^\+8801[3-9][0-9]{8}$' then raise exception 'PHONE_FORMAT_REVIEW';end if;end if;
   if proof is null or length(proof) not between 1 and 500 or (em is not null and (length(em)>254 or em !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) or (ad is not null and (length(ad)>300 or ad ~ '[[:cntrl:]]')) then raise exception 'INVALID_CONTACT';end if;
   if exists(select 1 from sm_live_crm_v22.thread_contact_details where thread_id=t.id) then
    raise exception 'CONTACT_ALREADY_SAVED_REVIEW_REQUIRED';
   end if;
   insert into sm_live_crm_v22.thread_contact_details(thread_id,phone,email,address,evidence,updated_by) values(t.id,ph,em,ad,proof,a);
   return jsonb_build_object('ok',true,'thread_id',t.id,'dispatch_enabled',false);
 else raise exception 'INVALID_CONTEXT_OPERATION';end if;
end $$;
revoke all on function public.sm_inbox_context_v1(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.sm_inbox_context_v1(text,uuid,jsonb) to authenticated;
