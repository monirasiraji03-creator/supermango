const id=x=>typeof x==="string"&&/^\d{1,30}$/.test(x);
const conv=x=>typeof x==="string"&&/^t_\d{1,30}$/.test(x);
const uuid=x=>typeof x==="string"&&/^[a-f0-9-]{36}$/i.test(x);
const cursor=x=>typeof x==="string"&&/^[A-Za-z0-9_=-]{1,512}$/.test(x);
const name=x=>typeof x==="string"&&x.trim()&&Array.from(x.trim()).length<=150&&!/[\u0000-\u001f\u007f]/.test(x);
const response=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function handle(req,env,fetcher=fetch,clock=Date.now){
 if(req.method!=="POST")return response({error:"METHOD_NOT_ALLOWED"},405);
 const secret=req.headers.get("x-sm-sync-key");
 if(!secret||!/^[a-f0-9]{64}$/.test(secret))return response({error:"NOT_AUTHORIZED"},401);
 const base=env("SUPABASE_URL"),key=env("SUPABASE_SERVICE_ROLE_KEY");
 if(!base||!key)return response({error:"SERVER_CONFIG_REQUIRED"},503);
 const h={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"};
 const rpc=async(op,run=null,data={})=>{const r=await fetcher(base+"/rest/v1/rpc/sm_messenger_auto_worker_v1",{method:"POST",headers:h,body:JSON.stringify({p_op:op,p_key:secret,p_run:run,p_data:data}),redirect:"error",signal:AbortSignal.timeout(8000)});if(!r.ok){await r.body?.cancel();throw Error("RPC_REJECTED")}return r.json()};
 let claim;try{claim=await rpc("claim")}catch{return response({error:"NOT_AUTHORIZED_OR_DATABASE_UNAVAILABLE"},403)}
 if(claim.busy)return response({status:"busy"});
 const run=claim.run_id;if(!uuid(run)||!Array.isArray(claim.threads)||claim.threads.length>10)return response({error:"INVALID_CLAIM"},502);
 const page=env("SM_LIVE_MESSENGER_ACCOUNT_REF"),token=env("SM_LIVE_LEADGEN_PAGE_ACCESS_TOKEN"),version=env("SM_LIVE_LEADGEN_GRAPH_VERSION");
 const graph=async(path,params)=>{const u=new URL("https://graph.facebook.com/"+version+"/"+path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);const r=await fetcher(u,{method:"GET",headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(6000)});let d;try{d=await r.json()}catch{return {ok:false,http:r.status}}if(!r.ok||d.error)return {ok:false,http:r.status,code:Number.isSafeInteger(d.error?.code)?d.error.code:null,subcode:Number.isSafeInteger(d.error?.error_subcode)?d.error.error_subcode:null};return {ok:true,d}};
 let result={status:"healthy",selected:claim.threads.length,matched:0,names:0,inbound:0,outbound:0,duplicates:0,ambiguous:0,history_unavailable:0,partial:0,unmatched:0,test_skipped:0,errors:0};
 try{
 if(env("SM_LIVE_MESSENGER_ENABLED")!=="true")result.status="disabled";
 else if(!id(page)||!token||!/^v\d{1,2}\.0$/.test(version??"")){result.status="unavailable";result.reason="CONFIG_REQUIRED"}
 else if(claim.threads.length){
  const threads=claim.threads.filter(t=>uuid(t.id)&&id(t.sender_ref)&&t.account_ref===page&&t.sender_ref!==page);
  result.unmatched=claim.threads.length-threads.length;
  const wanted=new Set(threads.map(t=>t.sender_ref)),found=new Map(),conflicts=new Set();
  let after=null;const seen=new Set();
  for(let i=0;i<3;i++){
   const p={platform:"messenger",fields:"id,participants{id,name}",limit:"25"};if(after)p.after=after;
   const r=await graph(page+"/conversations",p);
   if(!r.ok){result.status="unavailable";result.provider_error={http:r.http,code:r.code,subcode:r.subcode};break}
   if(!Array.isArray(r.d.data)||r.d.data.length>25)throw Error("INVALID_CONVERSATIONS");
   for(const c of r.d.data){
    const ps=c?.participants?.data;if(!conv(c?.id)||!Array.isArray(ps)||ps.length!==2||c.participants.paging?.next||ps.filter(p=>p?.id===page).length!==1)continue;
    const p=ps.find(p=>p.id!==page);if(!wanted.has(p?.id)||!name(p.name))continue;
    if(found.has(p.id)&&found.get(p.id).id!==c.id){conflicts.add(p.id);continue}
    found.set(p.id,{id:c.id,name:p.name.trim()})
   }
   if(found.size===wanted.size||!r.d.paging?.next)break;
   after=r.d.paging?.cursors?.after;if(!cursor(after)||seen.has(after))throw Error("PAGINATION_INVALID");seen.add(after)
  }
  if(result.status!=="unavailable"){
   for(const t of threads){
    const c=found.get(t.sender_ref);
    if(!c||conflicts.has(t.sender_ref)){result.unmatched++;continue}
    result.matched++;let messages=[],status="partial",after=null;const seen=new Set();
    try{
     for(let i=0;i<2;i++){
      const p={fields:"id,created_time,from{id},to{id},message",limit:"25"};if(after)p.after=after;
      const r=await graph(c.id+"/messages",p);
      if(!r.ok){status="history_unavailable";result.provider_error={http:r.http,code:r.code,subcode:r.subcode};break}
      if(!Array.isArray(r.d.data)||r.d.data.length>25){status="partial";break}
      let unsupported=false;
      for(const m of r.d.data){
       const from=m?.from?.id,to=m?.to?.data,at=Date.parse(m?.created_time);
       if(!Array.isArray(to)||to.length!==1||!((from===page&&to[0]?.id===t.sender_ref)||(from===t.sender_ref&&to[0]?.id===page))){unsupported=true;continue}
       if(typeof m.id!=="string"||m.id.length>512||!/^m_[A-Za-z0-9_=-]+$/.test(m.id)||typeof m.message!=="string"||!m.message||Array.from(m.message).length>4000||!Number.isFinite(at)||at>clock()+300000){unsupported=true;continue}
       messages.push({id:m.id,body:m.message,at:new Date(at).toISOString(),direction:from===page?"outgoing":"incoming"})
      }
      if(unsupported){status="partial";break}
      if(!r.d.paging?.next){status="complete";break}
      after=r.d.paging?.cursors?.after;if(!cursor(after)||seen.has(after))break;seen.add(after)
     }
    }catch{status="history_unavailable"}
    // Keep name recovery independent of history access.
    try{const r=await rpc("sync",run,{thread_id:t.id,page,sender:t.sender_ref,name:c.name,conversation_ref:c.id,status,messages});
      if(r.test_skipped){result.test_skipped++;continue}
      for(const k of ["names","inbound","outbound","duplicates","ambiguous"]){if(!Number.isSafeInteger(r[k])||r[k]<0)throw Error("INVALID_SYNC_RESULT");result[k]+=r[k]}
      if(status==="history_unavailable")result.history_unavailable++;
      else if(r.status!=="complete"||r.ambiguous)result.partial++;
    }catch{result.errors++}
   }
   if(result.errors||result.unmatched||result.partial||result.history_unavailable)result.status="partial";
  }
 }
 }catch{result.status="unavailable";result.reason="SYNC_FAILED"}
 try{await rpc("finish",run,result);return response({status:result.status,recorded:true})}catch{return response({error:"RESULT_PERSISTENCE_FAILED"},502)}
}
