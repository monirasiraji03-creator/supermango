create or replace function public.sm_meta_quality_period_v1(p_from date,p_to date)
returns jsonb language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();
begin
 if caller is null or not exists(select 1 from public.sm_members where user_id=caller and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if p_from is null or p_to is null or p_to<p_from or p_to-p_from>30 or p_to>(now() at time zone 'Asia/Dhaka')::date then raise exception 'INVALID_DATE_RANGE';end if;
 return (select coalesce(jsonb_agg(to_jsonb(t) order by ad_id),'[]'::jsonb) from (
 select ad_id,count(*) paid,count(*) filter(where q='owner_confirmed_fake') fake,count(*) filter(where q='qualified') qualified,count(*) filter(where q='suspicious_review') suspicious
 from (select ad_id,coalesce(csv_profile->'lead_quality'->>'status',provider_profile->'lead_quality'->>'status','pending_review') q from sm_campaign_v20.meta_ad_leads where submitted_at >= (p_from::timestamp at time zone 'Asia/Dhaka') and submitted_at < ((p_to+1)::timestamp at time zone 'Asia/Dhaka')) b group by ad_id)t);
end $$;
revoke all on function public.sm_meta_quality_period_v1(date,date) from public,anon,authenticated;
grant execute on function public.sm_meta_quality_period_v1(date,date) to authenticated;
