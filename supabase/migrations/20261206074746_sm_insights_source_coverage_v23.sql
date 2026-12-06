create or replace function sm_insights_v23.admin(p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare report jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.sm_members m where m.user_id=auth.uid() and m.active and m.role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 report:=sm_insights_v23.report(p);
 return report||jsonb_build_object('coverage',jsonb_build_object(
 'campaign_open',(select enabled from sm_campaign_v20.gateway where singleton),
 'messaging',(select jsonb_agg(jsonb_build_object('channel',channel,'enabled',enabled,'configured',account_ref is not null) order by channel) from sm_live_crm_v22.channels),
 'meta_pairs_reserved',(select count(*) from sm_commerce_preview.meta_diagnostic_pairs where browser_reserved_at is not null and server_reserved_at is not null),
 'ga4_claims',(select count(*) from sm_commerce_preview.ga4_diagnostic_claims),
 'test_queue_count',(select count(*) from sm_commerce_preview.conversion_queue)+(select count(*) from sm_omnichannel_v7.conversion_queue),
 'live_commerce_verified',false,
 'production_funnel_verified',false,
 'profit_source_verified',false,
 'notification_delivery_verified',false,
 'courier_verified',false,
 'as_of',now()));
end $$;
revoke all on function sm_insights_v23.admin(jsonb) from public,anon,authenticated;
grant execute on function sm_insights_v23.admin(jsonb) to authenticated;