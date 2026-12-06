create function public.sm_campaign_measure_health_v24(worker_key text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if worker_key is null or worker_key !~ '^[0-9a-f]{64}$' or not exists(select 1 from sm_campaign_v20.gateway g where g.singleton and g.key_hash=encode(extensions.digest(worker_key,'sha256'),'hex')) then return jsonb_build_object('configured',false,'enabled',false);end if;
 return jsonb_build_object('configured',true,'enabled',(select enabled from sm_insights_v24.config where singleton));
end $$;
revoke all on function public.sm_campaign_measure_health_v24(text) from public,anon,authenticated;
grant execute on function public.sm_campaign_measure_health_v24(text) to anon;