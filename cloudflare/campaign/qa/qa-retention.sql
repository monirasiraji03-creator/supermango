-- Staging only. Never run in production.
create extension if not exists pg_cron;
create index meta_dispatch_age on sm_campaign_v20.meta_dispatch(created_at);
select cron.schedule('qa_meta_cleanup','11 18 * * *',$job$
delete from sm_campaign_v20.meta_dispatch where created_at<now()-interval '7 days';
delete from sm_research_v1.aw02_entry_counts where day < (now() at time zone 'Asia/Dhaka')::date-30;
$job$);