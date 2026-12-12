const Dataset = "1820219725917949";
const fields = [
  "account_currency", "campaign_id", "campaign_name", "date_start", "date_stop",
  "spend", "impressions", "reach", "inline_link_clicks", "actions", "action_values"
];
const periods = new Set(["last_7d", "last_14d", "last_30d"]);

export async function handle(request, env, fetcher = fetch) {
  const origin = request.headers.get("origin");
  const allowedOrigin = env("SM_META_CRM_ORIGIN") ?? "https://super-mango-crm-staging.minhazsiraji.workers.dev";
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Origin"
  });
  const reply = (value, status = 200) => new Response(JSON.stringify(value), { status, headers });
  if (origin) {
    if (origin !== allowedOrigin && origin !== "https://crm.supermangobd.com") return reply({ error: "ORIGIN_DENIED" }, 403);
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type");
    headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  }
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "GET") return reply({ error: "METHOD_NOT_ALLOWED" }, 405);
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "NOT_AUTHORIZED" }, 401);
  const base = env("SUPABASE_URL");
  const key = env("SUPABASE_ANON_KEY");
  if (!base || !key) return reply({ error: "SERVER_CONFIG_REQUIRED" }, 503);
  try {
    const auth = await fetcher(base + "/rest/v1/rpc/sm_live_inbox_admin_v22", {
      method: "POST",
      headers: { apikey: key, Authorization: authorization, "Content-Type": "application/json" },
      body: JSON.stringify({ p_op: "list", p: {} }),
      signal: AbortSignal.timeout(5000)
    });
    await auth.body?.cancel();
    if (!auth.ok) return reply({ error: auth.status >= 500 ? "AUTH_UNAVAILABLE" : "NOT_AUTHORIZED" }, auth.status >= 500 ? 503 : 403);
  } catch {
    return reply({ error: "AUTH_UNAVAILABLE" }, 503);
  }

  const url = new URL(request.url);
  const op = url.searchParams.get("op") ?? "status";
  const token = env("SM_META_ADS_READ_TOKEN");
  const account = env("SM_META_AD_ACCOUNT_ID");
  const version = env("SM_META_GRAPH_VERSION");
  const adsConfigured = Boolean(token && /^act_\d+$/.test(account ?? "") && /^v\d+\.0$/.test(version ?? ""));
  if (op === "status") {
    const channels = ["messenger", "whatsapp"].map(channel => {
      const prefix = "SM_LIVE_" + channel.toUpperCase() + "_";
      const keys = ["APP_SECRET", "VERIFY_TOKEN", "ACCOUNT_REF"];
      if (channel === "whatsapp") keys.push("WABA_REF");
      return {
        channel,
        present: Object.fromEntries(keys.map(key => [key, Boolean(env(prefix + key))])),
        ingestionEnabled: env(prefix + "ENABLED") === "true"
      };
    });
    return reply({
      channels,
      adsConfigured,
      datasetMatches: env("META_DATASET_ID") === Dataset,
      capiTokenPresent: Boolean(env("META_CAPI_ACCESS_TOKEN"))
    });
  }
  if (op === "lead_form") {
    const pageToken=env("SM_LIVE_LEADGEN_PAGE_ACCESS_TOKEN"), graph=env("SM_LIVE_LEADGEN_GRAPH_VERSION"), form=env("SM_LIVE_LEADGEN_FORM_ID"), page=env("SM_LIVE_MESSENGER_ACCOUNT_REF");
    if(!pageToken||!/^v\d+\.0$/.test(graph??"")||!/^\d{1,30}$/.test(form??"")||!/^\d{1,30}$/.test(page??""))return reply({error:"LEAD_FORM_CONFIGURATION_REQUIRED"},503);
    try{
      const endpoint=new URL("https://graph.facebook.com/"+graph+"/"+form);
      endpoint.searchParams.set("fields","id,page_id,name,status,questions,privacy_policy_url,legal_content");
      const response=await fetcher(endpoint,{method:"GET",headers:{Authorization:"Bearer "+pageToken},redirect:"error",signal:AbortSignal.timeout(9000)});
      if(!response.ok){
        let detail={};try{detail=(await response.json())?.error||{}}catch{}
        const code=Number.isSafeInteger(detail.code)?detail.code:null,sub=Number.isSafeInteger(detail.error_subcode)?detail.error_subcode:null;
        const reason=code===190||code===102?"TOKEN_INVALID_OR_EXPIRED":code===10||code===200||code===294?"PERMISSION_DENIED":code===100?"PARAMETER_OR_OBJECT_ACCESS":response.status===429||[4,17,32,613].includes(code)?"RATE_LIMIT":response.status>=500?"PROVIDER_SERVER_ERROR":"PROVIDER_REJECTED";
        return reply({error:"LEAD_FORM_"+reason+" ("+graph+", HTTP "+response.status+(code!==null?", Meta "+code:"")+(sub!==null?", subcode "+sub:"")+")",provider_status:response.status,provider_code:code,provider_subcode:sub},502)
      }
      const raw=await response.json();
      if(String(raw.id)!==form||String(raw.page_id)!==page||!Array.isArray(raw.questions)||raw.questions.length>64)return reply({error:"LEAD_FORM_IDENTITY_OR_SCHEMA_UNVERIFIED"},502);
      const bounded=v=>typeof v==="string"?v.slice(0,1024):"";
      const questions=raw.questions.map(q=>({key:bounded(q?.key),type:bounded(q?.type),label:bounded(q?.label)}));
      const legal=raw.legal_content&&typeof raw.legal_content==="object"?raw.legal_content:null;
      return reply({form_id:form,page_id:page,name:bounded(raw.name),status:bounded(raw.status),questions,privacy_policy_present:typeof raw.privacy_policy_url==="string"&&/^https:\/\//i.test(raw.privacy_policy_url),legal_content_returned:!!legal,legal_content_keys:legal?Object.keys(legal).slice(0,30):[],consent_status:"OWNER_REVIEW_REQUIRED",checked_at:new Date().toISOString()});
    }catch(e){return reply({error:(e?.name==="TimeoutError"||e?.name==="AbortError"?"LEAD_FORM_PROVIDER_TIMEOUT":"LEAD_FORM_NETWORK_OR_RESPONSE_ERROR")+" ("+graph+")"},502)}
  }
  if(op==="messenger_profile"){
    const thread=url.searchParams.get("thread"),page=env("SM_LIVE_MESSENGER_ACCOUNT_REF"),graph=env("SM_LIVE_LEADGEN_GRAPH_VERSION"),pageToken=env("SM_LIVE_LEADGEN_PAGE_ACCESS_TOKEN");
    if(typeof thread!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(thread))return reply({error:"INVALID_THREAD"},400);
    if(!pageToken||!/^\d{1,30}$/.test(page??"")||!/^v\d+\.0$/.test(graph??""))return reply({error:"MESSENGER_PROFILE_CONFIGURATION_REQUIRED"},503);
    try{
      const refResponse=await fetcher(base+"/rest/v1/rpc/sm_inbox_context_v1",{method:"POST",headers:{apikey:key,Authorization:authorization,"Content-Type":"application/json"},body:JSON.stringify({p_op:"provider_ref",p_thread:thread}),signal:AbortSignal.timeout(5000)});
      if(!refResponse.ok){await refResponse.body?.cancel();return reply({error:"THREAD_PROFILE_ACCESS_DENIED"},403)}
      const ref=await refResponse.json();
      if(ref.thread_id!==thread||ref.account_ref!==page||!/^\d{1,30}$/.test(ref.sender_ref??""))return reply({error:"THREAD_IDENTITY_MISMATCH"},502);
      // Read the Page's own authorized conversations; only return the exact selected participant.
      // No contact email, unrelated name, or consent inference is returned or persisted.
      let after=null,name=null;const cursors=new Set();
      for(let i=0;i<3;i++){
        const ep=new URL("https://graph.facebook.com/"+graph+"/"+page+"/conversations");
        for(const [k,v] of Object.entries({platform:"messenger",fields:"id,participants{id,name},updated_time",limit:"25"}))ep.searchParams.set(k,v);
        if(after)ep.searchParams.set("after",after);
        const p=await fetcher(ep,{method:"GET",headers:{Authorization:"Bearer "+pageToken},redirect:"error",signal:AbortSignal.timeout(5000)});
        if(!p.ok){let e={};try{e=(await p.json())?.error||{}}catch{}const n=Number.isSafeInteger(e.code)?e.code:null;return reply({error:"MESSENGER_CONVERSATION_UNAVAILABLE (HTTP "+p.status+(n!==null?", Meta "+n:"")+")"},502)}
        const data=await p.json();
        if(!Array.isArray(data.data)||data.data.length>25)return reply({error:"INVALID_CONVERSATION_RESPONSE"},502);
        for(const row of data.data){
          const ps=row?.participants?.data;
          if(!Array.isArray(ps)||ps.length!==2||row.participants.paging?.next)continue;
          if(ps.filter(x=>x?.id===page).length!==1||ps.filter(x=>x?.id===ref.sender_ref).length!==1||ref.sender_ref===page)continue;
          const n=ps.find(x=>x.id===ref.sender_ref).name;
          if(typeof n!=="string"||!n.trim()||Array.from(n.trim()).length>150||/[\u0000-\u001f\u007f]/.test(n))continue;
          if(name!==null&&name!==n.trim())return reply({error:"CONFLICTING_PARTICIPANT_NAMES"},502);
          name=n.trim();
        }
        if(name!==null)break;
        if(!data.paging?.next)return reply({error:"PARTICIPANT_NOT_FOUND"},404);
        after=data.paging?.cursors?.after;
        if(typeof after!=="string"||!/^[A-Za-z0-9_=-]{1,512}$/.test(after)||cursors.has(after))return reply({error:"INVALID_CONVERSATION_PAGINATION"},502);
        cursors.add(after);
      }
      if(name===null)return reply({error:"PARTICIPANT_SCAN_LIMIT"},404);
      return reply({thread_id:thread,display_name:name,name_source:"meta_reported",checked_at:new Date().toISOString(),consent_status:"UNVERIFIED",saved:false});
    }catch{return reply({error:"MESSENGER_PROFILE_UNAVAILABLE"},502)}
  }
  if(op==="ad_intelligence"){
    if(!adsConfigured)return reply({error:"ADS_CONFIGURATION_REQUIRED"},503);
    const from=url.searchParams.get("from"),to=url.searchParams.get("to"),date=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
    const today=new Date(Date.now()+21600000).toISOString().slice(0,10);
    if(!date(from)||!date(to)||from>to||to>today||(Date.parse(to)-Date.parse(from))/86400000>30)return reply({error:"INVALID_DATE_RANGE"},400);
    const out=[],seen=new Set(),cursors=new Set(),id=s=>typeof s==="string"&&/^\d{1,30}$/.test(s),bounded=s=>typeof s==="string"?s.slice(0,256):"";
    const count=x=>typeof x==="string"&&/^\d+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null;
    const money=x=>typeof x==="string"&&/^\d{1,12}(?:\.\d{1,2})?$/.test(x)?Math.round(Number(x)*100):null;
    let after=null,complete=false,currency=null;
    try{
      for(let page=0;page<5;page++){
        const ep=new URL("https://graph.facebook.com/"+version+"/"+account+"/insights");
        for(const [k,v] of Object.entries({level:"ad",fields:"account_currency,ad_id,ad_name,adset_id,adset_name,campaign_id,campaign_name,date_start,date_stop,spend,impressions,reach,inline_link_clicks,actions",time_range:JSON.stringify({since:from,until:to}),limit:"100"}))ep.searchParams.set(k,v);
        if(after)ep.searchParams.set("after",after);
        const resp=await fetcher(ep,{method:"GET",headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(9000)});
        if(!resp.ok){let e={};try{e=(await resp.json())?.error||{}}catch{}const n=Number.isSafeInteger(e.code)?e.code:null;return reply({error:"META_AD_REPORT_REJECTED (HTTP "+resp.status+(n!==null?", Meta "+n:"")+")"},502)}
        const d=await resp.json();
        if(!Array.isArray(d.data)||d.data.length>100)return reply({error:"INVALID_AD_REPORT"},502);
        for(const x of d.data){
          const cost=money(x.spend),impressions=count(x.impressions),clicks=count(x.inline_link_clicks??"0"),reach=x.reach==null?null:count(x.reach);
          const leads=(Array.isArray(x.actions)?x.actions:[]).filter(a=>a?.action_type==="lead");
          const reported=leads.length===0?0:leads.length===1?count(leads[0].value):null;
          if(!id(x.ad_id)||!id(x.adset_id)||!id(x.campaign_id)||seen.has(x.ad_id)||x.date_start!==from||x.date_stop!==to||!/^[A-Z]{3}$/.test(x.account_currency??"")||cost===null||impressions===null||clicks===null||reported===null||(currency&&currency!==x.account_currency))return reply({error:"INVALID_OR_INCONSISTENT_AD_REPORT"},502);
          currency=x.account_currency;seen.add(x.ad_id);out.push({ad_id:x.ad_id,ad_name:bounded(x.ad_name),adset_id:x.adset_id,adset_name:bounded(x.adset_name),campaign_id:x.campaign_id,campaign_name:bounded(x.campaign_name),spend_minor:cost,impressions,link_clicks:clicks,reach,meta_leads:reported});
        }
        if(!d.paging?.next){complete=true;break}
        after=d.paging?.cursors?.after;
        if(typeof after!=="string"||!/^[A-Za-z0-9_=-]{1,512}$/.test(after)||cursors.has(after))return reply({error:"INVALID_PROVIDER_PAGINATION"},502);
        cursors.add(after);
      }
      if(!complete)return reply({error:"AD_REPORT_PAGE_LIMIT_REDUCE_DATE_RANGE"},502);
      const db=await fetcher(base+"/rest/v1/rpc/sm_meta_quality_period_v1",{method:"POST",headers:{apikey:key,Authorization:authorization,"Content-Type":"application/json"},body:JSON.stringify({p_from:from,p_to:to}),signal:AbortSignal.timeout(5000)});
      if(!db.ok){await db.body?.cancel();return reply({error:"CRM_QUALITY_REPORT_UNAVAILABLE"},502)}
      const quality=await db.json();
      if(!Array.isArray(quality)||quality.length>10000)return reply({error:"INVALID_CRM_QUALITY_REPORT"},502);
      const map=new Map();
      for(const q of quality){if(!id(q.ad_id)||map.has(q.ad_id)||!["paid","fake","qualified","suspicious"].every(k=>Number.isSafeInteger(q[k])&&q[k]>=0)||q.fake+q.qualified+q.suspicious>q.paid)return reply({error:"INVALID_CRM_QUALITY_REPORT"},502);map.set(q.ad_id,q)}
      const rows=out.map(x=>{const q=map.get(x.ad_id);map.delete(x.ad_id);return {...x,crm_paid:q?.paid??0,fake:q?.fake??0,qualified:q?.qualified??0,suspicious:q?.suspicious??0}});
      return reply({from,to,currency,rows,unmatched_crm:[...map.values()],complete:true,partial_today:to===today,checked_at:new Date().toISOString(),account});
    }catch{return reply({error:"META_OR_CRM_INTELLIGENCE_UNAVAILABLE"},502)}
  }
  const period = url.searchParams.get("period") ?? "last_7d";
  const after = url.searchParams.get("after");
  if (op !== "insights" || !periods.has(period) || (after !== null && !/^[A-Za-z0-9_=-]{1,512}$/.test(after))) {
    return reply({ error: "INVALID_REPORT_REQUEST" }, 400);
  }
  if (!adsConfigured) return reply({ error: "ADS_CONFIGURATION_REQUIRED" }, 503);
  const endpoint = new URL("https://graph.facebook.com/" + version + "/" + account + "/insights");
  for (const [key, value] of Object.entries({
    fields: fields.join(","), level: "campaign", date_preset: period, limit: "100"
  })) endpoint.searchParams.set(key, value);
  if (after) endpoint.searchParams.set("after", after);

  try {
    const result = await fetcher(endpoint, {
      method: "GET",
      headers: { Authorization: "Bearer " + token },
      redirect: "error",
      signal: AbortSignal.timeout(9000)
    });
    if (!result.ok) {
      await result.body?.cancel();
      return reply({ error: "META_INSIGHTS_UNAVAILABLE" }, 502);
    }
    const data = await result.json();
    if (!Array.isArray(data.data) || data.data.length > 100) return reply({ error: "INVALID_PROVIDER_REPORT" }, 502);
    return reply({
      period,
      rows: data.data.map(row => Object.fromEntries(fields.filter(key => row[key] !== undefined).map(key => [key, row[key]]))),
      after: data.paging?.next ? data.paging.cursors?.after ?? null : null
    });
  } catch {
    return reply({ error: "META_INSIGHTS_UNAVAILABLE" }, 502);
  }
}
