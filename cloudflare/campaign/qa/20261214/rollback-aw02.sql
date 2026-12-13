-- Reference snapshot only. Restore only after approval and fresh dependency review.
CREATE OR REPLACE FUNCTION public.sm_aw02_entry_v1(worker_key text, cohort text, stage_name text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if worker_key is null or worker_key !~ '^[0-9a-f]{64}$' or not exists(select 1 from sm_campaign_v20.gateway g where g.singleton and g.key_hash=encode(extensions.digest(worker_key,'sha256'),'hex')) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if cohort is null or cohort not in ('dhaka_savar','chattogram_sylhet','unknown') or stage_name is null or stage_name not in ('view','first_input','eligible','exit','start_failed','submit_failed','attempt','invalid','security_failed','thanks','pixel_queued','session_view','q2','q3','q4','q5','q6','q7','q8','q9','q10','capi_ok','capi_failed','page_request') then return false;end if;
 insert into sm_research_v1.aw02_entry_counts as c(day,region,stage) values((now() at time zone 'Asia/Dhaka')::date,cohort,stage_name) on conflict(day,region,stage) do update set hits=c.hits+1;
 return true;
end $function$
;
