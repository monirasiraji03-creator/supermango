create extension if not exists pg_cron;
create extension if not exists pg_net;
create function sm_credential_health_v1.dispatch(p_mode text)
returns bigint language plpgsql security definer set search_path='' as $$
declare k text; rid bigint;
begin
 if p_mode not in ('health','reconcile') or p_mode is null then raise exception 'INVALID_MODE';end if;
 select decrypted_secret into k from vault.decrypted_secrets where name='sm_credential_health_cron_v1';
 if k is null then raise exception 'SCHEDULER_KEY_MISSING';end if;
 select net.http_post(url:='https://zxrysizswqabcuoknxwl.supabase.co/functions/v1/sm-credential-health?mode='||p_mode,headers:=jsonb_build_object('Content-Type','application/json','x-sm-health-key',k),body:='{}'::jsonb,timeout_milliseconds:=120000) into rid;
 return rid;
end $$;
revoke all on function sm_credential_health_v1.dispatch(text) from public,anon,authenticated,service_role;
select cron.schedule('sm-meta-credential-health-v1','*/15 * * * *',$job$select sm_credential_health_v1.dispatch('health');$job$);
select cron.schedule('sm-meta-lead-reconcile-v1','7 * * * *',$job$select sm_credential_health_v1.dispatch('reconcile');$job$);
select cron.schedule('sm-meta-health-history-retention-v1','25 2 * * *',$job$delete from sm_credential_health_v1.history where finished_at<now()-interval '90 days';$job$);
