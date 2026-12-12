import {createHmac} from "node:crypto";
import {Buffer} from "node:buffer";
const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const id=x=>typeof x==="string"&&/^[0-9]{1,30}$/.test(x);
const version=x=>typeof x==="string"&&/^v[0-9]{1,2}\.0$/.test(x);
const proof=(secret,token)=>createHmac("sha256",secret).update(token).digest("hex");
async function body(req){const reader=req.body?.getReader();if(!reader)throw Error("BODY");let n=0;const chunks=[];try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>16000){await reader.cancel();throw Error("SIZE")}chunks.push(Buffer.from(value))}return JSON.parse(Buffer.concat(chunks).toString("utf8"))}finally{reader.releaseLock()}}
export async function handle(req,env,fetcher=fetch,now=Date.now){
 const origin=env("SM_LIVE_WHATSAPP_REPLY_ORIGIN"), actual=req.headers.get("origin");
 const h={"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"};
 const out=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:h});
 let good=false;try{const u=new URL(origin);good=u.protocol==="https:"&&u.origin===origin&&actual===origin}catch{}
 if(!good)return out({error:"ORIGIN_DENIED"},403);
 h["Access-Control-Allow-Origin"]=origin;h["Access-Control-Allow-Headers"]="authorization,apikey,content-type,x-client-info";h["Access-Control-Allow-Methods"]="POST, OPTIONS";
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:h});
 if(req.method!=="POST")return out({error:"METHOD_NOT_ALLOWED"},405);
 const auth=req.headers.get("authorization")||"", base=env("SUPABASE_URL"), key=env("SUPABASE_SERVICE_ROLE_KEY");
 if(!base||!key)return out({error:"SERVER_CONFIG_REQUIRED"},503);
 if(!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(auth)||auth.length>12000)return out({error:"NOT_AUTHORIZED"},401);
 const request=(url,options)=>fetcher(url,{...options,redirect:"error",signal:AbortSignal.timeout(8000)});
 let actor,session;
 try{const r=await request(base+"/auth/v1/user",{headers:{apikey:key,Authorization:auth}});if(!r.ok)return out({error:"NOT_AUTHORIZED"},401);const u=await r.json();const c=JSON.parse(Buffer.from(auth.split(".")[1],"base64url").toString("utf8"));if(!uuid(u.id)||c.sub!==u.id||!uuid(c.session_id)||c.role!=="authenticated"||u.is_anonymous===true)return out({error:"NOT_AUTHORIZED"},401);actor=u.id;session=c.session_id}catch{return out({error:"NOT_AUTHORIZED"},401)}
 let p;try{p=await body(req)}catch{return out({error:"INVALID_BODY"},400)}
 if(!p||typeof p!=="object"||Array.isArray(p)||!uuid(p.thread_id)||!["history","check","send"].includes(p.op)||Object.keys(p).some(k=>!["op","thread_id","request_id","text"].includes(k)))return out({error:"INVALID_REQUEST"},400);
 const rpc=async(op,extra={})=>{const r=await request(base+"/rest/v1/rpc/sm_whatsapp_reply_v1",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_op:op,p_actor:actor,p_session:session,p_thread:p.thread_id,...extra})});if(!r.ok){let code="DATABASE_REJECTED";try{const j=await r.json();if(["NOT_AUTHORIZED","THREAD_NOT_FOUND","WINDOW_CLOSED","INVALID_REPLY","REQUEST_MISMATCH"].includes(j.message))code=j.message}catch{}throw Error(code)}return r.json()};
 let hist;try{hist=await rpc("history")}catch(e){return out({error:e.message==="NOT_AUTHORIZED"?"NOT_AUTHORIZED":"THREAD_UNAVAILABLE"},403)}
 const testAllowed=p.thread_id==="a96df4eb-964d-45a2-a14a-6f63f6cfacc9";
 const customerAllowed=false;
 const allowed=testAllowed||customerAllowed;
 const mode=testAllowed?"owner_test":customerAllowed?"customer_live":"closed";
 const enabled=env("SM_LIVE_WHATSAPP_REPLY_ENABLED")==="true"&&allowed;
 if(p.op==="history")return out({eligible:hist.eligible,rows:hist.rows,enabled,test_allowed:testAllowed,reply_allowed:allowed,mode});
 if(!allowed)return out({error:"TEST_THREAD_ONLY"},403);
 const page=env("SM_LIVE_WHATSAPP_ACCOUNT_REF"),app=(env("SM_LIVE_WHATSAPP_REPLY_APP_ID")||env("SM_META_APP_ID")||"1616485546469216"),secret=env("SM_LIVE_WHATSAPP_APP_SECRET"),pageToken=env("SM_LIVE_WHATSAPP_REPLY_ACCESS_TOKEN"),graph=env("SM_LIVE_WHATSAPP_REPLY_GRAPH_VERSION")||env("SM_LIVE_LEADGEN_GRAPH_VERSION")||env("SM_META_GRAPH_VERSION");
 if(!id(page)||!id(app)||!secret||secret.length<16||!pageToken||pageToken.length<20||!version(graph))return out({error:"TOKEN_CONFIG_REQUIRED"},503);
 if(p.op==="send"&&(!enabled||!hist.eligible))return out({error:enabled?"WINDOW_CLOSED":"REPLY_DISABLED"},403);
 const waba=env("SM_LIVE_WHATSAPP_WABA_REF");
 if(page!=="1511035505427628"||waba!=="1895257328135413"||app!=="1616485546469216")return out({error:"PRODUCTION_IDENTITY_MISMATCH"},403);
 const root="https://graph.facebook.com/"+graph;
 let expiry=null;
 let gate="META_DEBUG_UNAVAILABLE";
 try{
 const inspect=new URL(root+"/debug_token");
 const r=await request(inspect,{method:"POST",body:new URLSearchParams({method:"GET",input_token:pageToken}),headers:{Authorization:"Bearer "+app+"|"+secret}});
 gate="META_DEBUG_REJECTED";if(!r.ok)throw Error("TOKEN");
 const x=(await r.json()).data;
 gate="PAGE_TOKEN_INVALID";if(x?.is_valid!==true)throw Error("TOKEN");
 gate="PAGE_TOKEN_APP_MISMATCH";if(String(x.app_id)!==app)throw Error("TOKEN");
 gate="PAGES_MESSAGING_MISSING";if(!Array.isArray(x.scopes)||!x.scopes.includes("whatsapp_business_messaging"))throw Error("TOKEN");
 expiry=x.expires_at;
 gate="PAGE_TOKEN_EXPIRED";if(!Number.isSafeInteger(expiry)||expiry<0)throw Error("TOKEN");if([x.expires_at,x.data_access_expires_at].some(v=>typeof v==="number"&&v>0&&v*1000<=now()))throw Error("TOKEN");
 gate="PAGE_TOKEN_IDENTITY_MISMATCH";
 gate="PAGES_MESSAGING_TARGET_MISMATCH";if((x.granular_scopes||[]).some(v=>v.scope==="whatsapp_business_messaging"&&Array.isArray(v.target_ids)&&!v.target_ids.map(String).includes(env("SM_LIVE_WHATSAPP_WABA_REF"))))throw Error("TOKEN");
 gate="META_PAGE_LOOKUP_UNAVAILABLE";
 const me=new URL(root+"/"+waba+"/phone_numbers");me.searchParams.set("fields","id,display_phone_number");me.searchParams.set("appsecret_proof",proof(secret,pageToken));
 const y=await request(me,{headers:{Authorization:"Bearer "+pageToken}});
 gate="META_PAGE_LOOKUP_REJECTED";if(!y.ok)throw Error("PAGE");
 gate="PAGE_TOKEN_IDENTITY_MISMATCH";if(!(await y.json()).data?.some(v=>String(v.id)===page&&String(v.display_phone_number).replace(/\D/g,"")==="15559053000"))throw Error("PAGE");
 }catch{return out({error:p.op==="check"?gate:"PAGE_TOKEN_OR_PERMISSION_UNVERIFIED"},403)}
 if(p.op==="check")return out({token_verified:true,expires_at:expiry,asset_verified:true,enabled,eligible:hist.eligible,test_only:mode==="owner_test",mode});
 if(!uuid(p.request_id)||typeof p.text!=="string"||!p.text.trim()||Array.from(p.text).length>2000)return out({error:"INVALID_MESSAGE"},400);
 let reservation;try{reservation=await rpc("reserve",{p_request:p.request_id,p_body:p.text,p_page:page})}catch(e){return out({error:["WINDOW_CLOSED","INVALID_REPLY","REQUEST_MISMATCH"].includes(e.message)?e.message:"RESERVATION_UNAVAILABLE"},409)}
 if(reservation.dispatch!==true)return out({state:reservation.state,reused:true,dispatched:false});
 let state="unknown",mid=null;
 if(reservation.page===page&&id(reservation.recipient)&&reservation.recipient!==page){
 try{const send=new URL(root+"/"+page+"/messages");send.searchParams.set("appsecret_proof",proof(secret,pageToken));
 const r=await request(send,{method:"POST",headers:{Authorization:"Bearer "+pageToken,"Content-Type":"application/json"},body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",to:reservation.recipient,type:"text",text:{body:p.text,preview_url:false}})});
 const j=await r.json();if(r.ok&&j.messaging_product==="whatsapp"&&j.contacts?.[0]?.wa_id===reservation.recipient&&typeof j.messages?.[0]?.id==="string"&&j.messages[0].id.startsWith("wamid.")&&j.messages[0].id.length<=512){state="accepted";mid=j.messages[0].id}else if(r.status>=400&&r.status<500&&j?.error&&Number.isInteger(j.error.code)){state="rejected"}
 }catch{}
 }
 try{await rpc("finish",{p_request:p.request_id,p_state:state,p_mid:mid})}catch{return out({state:"unknown",dispatched:true,warning:"RECONCILE_DO_NOT_RETRY"},202)}
 return out({state,dispatched:true},state==="unknown"?202:200);
}
