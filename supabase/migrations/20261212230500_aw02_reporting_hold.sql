create table sm_research_v1.aw02_reporting_holds(response_id uuid primary key, held_at timestamptz not null default now());
alter table sm_research_v1.aw02_reporting_holds enable row level security;
revoke all on sm_research_v1.aw02_reporting_holds from public,anon,authenticated;
insert into sm_research_v1.aw02_reporting_holds(response_id)
select id from sm_research_v1.responses where id::text like '22df8880%' and created_at='2026-12-12 22:42:35.28277+00'::timestamptz and source='other' and not test_only;
do $hold$
declare f regprocedure; def text;
begin
 if (select count(*) from sm_research_v1.aw02_reporting_holds)<>1 then raise exception 'hold target mismatch';end if;
 foreach f in array array['public.sm_research_report_v1()'::regprocedure,'public.sm_research_region_report_v2()'::regprocedure] loop
 def:=pg_get_functiondef(f);
 if position('sm_research_v1.responses' in def)=0 or position('SECURITY DEFINER' in def)=0 then raise exception 'unexpected function'; end if;
 def:=replace(def,'sm_research_v1.responses','(select x.* from sm_research_v1.responses x where not exists (select 1 from sm_research_v1.aw02_reporting_holds h where h.response_id=x.id))');
 def:=replace(def,') where not test_only',') as visible_rows where not test_only');
 def:=replace(def,') where not r.test_only',') where not r.test_only');
 def:=replace(def,'h.response_id=x.id));','h.response_id=x.id)) as visible_rows;');
 def:=replace(def,'sm_research_v1.starts s','(select x.* from sm_research_v1.starts x where not exists (select 1 from sm_research_v1.aw02_reporting_holds h where h.response_id=x.id)) s');
 def:=replace(def,'return result;', 'return result || jsonb_build_object(''held_for_review'',(select count(*) from sm_research_v1.aw02_reporting_holds));');
 execute def;
 end loop;
end $hold$;
