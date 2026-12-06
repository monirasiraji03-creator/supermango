create function sm_insights_v24.retention(p jsonb) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare d1 date:=coalesce((p->>'from')::date,(now() at time zone 'Asia/Dhaka')::date-29);d2 date:=coalesce((p->>'to')::date,(now() at time zone 'Asia/Dhaka')::date);g text:=coalesce(p->>'group_by','status');f jsonb:=coalesce(p->'filters','{}');off int:=coalesce((p->>'offset')::int,0);lim int:=coalesce((p->>'limit')::int,25);needle text:=lower(coalesce(p->>'search',''));result jsonb;dims text[]:=array['status','region','locality'];st timestamptz;en timestamptz;
begin
 if jsonb_typeof(p) is distinct from 'object' or length(p::text)>6000 or p->>'mode' not in('live','test') or not g=any(dims) or d2-d1 not between 0 and 365 or off not between 0 and 1000000 or lim not in(25,50,100) or length(needle)>80 or jsonb_typeof(f)<>'object' then raise exception 'INVALID_FILTER';end if;
 if exists(select 1 from jsonb_each(f) x where not x.key=any(dims) or jsonb_typeof(x.value)<>'string' or length(x.value#>>'{}')>150) then raise exception 'INVALID_FILTER';end if;
 if p->>'mode'='live' then return jsonb_build_object('available',false,'reason','Live verified customer-to-order linkage is not activated. Retention and LTV cannot be inferred.','dataset','retention','mode','live');end if;
 st:=d1::timestamp at time zone 'Asia/Dhaka';en:=(d2+1)::timestamp at time zone 'Asia/Dhaka';
 with group_map as materialized(select x.profile_id,x.request_key,x.created_at,(j->>'id')::uuid order_id,jsonb_array_length(x.result->'orders') expected from sm_commerce_preview.checkout_groups_v21 x cross join lateral jsonb_array_elements(x.result->'orders') j where x.result->>'test_only'='true'),
 mapped as materialized(select s.profile_id,o.id,coalesce(gm.request_key,o.id) transaction_id,coalesce(gm.created_at,o.created_at) stamp,coalesce(gm.expected,1) expected,o.product_net_poisha,
 (o.state='delivered' and coalesce(rr.paid,0)>=o.total_poisha) eligible from sm_commerce_preview.shop_orders s join sm_commerce_preview.orders o on o.id=s.order_id left join group_map gm on gm.order_id=o.id and gm.profile_id=s.profile_id left join lateral(select sum(r.amount_poisha) paid from sm_commerce_preview.receipts r where r.order_id=o.id)rr on true),
 tx as materialized(select profile_id,transaction_id,min(stamp) stamp,sum(product_net_poisha) product_value from mapped group by profile_id,transaction_id having bool_and(eligible) and count(distinct id)=max(expected)),
 cohort as materialized(select t.profile_id,count(*) purchases,min(t.stamp) first_at,max(t.stamp) stamp,sum(t.product_value) amount from tx t where t.stamp>=st and t.stamp<en group by t.profile_id),
 base as materialized(select c.stamp,jsonb_build_object('id',c.profile_id::text,'status',case when c.purchases>=2 then 'repeat_in_period' else 'one_purchase_in_period' end,'region',p.district,'locality',p.thana,'purchases',c.purchases,'first_purchase',c.first_at,'amount_poisha',c.amount) rec from cohort c join sm_commerce_preview.profiles p on p.id=c.profile_id),
 cur as materialized(select * from base b where not exists(select 1 from jsonb_each_text(f) x where x.value<>'' and x.value is distinct from b.rec->>x.key) and (needle='' or position(needle in lower(rec->>'id'))>0)),
 totals as(select count(*) records,count(*) filter(where rec->>'status'='repeat_in_period') repeat_buyers,coalesce(sum((rec->>'purchases')::bigint),0) purchases,coalesce(sum((rec->>'amount_poisha')::bigint),0) amount_poisha from cur),
 opts as(select a.key,jsonb_agg(a.val order by a.val) vals from(select distinct x.key,b.rec->>x.key val from base b cross join unnest(dims)x(key) where b.rec->>x.key is not null)a group by a.key),
 groups as(select coalesce(rec->>g,'unspecified') label,count(*) records from cur group by 1 order by count(*) desc,1),
 page as(select rec||jsonb_build_object('date',stamp) item from cur order by stamp desc,rec->>'id' offset off limit lim)
 select jsonb_build_object('available',true,'mode','test','dataset','retention','from',d1,'to',d2,'snapshot',false,'summary',to_jsonb(totals),'previous_records',null,'breakdown',coalesce((select jsonb_agg(to_jsonb(x)) from groups x),'[]'),'daily','[]'::jsonb,'options',coalesce((select jsonb_object_agg(key,vals) from opts),'{}'),'rows',coalesce((select jsonb_agg(item) from page),'[]'),'offset',off,'limit',lim) into result from totals;
 return result;
end $$;
revoke all on function sm_insights_v24.retention(jsonb) from public,anon,authenticated;
create or replace function sm_insights_v24.admin(p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb;coverage jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.sm_members m where m.user_id=auth.uid() and m.active and m.role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if p->>'dataset' in ('traffic','retention') then
 if p->>'dataset'='traffic' then r:=sm_insights_v24.traffic(p);else r:=sm_insights_v24.retention(p);end if;
 coverage:=sm_insights_v23.admin(jsonb_build_object('mode','live','dataset','orders'))->'coverage';
 r:=r||jsonb_build_object('coverage',coverage);
 else r:=sm_insights_v23.admin(p);end if;
 return r||jsonb_build_object('coverage',coalesce(r->'coverage','{}')||jsonb_build_object('campaign_measurement_enabled',(select enabled from sm_insights_v24.config where singleton)));
end $$;