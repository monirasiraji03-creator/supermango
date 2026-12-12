create function sm_live_crm_v22.dispatch_auto_sync_v1() returns bigint language plpgsql security definer set search_path='' as $$
declare k text;rid bigint;
begin
 select decrypted_secret into k from vault.decrypted_secrets where name='sm_messenger_auto_cron_v1';
 if k is null then raise exception 'SYNC_KEY_MISSING';end if;
 select net.http_post(url:='https://zxrysizswqabcuoknxwl.supabase.co/functions/v1/sm-messenger-auto-sync',headers:=jsonb_build_object('Content-Type','application/json','x-sm-sync-key',k),body:='{}'::jsonb,timeout_milliseconds:=120000) into rid;
 return rid;
end $$;
revoke all on function sm_live_crm_v22.dispatch_auto_sync_v1() from public,anon,authenticated,service_role;
select cron.schedule('sm-messenger-auto-sync-v1','2-59/5 * * * *',$job$select sm_live_crm_v22.dispatch_auto_sync_v1();$job$);
