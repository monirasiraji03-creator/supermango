create table sm_live_crm_v22.wa_welcome_config_v1(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 activated_at timestamptz,
 check(not enabled or activated_at is not null)
);
insert into sm_live_crm_v22.wa_welcome_config_v1(singleton) values(true);
create table sm_live_crm_v22.wa_welcome_ledger_v1(
 thread_id uuid primary key references sm_live_crm_v22.threads(id),
 first_message_id uuid not null unique references sm_live_crm_v22.messages(id),
 state text not null default 'reserved' check(state in ('reserved','accepted','rejected','unknown')),
 reserved_at timestamptz not null default now(),
 provider_message_id text unique,
 check(state<>'accepted' or provider_message_id is not null)
);
alter table sm_live_crm_v22.wa_welcome_config_v1 enable row level security;
alter table sm_live_crm_v22.wa_welcome_ledger_v1 enable row level security;
revoke all on sm_live_crm_v22.wa_welcome_config_v1,sm_live_crm_v22.wa_welcome_ledger_v1 from public,anon,authenticated,service_role;
create function sm_live_crm_v22.wa_welcome_gate_v1(p_enabled boolean,p_activation timestamptz,p_first_at timestamptz,p_received_at timestamptz,p_now timestamptz,p_qa boolean,p_prior_reply boolean,p_reserved boolean,p_optout boolean) returns boolean language sql immutable security invoker set search_path='' as $$
 select coalesce(p_enabled and p_activation is not null and p_first_at>=p_activation and p_received_at>=p_activation
 and p_first_at<=p_now and p_received_at<=p_now and p_first_at>p_now-interval '5 minutes'
 and not p_qa and not p_prior_reply and not p_reserved and not p_optout,false)
$$;
revoke all on function sm_live_crm_v22.wa_welcome_gate_v1(boolean,timestamptz,timestamptz,timestamptz,timestamptz,boolean,boolean,boolean,boolean) from public,anon,authenticated,service_role;
create function sm_live_crm_v22.wa_welcome_candidates_v1(p_now timestamptz) returns table(thread_id uuid,first_message_id uuid) language sql stable security invoker set search_path='' as $$
 select t.id,m.id from sm_live_crm_v22.threads t
 cross join sm_live_crm_v22.wa_welcome_config_v1 c
 join lateral (select a.id,a.occurred_at,a.received_at from sm_live_crm_v22.messages a where a.thread_id=t.id and a.channel=t.channel and a.account_ref=t.account_ref order by a.occurred_at,a.received_at,a.id limit 1) m on true
 left join sm_live_crm_v22.thread_profiles p on p.thread_id=t.id
 left join sm_live_crm_v22.wa_source_exclusions_v1 e on e.thread_id=t.id
 where t.channel='whatsapp' and t.account_ref='1511035505427628'
 and sm_live_crm_v22.wa_welcome_gate_v1(c.enabled,c.activated_at,m.occurred_at,m.received_at,p_now,
 e.thread_id is not null or coalesce(p.classification,'unclassified') in ('owner_test','validation_test'),
 exists(select 1 from sm_live_crm_v22.reply_ledger r where r.thread_id=t.id),
 exists(select 1 from sm_live_crm_v22.wa_welcome_ledger_v1 l where l.thread_id=t.id),
 exists(select 1 from sm_live_crm_v22.messages a where a.thread_id=t.id and coalesce(a.body,'') ~* '(^|[[:space:]])(stop|unsubscribe|opt[ -]?out|বন্ধ|আর মেসেজ নয়)([[:space:][:punct:]]|$)'))
$$;
revoke all on function sm_live_crm_v22.wa_welcome_candidates_v1(timestamptz) from public,anon,authenticated,service_role;
create function sm_live_crm_v22.wa_welcome_reserve_v1(p_thread uuid) returns boolean language plpgsql volatile security invoker set search_path='' as $$
declare n integer;
begin
 perform 1 from sm_live_crm_v22.threads t where t.id=p_thread for update;
 if not found then return false; end if;
 insert into sm_live_crm_v22.wa_welcome_ledger_v1(thread_id,first_message_id)
 select a.thread_id,a.first_message_id from sm_live_crm_v22.wa_welcome_candidates_v1(clock_timestamp()) a where a.thread_id=p_thread
 on conflict do nothing;
 get diagnostics n=row_count;
 return n=1;
end $$;
revoke all on function sm_live_crm_v22.wa_welcome_reserve_v1(uuid) from public,anon,authenticated,service_role;
