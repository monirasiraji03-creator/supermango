CREATE OR REPLACE FUNCTION public.sm_channel_report_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a uuid:=auth.uid(); d date:=(now() at time zone 'Asia/Dhaka')::date;
begin
if a is null or not exists(select 1 from public.sm_members where user_id=a and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
return (select jsonb_build_object('from',d-29,'to',d,'clicks',count(*) filter(where not test_only),'qa_clicks',count(*) filter(where test_only),'daily',(select jsonb_agg(jsonb_build_object('day',d-i,'clicks',coalesce(t.n,0)) order by i desc) from generate_series(0,29) i left join (select day,count(*) n from sm_insights_v24.channel_clicks_v1 where day between d-29 and d and not test_only group by day)t on t.day=d-i),'rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.clicks desc,x.page,x.source) from (select page,source,language,count(*) clicks from sm_insights_v24.channel_clicks_v1 where day between d-29 and d and not test_only group by page,source,language)x),'[]'::jsonb)) from sm_insights_v24.channel_clicks_v1 where day between d-29 and d);
end $function$
;
