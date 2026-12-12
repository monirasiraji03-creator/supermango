
alter table sm_live_crm_v22.thread_profiles drop constraint thread_profiles_name_source_check;
alter table sm_live_crm_v22.thread_profiles add constraint thread_profiles_name_source_check check(name_source in ('unknown','owner_confirmed','meta_reported'));
create table sm_live_crm_v22.auto_sync_v1(thread_id uuid primary key references sm_live_crm_v22.threads(id),conversation_ref text,checked_at timestamptz not null default now(),status text not null,provider_name text,history_complete boolean not null default false);
create table sm_live_crm_v22.auto_sync_run_v1(singleton boolean primary key check(singleton),run_id uuid,started_at timestamptz,finished_at timestamptz,result jsonb not null default '{}'::jsonb);
insert into sm_live_crm_v22.auto_sync_run_v1(singleton) values(true);
create table sm_live_crm_v22.provider_replies_v1(id uuid primary key default gen_random_uuid(),thread_id uuid not null references sm_live_crm_v22.threads(id),provider_event text not null check(length(provider_event) between 1 and 512),occurred_at timestamptz not null,body text not null check(length(body)<=4000),unique(thread_id,provider_event));
alter table sm_live_crm_v22.auto_sync_v1 enable row level security;
alter table sm_live_crm_v22.auto_sync_run_v1 enable row level security;
alter table sm_live_crm_v22.provider_replies_v1 enable row level security;
revoke all on sm_live_crm_v22.auto_sync_v1,sm_live_crm_v22.auto_sync_run_v1,sm_live_crm_v22.provider_replies_v1 from public,anon,authenticated;
create view sm_live_crm_v22.intent_v1 as
select t.id thread_id,
coalesce(bool_or(m.body ~* '(ব্যানানা|বানানা|বেনানা|banana)'),false) banana_interest,
coalesce(bool_or(m.body ~* '(দাম|কত টাকা|কেজি|price|cost)'),false) price_inquiry,
coalesce(bool_or(m.body ~* '(কিনব|কিনবো|নিব|নেব|নেবো|অর্ডার|order|buy)'),false) purchase_intent,
coalesce(bool_or(m.body ~* '(কাঁচা|কাচা|টক|green mango)'),false) green_interest,
coalesce(bool_or(m.body ~* '(পাকা|ripe)'),false) ripe_interest,
case when coalesce(bool_or(m.body ~* '(কিনব|কিনবো|নিব|নেব|নেবো|অর্ডার|order|buy)'),false) then 'purchase_inquiry' when coalesce(bool_or(m.body ~* '(দাম|কত টাকা|কেজি|price|cost)'),false) then 'price_inquiry' else 'conversation' end inferred_stage
from sm_live_crm_v22.threads t left join sm_live_crm_v22.messages m on m.thread_id=t.id and m.kind='text' and m.occurred_at>=now()-interval '90 days' where t.channel='messenger' group by t.id;
revoke all on sm_live_crm_v22.intent_v1 from public,anon,authenticated;
do $$ begin if exists(select 1 from vault.secrets where name='sm_messenger_auto_cron_v1') then raise exception 'KEY_EXISTS';end if;perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'sm_messenger_auto_cron_v1','Messenger sync scheduler');end $$;
create function public.sm_messenger_auto_worker_v1(p_op text,p_key text,p_run uuid default null,p_data jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare k text;s sm_live_crm_v22.auto_sync_run_v1%rowtype;tr sm_live_crm_v22.threads%rowtype;pr sm_live_crm_v22.thread_profiles%rowtype;nm text;cv text;st text;msg jsonb;ev text;b text;tm timestamptz;dir text;ni int:=0;no int:=0;dup int:=0;amb int:=0;changed int:=0;rid uuid;rows jsonb;
begin
if auth.role() is distinct from 'service_role' or p_key is null or p_key !~ '^[a-f0-9]{64}$' then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
select decrypted_secret into k from vault.decrypted_secrets where name='sm_messenger_auto_cron_v1';
if k is null or extensions.digest(k,'sha256')<>extensions.digest(p_key,'sha256') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
select * into s from sm_live_crm_v22.auto_sync_run_v1 where singleton for update;
if p_op='claim' then
if s.started_at>now()-interval '3 minutes' then return jsonb_build_object('busy',true);end if;
rid:=gen_random_uuid();update sm_live_crm_v22.auto_sync_run_v1 set run_id=rid,started_at=now() where singleton;
select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into rows from (select t.id,t.sender_ref,t.account_ref from sm_live_crm_v22.threads t left join sm_live_crm_v22.thread_profiles p on p.thread_id=t.id left join sm_live_crm_v22.auto_sync_v1 a on a.thread_id=t.id where t.channel='messenger' and t.last_inbound>=now()-interval '90 days' and coalesce(p.classification,'unclassified') not in ('owner_test','validation_test') order by a.checked_at nulls first,t.last_inbound desc limit 10)x;
return jsonb_build_object('run_id',rid,'threads',rows);
end if;
if s.run_id is distinct from p_run or p_run is null or s.started_at<now()-interval '3 minutes' or s.finished_at>=s.started_at then raise exception 'STALE_RUN';end if;
if p_op='finish' then
if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text)>4000 then raise exception 'INVALID_RESULT';end if;
update sm_live_crm_v22.auto_sync_run_v1 set finished_at=now(),result=p_data where singleton;return jsonb_build_object('ok',true);
elsif p_op<>'sync' then raise exception 'INVALID_OP';end if;
if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text)>300000 then raise exception 'INVALID_DATA';end if;
select * into tr from sm_live_crm_v22.threads where id=(p_data->>'thread_id')::uuid for update;
if not found or tr.channel<>'messenger' or tr.account_ref is distinct from p_data->>'page' or tr.sender_ref is distinct from p_data->>'sender' then raise exception 'THREAD_SCOPE_MISMATCH';end if;
select * into pr from sm_live_crm_v22.thread_profiles where thread_id=tr.id;
if pr.classification in ('owner_test','validation_test') then return jsonb_build_object('test_skipped',true);end if;
nm:=nullif(btrim(p_data->>'name'),'');cv:=p_data->>'conversation_ref';st:=p_data->>'status';
if nm is null or length(nm)>150 or nm~'[[:cntrl:]]' or cv is null or cv !~ '^t_[0-9]{1,30}$' or st is null or st not in ('complete','partial','history_unavailable') or jsonb_typeof(p_data->'messages') is distinct from 'array' or jsonb_array_length(p_data->'messages')>50 then raise exception 'INVALID_PROVIDER_DATA';end if;
if pr.thread_id is null then
insert into sm_live_crm_v22.thread_profiles(thread_id,display_name,name_source,classification,evidence) values(tr.id,nm,'meta_reported','live','Automatic exact Page and sender match; Meta-reported name; consent unverified');changed:=1;
elsif pr.name_source='meta_reported' and pr.display_name is distinct from nm then st:='partial';end if;
for msg in select value from jsonb_array_elements(p_data->'messages') loop
ev:=msg->>'id';b:=msg->>'body';tm:=(msg->>'at')::timestamptz;dir:=msg->>'direction';
if ev is null or length(ev)>512 or ev !~ '^m_[A-Za-z0-9_=-]+$' or b is null or length(b)>4000 or tm is null or tm>now()+interval '5 minutes' or dir is null or dir not in ('incoming','outgoing') then raise exception 'INVALID_MESSAGE';end if;
if exists(select 1 from sm_live_crm_v22.messages m where m.channel='messenger' and m.account_ref=tr.account_ref and m.provider_event=ev) or exists(select 1 from sm_live_crm_v22.reply_ledger r where r.thread_id=tr.id and r.provider_message_id=ev) or exists(select 1 from sm_live_crm_v22.provider_replies_v1 r where r.thread_id=tr.id and r.provider_event=ev) then dup:=dup+1;continue;end if;
if dir='incoming' then
if exists(select 1 from sm_live_crm_v22.messages m where m.thread_id=tr.id and m.body=b and abs(extract(epoch from m.occurred_at-tm))<=2) then amb:=amb+1;continue;end if;
insert into sm_live_crm_v22.messages(thread_id,channel,account_ref,provider_event,kind,body,occurred_at) values(tr.id,tr.channel,tr.account_ref,ev,'text',b,tm) on conflict(channel,account_ref,provider_event) do nothing;
if found then ni:=ni+1;update sm_live_crm_v22.threads set last_inbound=greatest(last_inbound,tm),unread=case when tm>last_inbound then true else unread end,needs_reply=case when tm>last_inbound then true else needs_reply end where id=tr.id;end if;
else
if exists(select 1 from sm_live_crm_v22.reply_ledger r where r.thread_id=tr.id and r.body=b and abs(extract(epoch from coalesce(r.finished_at,r.created_at)-tm))<=30) then amb:=amb+1;continue;end if;
insert into sm_live_crm_v22.provider_replies_v1(thread_id,provider_event,occurred_at,body) values(tr.id,ev,tm,b) on conflict(thread_id,provider_event) do nothing;if found then no:=no+1;end if;
end if;
end loop;
insert into sm_live_crm_v22.auto_sync_v1(thread_id,conversation_ref,status,provider_name,history_complete) values(tr.id,cv,st,nm,st='complete' and amb=0) on conflict(thread_id) do update set conversation_ref=excluded.conversation_ref,status=excluded.status,provider_name=excluded.provider_name,history_complete=excluded.history_complete,checked_at=now();
return jsonb_build_object('names',changed,'inbound',ni,'outbound',no,'duplicates',dup,'ambiguous',amb,'status',st);
end $$;
revoke all on function public.sm_messenger_auto_worker_v1(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.sm_messenger_auto_worker_v1(text,text,uuid,jsonb) to service_role;

