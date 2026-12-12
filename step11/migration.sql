alter table sm_live_crm_v22.reply_ledger add column delivery_state text check(delivery_state in ('sent','delivered','read','failed')),add column delivery_at timestamptz;
create function public.sm_wa_status_v1(p_account text,p_events jsonb) returns boolean language plpgsql security invoker set search_path='' as $$
declare e jsonb; ts timestamptz; retry boolean:=false;
begin
 if jsonb_array_length(p_events)>100 then raise exception 'BATCH_LIMIT'; end if;
 for e in select value from jsonb_array_elements(p_events) loop
  ts:=to_timestamp((e->>'timestamp')::bigint);
  if ts>now()+interval '5 minutes' or ts<now()-interval '7 days' or e->>'status' not in ('sent','failed','delivered','read') then continue; end if;
  update sm_live_crm_v22.reply_ledger r set delivery_state=e->>'status',delivery_at=ts
  from sm_live_crm_v22.threads t
  where r.thread_id=t.id and t.channel='whatsapp' and t.account_ref=p_account and t.sender_ref=e->>'recipient_id'
    and r.provider_message_id=e->>'id' and r.state='accepted' and ts>=r.created_at-interval '5 minutes'
    and coalesce(array_position(array['sent','failed','delivered','read'],r.delivery_state),0)<array_position(array['sent','failed','delivered','read'],e->>'status');
  if not found and exists(select 1 from sm_live_crm_v22.reply_ledger r join sm_live_crm_v22.threads t on t.id=r.thread_id where t.channel='whatsapp' and t.account_ref=p_account and t.sender_ref=e->>'recipient_id' and r.state='reserved' and r.created_at>now()-interval '90 seconds') then retry:=true; end if;
 end loop;
 return not retry;
end $$;
revoke all on function public.sm_wa_status_v1(text,jsonb) from public,anon,authenticated;
grant execute on function public.sm_wa_status_v1(text,jsonb) to service_role;
CREATE OR REPLACE FUNCTION public.sm_whatsapp_reply_v1(p_op text, p_actor uuid, p_session uuid, p_thread uuid, p_request uuid DEFAULT NULL::uuid, p_body text DEFAULT NULL::text, p_page text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_mid text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare t sm_live_crm_v22.threads%rowtype; r sm_live_crm_v22.reply_ledger%rowtype;
begin
 if not sm_live_crm_v22.reply_actor(p_actor,p_session) then raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into t from sm_live_crm_v22.threads where id=p_thread and channel='whatsapp' for update;
 if not found then raise exception 'THREAD_NOT_FOUND';end if;
 if p_op='history' then
 return jsonb_build_object('eligible',t.last_inbound > now()-interval '24 hours' and t.last_inbound<=now(),'rows',coalesce((select jsonb_agg(to_jsonb(x) order by created_at) from (select request_id,body,state,created_at,finished_at,delivery_state,delivery_at from sm_live_crm_v22.reply_ledger where thread_id=t.id order by created_at desc limit 100)x),'[]'::jsonb));
 elsif p_op='reserve' then
 if t.id <> 'a96df4eb-964d-45a2-a14a-6f63f6cfacc9'::uuid then raise exception 'TEST_THREAD_ONLY';end if;
 if p_request is null or p_body is null or char_length(p_body) not between 1 and 2000 or btrim(p_body)='' or p_page is distinct from t.account_ref or not exists(select 1 from sm_live_crm_v22.channels where channel='whatsapp' and enabled and account_ref=t.account_ref) then raise exception 'INVALID_REPLY'; end if;
 select * into r from sm_live_crm_v22.reply_ledger where request_id=p_request;
 if found then
 if r.thread_id<>t.id or r.actor_id<>p_actor or r.body<>p_body then raise exception 'REQUEST_MISMATCH';end if;
 return jsonb_build_object('dispatch',false,'state',r.state);
 end if;
 if t.last_inbound is null or t.last_inbound<=now()-interval '24 hours' or t.last_inbound>now() then raise exception 'WINDOW_CLOSED';end if;
 select * into r from sm_live_crm_v22.reply_ledger where thread_id=t.id and (state in ('reserved','unknown') or (inbound_at=t.last_inbound and body=p_body and state='accepted')) order by created_at desc limit 1;
 if found then return jsonb_build_object('dispatch',false,'state',r.state);end if;
 insert into sm_live_crm_v22.reply_ledger(request_id,thread_id,actor_id,body,inbound_at) values(p_request,t.id,p_actor,p_body,t.last_inbound);
 return jsonb_build_object('dispatch',true,'recipient',t.sender_ref,'page',t.account_ref);
 elsif p_op='finish' then
 if p_state is null or p_state not in ('accepted','rejected','unknown') or (p_state='accepted' and (p_mid is null or length(p_mid) not between 1 and 512)) or (p_state<>'accepted' and p_mid is not null) then raise exception 'INVALID_RESULT';end if;
 update sm_live_crm_v22.reply_ledger set state=p_state,provider_message_id=p_mid,finished_at=now() where request_id=p_request and thread_id=t.id and actor_id=p_actor and state='reserved' returning * into r;
 if not found then raise exception 'NOT_RESERVED';end if;
 if p_state='accepted' then update sm_live_crm_v22.threads set needs_reply=false where id=t.id and last_inbound<=r.inbound_at; end if;
 return jsonb_build_object('state',r.state);
 else raise exception 'INVALID_OPERATION';end if;
end $function$
;