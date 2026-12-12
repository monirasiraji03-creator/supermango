const id=x=>typeof x==="string"&&/^\d{1,30}$/.test(x);
const ver=x=>typeof x==="string"&&/^v\d{1,2}\.0$/.test(x);
const validKey=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const okNum=x=>Number.isSafeInteger(x)&&x>=0;
const response=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function handle(req,env,fetcher=fetch,clock=Date.now){
 if(req.method!=="POST")return response({error:"METHOD_NOT_ALLOWED"},405);
 const secret=req.headers.get("x-sm-health-key"),mode=new URL(req.url).searchParams.get("mode");
 if(!validKey(secret)||!["health","reconcile"].includes(mode))return response({error:"NOT_AUTHORIZED"},401);
 const base=env("SUPABASE_URL"),key=env("SUPABASE_SERVICE_ROLE_KEY");
 if(!base||!key)return response({error:"SERVER_CONFIG_REQUIRED"},503);
 const serviceHeaders={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"};
 const request=(url,opts={},ms=9000)=>fetcher(url,{...opts,redirect:"error",signal:AbortSignal.timeout(ms)});
 const rpc=async(op,run=null,data={})=>{const r=await request(base+"/rest/v1/rpc/sm_credential_health_worker_v1",{method:"POST",headers:serviceHeaders,body:JSON.stringify({p_op:op,p_key:secret,p_mode:mode,p_run:run,p_data:data})});if(!r.ok){await r.body?.cancel();throw Error("RPC_REJECTED")}return r.json()};
 let claim;try{claim=await rpc("claim")}catch{return response({error:"NOT_AUTHORIZED_OR_DATABASE_UNAVAILABLE"},403)}
 if(claim.busy)return response({status:"busy"});
 const run=claim.run_id;if(typeof run!=="string"||!/^[a-f0-9-]{36}$/.test(run))return response({error:"INVALID_RUN"},502);
 const app=env("SM_LIVE_MESSENGER_REPLY_APP_ID"),appSecret=env("SM_LIVE_MESSENGER_APP_SECRET"),page=env("SM_LIVE_MESSENGER_ACCOUNT_REF"),form=env("SM_LIVE_LEADGEN_FORM_ID"),leadToken=env("SM_LIVE_LEADGEN_PAGE_ACCESS_TOKEN"),leadVer=env("SM_LIVE_LEADGEN_GRAPH_VERSION"),replyToken=env("SM_LIVE_MESSENGER_REPLY_PAGE_ACCESS_TOKEN"),replyVer=env("SM_LIVE_MESSENGER_REPLY_GRAPH_VERSION")||leadVer,adsToken=env("SM_META_ADS_READ_TOKEN"),adsVer=env("SM_META_GRAPH_VERSION"),adAccount=env("SM_META_AD_ACCOUNT_ID");
 const graph=async(v,path,token,params={})=>{if(!ver(v)||!token)throw Error("CONFIG_REQUIRED");const u=new URL("https://graph.facebook.com/"+v+"/"+path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);const r=await request(u,{method:"GET",headers:{Authorization:"Bearer "+token}});let j;try{j=await r.json()}catch{return {ok:false,http:r.status,code:null,subcode:null}}if(!r.ok||j.error)return {ok:false,http:r.status,code:okNum(j.error?.code)?j.error.code:null,subcode:okNum(j.error?.error_subcode)?j.error.error_subcode:null};return {ok:true,data:j}};
 const err=(r)=>({status:r.code===190||r.code===102?"invalid":"unavailable",http:r.http,meta_code:r.code,meta_subcode:r.subcode});
 const check=async(token,v,scopes,probe)=>{if(!token||!ver(v)||!id(app)||!appSecret)return {status:"unavailable",reason:"CONFIG_REQUIRED"};try{
   const r=await graph(v,"debug_token",app+"|"+appSecret,{input_token:token});if(!r.ok)return err(r);const d=r.data?.data;
   if(d?.is_valid!==true||String(d?.app_id)!==app)return {status:"invalid",reason:"INVALID_TOKEN_OR_APP"};
   const exp=okNum(d.expires_at)?d.expires_at:null,access=okNum(d.data_access_expires_at)?d.data_access_expires_at:null,now=Math.floor(clock()/1000),positive=[exp,access].filter(x=>x>0),days=positive.length?Math.floor((Math.min(...positive)-now)/86400):null;
   const common={expires_at:exp,data_access_expires_at:access,days_remaining:days,missing_scopes:scopes.filter(s=>!Array.isArray(d.scopes)||!d.scopes.includes(s))};
   if(common.missing_scopes.length||days!==null&&days<0)return {...common,status:"invalid",reason:"EXPIRED_OR_SCOPE_MISSING"};
   const p=await probe();if(!p.ok)return {...common,...err(p)};if(p.match!==true)return {...common,status:"invalid",reason:"ASSET_MISMATCH"};
   return {...common,status:days!==null&&days<=28||exp===null||access===null?"warning":"healthy",probe:"passed"};
 }catch{return {status:"unavailable",reason:"PROBE_FAILED"}}};
 let result;
 try{
 if(mode==="health"){
   const pageProbe=(t,v)=>async()=>{const r=await graph(v,"me",t,{fields:"id"});return r.ok?{ok:true,match:r.data.id===page}:r};
   const [lead,reply,ads]=await Promise.all([
     check(leadToken,leadVer,["leads_retrieval"],async()=>{if(!id(form)||!id(page))throw Error("CONFIG_REQUIRED");const p=await pageProbe(leadToken,leadVer)();if(!p.ok||!p.match)return p;const r=await graph(leadVer,form,leadToken,{fields:"id,page_id,status"});return r.ok?{ok:true,match:r.data.id===form&&r.data.page_id===page&&r.data.status==="ACTIVE"}:r}),
     check(replyToken,replyVer,["pages_messaging"],pageProbe(replyToken,replyVer)),
     check(adsToken,adsVer,["ads_read"],async()=>{if(!/^act_\d{1,30}$/.test(adAccount??""))throw Error("CONFIG_REQUIRED");const r=await graph(adsVer,adAccount,adsToken,{fields:"id,account_status"});return r.ok?{ok:true,match:r.data.id===adAccount&&Number(r.data.account_status)===1}:r})
   ]);
   const whatsapp=env("SM_LIVE_WHATSAPP_ENABLED")==="true"?{status:"unavailable",reason:"LIVE_TOKEN_PROBE_NOT_IMPLEMENTED"}:{status:"disabled"};
   const profile={status:"warning",reason:"CUSTOMER_PROFILE_PERMISSION_NOT_VERIFIED",credential_status:lead.status};
   const statuses=[lead,reply,ads,whatsapp,profile].map(x=>x.status);
   result={status:statuses.includes("invalid")?"invalid":statuses.includes("unavailable")?"unavailable":statuses.includes("warning")?"warning":"healthy",services:{leadgen:lead,messenger_reply:reply,ads:ads,messenger_profile:profile,whatsapp},checked_at:new Date(clock()).toISOString()};
 }else{
   if(env("SM_LIVE_LEADGEN_ENABLED")!=="true"){result={status:"disabled",reason:"LEADGEN_DISABLED"}}
   else if(!id(form)||!id(page)||!leadToken||!ver(leadVer)){result={status:"unavailable",reason:"CONFIG_REQUIRED"}}
   else{
    const verify=await graph(leadVer,form,leadToken,{fields:"id,page_id,status"});
    if(!verify.ok)result=err(verify);
    else if(verify.data.id!==form||verify.data.page_id!==page||verify.data.status!=="ACTIVE")result={status:"invalid",reason:"FORM_SCOPE_MISMATCH"};
    else{
     let cursor=null,complete=false,failed=null;const all=new Set(),seen=new Set();let excluded=0;
     for(let n=0;n<5;n++){
      const params={fields:"id,ad_id,is_organic",limit:"100"};if(cursor)params.after=cursor;
      const r=await graph(leadVer,form+"/leads",leadToken,params);if(!r.ok){failed=err(r);break}
      if(!Array.isArray(r.data.data)||r.data.data.length>100){failed={status:"unavailable",reason:"INVALID_LEAD_LIST"};break}
      for(const x of r.data.data){if(!id(x.id)){failed={status:"unavailable",reason:"INVALID_LEAD_ID"};break}if(x.is_organic===false&&id(x.ad_id))all.add(x.id);else excluded++}
      if(failed)break;if(!r.data.paging?.next){complete=true;break}
      cursor=r.data.paging?.cursors?.after;if(typeof cursor!=="string"||!/^[A-Za-z0-9_=-]{1,512}$/.test(cursor)||seen.has(cursor)){failed={status:"unavailable",reason:"INVALID_PAGINATION"};break}seen.add(cursor);
     }
     const q=await rpc("queue",run,{ids:[...all]});if(!Array.isArray(q.ids)||q.ids.length>20||!q.ids.every(id))throw Error("QUEUE_INVALID");
     let imported=0,duplicates=0,skipped=0,backfillFailed=false;
     if(q.ids.length){try{const r=await request(base+"/functions/v1/sm-live-message-inbox/leadgen-backfill",{method:"POST",headers:serviceHeaders,body:JSON.stringify({lead_ids:q.ids})},40000);if(!r.ok){await r.body?.cancel();throw Error("BACKFILL_FAILED")}const j=await r.json();if(![j.accepted,j.duplicates,j.skipped].every(okNum)||j.accepted+j.duplicates+j.skipped!==q.ids.length)throw Error("BACKFILL_UNVERIFIED");imported=j.accepted;duplicates=j.duplicates;skipped=j.skipped}catch{backfillFailed=true}}
     result={status:failed?failed.status:!complete||backfillFailed||skipped?"partial":"healthy",scan_complete:complete,scan_paid:all.size,excluded,attempted:q.ids.length,imported,duplicates,skipped,backfill_failed:backfillFailed,...(failed?{scan_error:failed}:{})};
    }
   }
 }
 }catch{result={status:"unavailable",reason:"RUN_FAILED"}}
 try{const saved=await rpc("finish",run,result);return response({status:saved.result?.status??result.status,mode,recorded:saved.ok===true})}catch{return response({error:"RESULT_PERSISTENCE_FAILED"},502)}
}
