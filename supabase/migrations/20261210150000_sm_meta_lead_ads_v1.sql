create table sm_campaign_v20.meta_ad_leads (
  id text primary key check (id ~ '^[0-9]{1,30}$'),
  page_id text not null check (page_id ~ '^[0-9]{1,30}$'),
  form_id text not null check (form_id ~ '^[0-9]{1,30}$'),
  ad_id text not null check (ad_id ~ '^[0-9]{1,30}$'),
  submitted_at timestamptz not null,
  received_at timestamptz not null default now(),
  name text not null check (char_length(name) <= 150),
  phone text not null check (char_length(phone) <= 45),
  email text not null check (char_length(email) <= 254)
);
alter table sm_campaign_v20.meta_ad_leads enable row level security;
revoke all on sm_campaign_v20.meta_ad_leads from public, anon, authenticated;
create index meta_ad_leads_submitted_idx on sm_campaign_v20.meta_ad_leads (submitted_at desc, id desc);

create function public.sm_meta_leads_ingest_v1(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare added integer;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'INVALID_LEAD_BATCH';
  end if;
  if jsonb_array_length(p_rows) not between 1 and 20 then
    raise exception 'INVALID_LEAD_BATCH';
  end if;
  insert into sm_campaign_v20.meta_ad_leads (id, page_id, form_id, ad_id, submitted_at, name, phone, email)
  select id, page_id, form_id, ad_id, submitted_at, name, phone, email
  from jsonb_to_recordset(p_rows)
    as r(id text, page_id text, form_id text, ad_id text, submitted_at timestamptz, name text, phone text, email text)
  on conflict (id) do nothing;
  get diagnostics added = row_count;
  return jsonb_build_object('accepted', added, 'duplicates', jsonb_array_length(p_rows) - added);
end;
$$;
revoke all on function public.sm_meta_leads_ingest_v1(jsonb) from public, anon, authenticated;
grant execute on function public.sm_meta_leads_ingest_v1(jsonb) to service_role;

create function public.sm_meta_leads_list_v1() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare caller uuid := auth.uid();
begin
  if caller is null or not exists (
    select 1 from public.sm_members where user_id = caller and active and role = 'admin'
  ) then raise exception 'NOT_AUTHORIZED' using errcode = '42501';
  end if;
  return jsonb_build_object('rows', coalesce((
    select jsonb_agg(to_jsonb(r) order by r.submitted_at desc, r.id desc)
    from (
      select id, form_id, ad_id, submitted_at, name, phone, email
      from sm_campaign_v20.meta_ad_leads
      order by submitted_at desc, id desc limit 100
    ) r
  ), '[]'::jsonb));
end;
$$;
revoke all on function public.sm_meta_leads_list_v1() from public, anon;
grant execute on function public.sm_meta_leads_list_v1() to authenticated;
