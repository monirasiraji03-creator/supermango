create table sm_live_crm_v22.wa_source_exclusions_v1 (thread_id uuid primary key references sm_live_crm_v22.threads(id), reason text not null check (reason in ('owner_qa','validation_qa')), recorded_at timestamptz not null default now());
alter table sm_live_crm_v22.wa_source_exclusions_v1 enable row level security;
revoke all on sm_live_crm_v22.wa_source_exclusions_v1 from public,anon,authenticated,service_role;
create function sm_live_crm_v22.wa_source_parse_v1(p_body text) returns text language sql immutable security invoker set search_path='' as $$
 select case when (select count(*) from pg_catalog.regexp_matches(coalesce(p_body,''),'ref[[:space:]]*:','gi'))=1 then upper((pg_catalog.regexp_match(coalesce(p_body,''),'(^|[[:space:]])ref[[:space:]]*:[[:space:]]*(SM-FB-ORGANIC|SM-FB-ENGAGEMENT|SM-WEBSITE|SM-PRIORITY-CLUB|SM-WA-COMMUNITY)[[:space:]]*$','i'))[2]) else null end
$$;
revoke all on function sm_live_crm_v22.wa_source_parse_v1(text) from public,anon,authenticated,service_role;
create function sm_live_crm_v22.wa_source_report_internal_v1() returns jsonb language sql stable security invoker set search_path='' as $$
 with threads as (
 select t.id,coalesce(p.classification,'unclassified') classification,(e.thread_id is not null or coalesce(p.classification,'unclassified') in ('owner_test','validation_test')) qa,coalesce(f.source,'unknown') source
 from sm_live_crm_v22.threads t left join sm_live_crm_v22.thread_profiles p on p.thread_id=t.id left join sm_live_crm_v22.wa_source_exclusions_v1 e on e.thread_id=t.id
 left join lateral (select sm_live_crm_v22.wa_source_parse_v1(m.body) source from sm_live_crm_v22.messages m where m.thread_id=t.id and m.channel='whatsapp' and m.account_ref=t.account_ref and m.kind='text' and sm_live_crm_v22.wa_source_parse_v1(m.body) is not null order by m.occurred_at,m.received_at,m.id limit 1) f on true
 where t.channel='whatsapp' and exists(select 1 from sm_live_crm_v22.messages m where m.thread_id=t.id and m.channel='whatsapp' and m.account_ref=t.account_ref)
 ), sources as (
 select v.source,v.ord,count(t.id) filter(where not t.qa) conversations,count(t.id) filter(where t.qa) qa_conversations,count(t.id) filter(where not t.qa and t.classification='live') classified_live,count(t.id) filter(where not t.qa and t.classification<>'live') unclassified
 from (values ('SM-FB-ORGANIC',1),('SM-FB-ENGAGEMENT',2),('SM-WEBSITE',3),('SM-PRIORITY-CLUB',4),('SM-WA-COMMUNITY',5),('unknown',6)) v(source,ord) left join threads t on t.source=v.source group by v.source,v.ord
 ) select jsonb_build_object('version','wa-source-v1','as_of',now(),'sources',(select jsonb_agg(to_jsonb(s)-'ord' order by s.ord) from sources s),'conversations',(select count(*) from threads where not qa),'qa_conversations',(select count(*) from threads where qa),'qualified_leads',null,'conversion',null,'revenue',null,'method','first recognized inbound reference; editable message label, not verified click attribution; one thread once; all retained messages')
$$;
revoke all on function sm_live_crm_v22.wa_source_report_internal_v1() from public,anon,authenticated,service_role;
create function public.sm_wa_source_report_v1() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if a is null or sid is null or sid !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' or not sm_live_crm_v22.reply_actor(a,sid::uuid) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 return sm_live_crm_v22.wa_source_report_internal_v1();
end $$;
revoke all on function public.sm_wa_source_report_v1() from public,anon,authenticated,service_role;
grant execute on function public.sm_wa_source_report_v1() to authenticated;
