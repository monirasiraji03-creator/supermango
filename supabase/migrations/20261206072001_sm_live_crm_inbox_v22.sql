create schema sm_live_crm_v22;
revoke all on schema sm_live_crm_v22 from public,anon,authenticated;
grant usage on schema sm_live_crm_v22 to authenticated,service_role;
create table sm_live_crm_v22.channels(
 channel text primary key check(channel in('messenger','whatsapp')),
 account_ref text check(account_ref ~ '^[0-9]{1,30}$'), enabled boolean not null default false,
 check(not enabled or account_ref is not null)
);
insert into sm_live_crm_v22.channels(channel) values('messenger'),('whatsapp');
create table sm_live_crm_v22.threads(
 id uuid primary key default gen_random_uuid(), channel text not null references sm_live_crm_v22.channels(channel),
 account_ref text not null check(account_ref ~ '^[0-9]{1,30}$'), sender_ref text not null check(sender_ref ~ '^[0-9]{1,30}$'),
 last_inbound timestamptz not null, unread boolean not null default true, needs_reply boolean not null default true,
 unique(channel,account_ref,sender_ref)
);
create table sm_live_crm_v22.messages(
 id uuid primary key default gen_random_uuid(),thread_id uuid not null references sm_live_crm_v22.threads(id),
 channel text not null references sm_live_crm_v22.channels(channel),account_ref text not null,
 provider_event text not null check(char_length(provider_event) between 1 and 512),
 kind text not null check(kind in('text','image','audio','video','document','sticker','location','other')),
 body text check(char_length(body)<=4000),occurred_at timestamptz not null,received_at timestamptz not null default now(),
 unique(channel,account_ref,provider_event),check(kind='text' or body is null)
);
create index on sm_live_crm_v22.messages(thread_id,occurred_at desc);
create index on sm_live_crm_v22.threads(last_inbound desc);
alter table sm_live_crm_v22.channels enable row level security;
alter table sm_live_crm_v22.threads enable row level security;
alter table sm_live_crm_v22.messages enable row level security;
revoke all on all tables in schema sm_live_crm_v22 from public,anon,authenticated;
grant select on sm_live_crm_v22.channels to service_role;
grant select,insert,update on sm_live_crm_v22.threads to service_role;
grant select,insert on sm_live_crm_v22.messages to service_role;
create function public.sm_live_inbox_ingest_v22(p_channel text,p_account text,p_rows jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb; r_id uuid; mid uuid; stamp timestamptz; accepted int:=0; duplicates int:=0; kind text; body text; sender text; event_ref text;
begin
 if p_channel is null or p_channel not in('messenger','whatsapp') or p_account is null or p_account !~ '^[0-9]{1,30}$' then raise exception 'INVALID_CHANNEL';end if;
 if not exists(select 1 from sm_live_crm_v22.channels c where c.channel=p_channel and c.account_ref=p_account and c.enabled) then raise exception 'INGESTION_DISABLED' using errcode='42501';end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)>50 or length(p_rows::text)>220000 then raise exception 'INVALID_BATCH';end if;
 for x in select value from jsonb_array_elements(p_rows) loop
  sender:=x->>'sender';event_ref:=x->>'event_ref';kind:=x->>'kind';body:=x->>'body';stamp:=(x->>'occurred_at')::timestamptz;
  if sender is null or sender !~ '^[0-9]{1,30}$' or sender=p_account or event_ref is null or length(event_ref) not between 1 and 512 or kind is null or kind not in('text','image','audio','video','document','sticker','location','other') or stamp is null or stamp>now()+interval '5 minutes' or stamp<now()-interval '7 days' or (kind='text' and (body is null or length(body)>4000)) or (kind<>'text' and body is not null) then raise exception 'INVALID_MESSAGE';end if;
  perform pg_advisory_xact_lock(hashtextextended('sm_live_v22:'||p_channel||':'||p_account||':'||event_ref,0));
  if exists(select 1 from sm_live_crm_v22.messages m where m.channel=p_channel and m.account_ref=p_account and m.provider_event=event_ref) then duplicates:=duplicates+1;continue;end if;
  insert into sm_live_crm_v22.threads(channel,account_ref,sender_ref,last_inbound) values(p_channel,p_account,sender,stamp)
   on conflict(channel,account_ref,sender_ref) do update set last_inbound=greatest(sm_live_crm_v22.threads.last_inbound,excluded.last_inbound),unread=true,needs_reply=true returning id into r_id;
  insert into sm_live_crm_v22.messages(thread_id,channel,account_ref,provider_event,kind,body,occurred_at) values(r_id,p_channel,p_account,event_ref,kind,body,stamp) returning id into mid;
  accepted:=accepted+1;
 end loop;
 return jsonb_build_object('accepted',accepted,'duplicates',duplicates);
end $$;
revoke all on function public.sm_live_inbox_ingest_v22(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.sm_live_inbox_ingest_v22(text,text,jsonb) to service_role;
create function sm_live_crm_v22.admin(p_op text,p jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); tid uuid; result jsonb;
begin
 if a is null or not exists(select 1 from public.sm_members m where m.user_id=a and m.active and m.role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if jsonb_typeof(p) is distinct from 'object' or length(p::text)>1000 then raise exception 'INVALID_PAYLOAD';end if;
 if p_op='list' then
 return jsonb_build_object('channels',(select jsonb_agg(jsonb_build_object('channel',channel,'enabled',enabled,'configured',account_ref is not null) order by channel) from sm_live_crm_v22.channels),
 'threads',coalesce((select jsonb_agg(to_jsonb(t) order by last_inbound desc) from(select id,channel,last_inbound,unread,needs_reply from sm_live_crm_v22.threads order by last_inbound desc limit 100)t),'[]'::jsonb));
 end if;
 tid:=(p->>'thread_id')::uuid;
 if tid is null or not exists(select 1 from sm_live_crm_v22.threads where id=tid) then raise exception 'THREAD_NOT_FOUND';end if;
 if p_op='messages' then
 return coalesce((select jsonb_agg(to_jsonb(m) order by occurred_at,id) from(select id,kind,body,occurred_at from sm_live_crm_v22.messages where thread_id=tid order by occurred_at desc,id desc limit 100)m),'[]'::jsonb);
 elsif p_op='read' then update sm_live_crm_v22.threads set unread=false where id=tid;
 elsif p_op='needs_reply' then if jsonb_typeof(p->'value') is distinct from 'boolean' then raise exception 'INVALID_STATUS';end if; update sm_live_crm_v22.threads set needs_reply=(p->>'value')::boolean where id=tid;
 else raise exception 'INVALID_OPERATION';end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function sm_live_crm_v22.admin(text,jsonb) from public,anon,authenticated;
grant execute on function sm_live_crm_v22.admin(text,jsonb) to authenticated;
create function public.sm_live_inbox_admin_v22(p_op text,p jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$select sm_live_crm_v22.admin(p_op,p)$$;
revoke all on function public.sm_live_inbox_admin_v22(text,jsonb) from public,anon,authenticated;
grant execute on function public.sm_live_inbox_admin_v22(text,jsonb) to authenticated;