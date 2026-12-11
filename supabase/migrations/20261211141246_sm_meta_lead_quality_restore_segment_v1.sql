CREATE OR REPLACE FUNCTION public.sm_meta_lead_quality_v1(p_op text DEFAULT 'report'::text, p_id text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_evidence text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare caller uuid:=auth.uid(); m sm_campaign_v20.meta_ad_leads%rowtype; p jsonb; prev jsonb; q jsonb; old_status text;
begin
 if caller is null or not exists(select 1 from public.sm_members where user_id=caller and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_op='report' then
 return (with base as (select ad_id,coalesce(csv_profile->'lead_quality'->>'status',provider_profile->'lead_quality'->>'status','pending_review') quality from sm_campaign_v20.meta_ad_leads), totals as (select count(*) total,count(*) filter(where quality='owner_confirmed_fake') fake,count(*) filter(where quality='qualified') qualified,count(*) filter(where quality='suspicious_review') suspicious,count(*) filter(where quality not in ('owner_confirmed_fake','qualified','suspicious_review')) pending from base), ads as (select ad_id,count(*) total,count(*) filter(where quality='owner_confirmed_fake') fake,count(*) filter(where quality='qualified') qualified,count(*) filter(where quality='suspicious_review') suspicious from base group by ad_id) select to_jsonb(totals)||jsonb_build_object('ads',coalesce((select jsonb_agg(to_jsonb(ads) order by total desc,ad_id) from ads),'[]'::jsonb)) from totals);
 elsif p_op='review' then
 if p_id is null or p_id !~ '^[0-9]{1,30}$' or p_status is null or p_status not in ('owner_confirmed_fake','qualified','pending_review','suspicious_review') or p_evidence is null or char_length(trim(p_evidence)) not between 12 and 500 then raise exception 'INVALID_REVIEW';end if;
 select * into m from sm_campaign_v20.meta_ad_leads where id=p_id for update;
 if not found then raise exception 'LEAD_NOT_FOUND';end if;
 p:=coalesce(m.csv_profile,m.provider_profile,'{}'::jsonb);prev:=coalesce(p->'lead_quality','{}'::jsonb);old_status:=coalesce(prev->>'status','pending_review');
 if old_status=p_status then return jsonb_build_object('id',m.id,'status',old_status,'unchanged',true);end if;
 q:=prev||jsonb_build_object('status',p_status,'reviewed_at',now(),'reviewed_by',caller,'reason',trim(p_evidence),'history',coalesce(prev->'history','[]'::jsonb)||jsonb_build_array(jsonb_build_object('from',old_status,'to',p_status,'at',now(),'by',caller,'reason',trim(p_evidence))));
 if p_status<>'owner_confirmed_fake' and p->>'segment'='owner_confirmed_fake' then p:=p||jsonb_build_object('segment',coalesce(prev->>'previous_segment','clarification_required'));end if;
 p:=p||jsonb_build_object('lead_quality',q,'followup',coalesce(p->'followup','{}'::jsonb)||jsonb_build_object('status',case when p_status='owner_confirmed_fake' then 'blocked_fake_lead' else 'held_for_owner_review' end,'dispatch_enabled',false,'channel_consent','unverified','action',case when p_status='owner_confirmed_fake' then 'Do not contact; owner-confirmed fake lead.' else 'Review contact permission before any outreach.' end,'harvest_schedule_status',case when p_status='owner_confirmed_fake' then 'blocked_fake_lead' else 'awaiting_verified_dates_and_consent' end));
 if m.csv_profile is not null then update sm_campaign_v20.meta_ad_leads set csv_profile=p where id=m.id;else update sm_campaign_v20.meta_ad_leads set provider_profile=p where id=m.id;end if;
 return jsonb_build_object('id',m.id,'status',p_status,'dispatch_enabled',false);
 else raise exception 'INVALID_OPERATION';end if;
end $function$

