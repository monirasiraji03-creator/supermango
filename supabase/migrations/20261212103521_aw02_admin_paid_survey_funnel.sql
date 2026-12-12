create view sm_research_v1.aw02_paid_funnel_v1 as
with counts as (
 select coalesce(s.utm_content,r.utm_content,'unknown') region,count(s.id) started,count(r.id) completed,
 count(*) filter(where r.created_at>=s.started_at) matched,
 count(*) filter(where s.id is not null and (r.id is null or r.created_at<s.started_at)) incomplete,
 count(*) filter(where r.id is not null and (s.id is null or r.created_at<s.started_at)) unmatched,
 max(s.started_at) latest_start,max(r.created_at) latest_completion
 from (select * from sm_research_v1.starts where source='facebook_paid') s
 full join (select * from sm_research_v1.responses where source='facebook_paid' and version='AW02-V1' and test_only=false) r on s.id=r.id and s.utm_content=r.utm_content
 group by 1)
select v.region,coalesce(started,0) started,coalesce(completed,0) completed,coalesce(matched,0) matched,coalesce(incomplete,0) incomplete,coalesce(unmatched,0) unmatched,round(100.0*matched/nullif(started,0),2) completion_pct,latest_start,latest_completion
from (values ('dhaka_savar'),('chattogram_sylhet'),('unknown')) v(region) left join counts using(region);
revoke all on sm_research_v1.aw02_paid_funnel_v1 from public, anon, authenticated;
create function public.sm_aw02_paid_funnel_v1() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.sm_members where user_id=auth.uid() and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 return (select jsonb_agg(to_jsonb(f) order by region) from sm_research_v1.aw02_paid_funnel_v1 f);
end $$;
revoke all on function public.sm_aw02_paid_funnel_v1() from public,anon,authenticated;
grant execute on function public.sm_aw02_paid_funnel_v1() to authenticated;