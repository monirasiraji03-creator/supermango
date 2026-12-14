// Disabled until the isolated database migration and consent review pass.
const enc=new TextEncoder();
async function sign(env,value){
 const key=await crypto.subtle.importKey("raw",enc.encode(env.WORKER_KEY),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode("web-meta-v1:"+value))),n=>n.toString(16).padStart(2,"0")).join("");
}
export const validPixel=env=>typeof env.SM_META_PIXEL_ID==="string"&&/^[1-9]\d{5,23}$/.test(env.SM_META_PIXEL_ID)&&env.SM_META_DATASET_PIN===env.SM_META_PIXEL_ID;
export function matchData(req,allowClickCookie=false){
 const ua=(req.headers.get("user-agent")||"").trim().slice(0,512);
 if(!ua||req.headers.get("Sec-GPC")==="1"||req.headers.get("X-SM-Meta")!=="yes")return null;
 const ip=req.headers.get("CF-Connecting-IP")||"";
 const data={client_user_agent:ua};
 const parts=ip.split(".");
 if(parts.length===4&&parts.every(v=>/^(0|[1-9]\d{0,2})$/.test(v)&&Number(v)<256)&&ip!=="0.0.0.0")data.client_ip_address=ip;
 else if(ip.includes(":")&&/^[a-f0-9:]+$/i.test(ip)&&ip!=="::"){try{new URL("https://["+ip+"]");data.client_ip_address=ip}catch{}}
 const cookies=(req.headers.get("cookie")||"").split(";").map(v=>v.trim()).filter(v=>v.startsWith("_fbp="));
 if(cookies.length===1&&/^_fbp=fb\.\d{1,3}\.\d{13}\.\d{1,24}$/.test(cookies[0]))data.fbp=cookies[0].slice(5);
 // Existing cookie only. Never derive a click identifier from a URL or use it as the sole match.
 if(allowClickCookie===true&&(data.fbp||data.client_ip_address)){
  const clicks=(req.headers.get("cookie")||"").split(";").map(v=>v.trim()).filter(v=>v.startsWith("_fbc="));
  const found=clicks.length===1&&/^_fbc=(fb\.\d{1,3}\.(\d{13})\.[A-Za-z0-9_-]{16,500})$/.exec(clicks[0]);
  if(found){
   const age=Date.now()-Number(found[2]);
   if(age>=0&&age<90*86400000)data.fbc=found[1];
  }
 }
 return data.fbp||data.client_ip_address?data:null;
}
export function enabled(req,env,origin){
 const u=new URL(req.url);
 return env.SM_WEB_META_OPEN==="true"&&origin===u.origin&&/^[0-9a-f]{64}$/.test(env.WORKER_KEY)&&validPixel(env)&&req.headers.get("Sec-GPC")!=="1"&&!u.searchParams.getAll("utm_source").some(x=>x.toLowerCase()==="owner_qa")&&!u.searchParams.getAll("utm_medium").some(x=>x.toLowerCase()==="test");
}
export async function decorate(response,env,path,registration=false){
 if(!response.ok)return response;
 const tickets={};
 for(const name of registration?["CompleteRegistration"]:["PageView",...(path.startsWith("/blog/")?["ViewContent"]:[]),...(path==="/survey"?[]:["WhatsAppChannelClick"])]){
 const value=[name,crypto.randomUUID(),Date.now(),path].join("|");
 tickets[name]=value+"|"+await sign(env,value);
 }
 const h=new Headers(response.headers);
 h.set("Cache-Control","private, no-store");h.delete("Content-Length");
 const policy=h.get("Content-Security-Policy");
 if(!policy.includes("https://connect.facebook.net"))h.set("Content-Security-Policy",policy.replace("script-src 'self'","script-src 'self' https://connect.facebook.net").replace("img-src 'self'","img-src 'self' https://www.facebook.com").replace("connect-src 'self'","connect-src 'self' https://www.facebook.com https://connect.facebook.net"));
 const clickNotice=env.SM_WEB_FBC_OPEN==="true"?" (কুকিতে থাকা Facebook ক্লিক আইডিসহ)":"";
 const label='Meta-কে এই পেজের ভিউ, কনটেন্ট দেখা ও চ্যানেল ক্লিকের তথ্য, IP ও ব্রাউজার তথ্য পাঠানো এবং কুকি ব্যবহারে সম্মতি (ঐচ্ছিক)'+clickNotice;
 let html=await response.text();
 if(!registration)html=html.replace('<form method="post" action="/join">','$&<label><input type="checkbox" name="meta_join" value="yes">নতুন নিবন্ধনের তথ্য, IP ও ব্রাউজার তথ্য Meta-কে পাঠানো ও কুকি ব্যবহারে সম্মতি (ঐচ্ছিক)'+clickNotice+'</label>');
 const controls=registration?'':'<label><input type="checkbox" id="sm-web-opt">'+label+'</label>';
 return new Response(html.replace('</body>',controls+'<script defer src="/web-meta.js" data-events="'+encodeURIComponent(JSON.stringify(tickets))+'" data-pixel="'+env.SM_META_PIXEL_ID+'"></script></body>'),{headers:h});
}
export async function receive(req,env,ctx,step){
 const reject=()=>new Response(null,{status:403});
 const origin=new URL(req.url).origin;
 if(req.method!=="POST"||req.headers.get("Origin")!==origin||req.headers.get("X-SM-Meta")!=="yes"||req.headers.get("Sec-GPC")==="1"||!(Number(req.headers.get("Content-Length"))>0&&Number(req.headers.get("Content-Length"))<700)||!ctx?.waitUntil)return reject();
 const raw=await req.text(),parts=raw.split("|"),[name,id,time,path,mac,action]=parts;
 if(parts.length!==6||!["claim","queued"].includes(action)||Date.now()-Number(time)>1800000||Number(time)>Date.now()||mac!==await sign(env,parts.slice(0,4).join("|")))return reject();
 const user_data=matchData(req,env.SM_WEB_FBC_OPEN==="true");
 if(!await step(id,name,action))return reject();
 if(action==="queued"&&!user_data){ctx.waitUntil(step(id,name,"no_match"));return new Response(null,{status:204})}
 if(action==="queued")ctx.waitUntil(dispatch(env,{event_id:id,event_name:name,event_time:Math.floor(Date.now()/1000),event_source_url:origin+path,action_source:"website",user_data},fetch,stage=>step(id,name,stage)).then(state=>step(id,name,state)).catch(()=>{}));
 return new Response(null,{status:204});
}
export async function dispatch(env,event,send=fetch,record=async()=>true){
 if(!validPixel(env)||!env.SM_SURVEY_CAPI_TOKEN?.trim()||!/^v\d{2}\.0$/.test(env.SM_GRAPH_VERSION))return "config_missing";
 try{
 for(let i=0;i<2;i++){
 if(!await record(i?"retry":"attempt"))return "unconfirmed";
 const res=await send("https://graph.facebook.com/"+env.SM_GRAPH_VERSION+"/"+env.SM_META_PIXEL_ID+"/events",{method:"POST",redirect:"manual",signal:AbortSignal.timeout(4000),headers:{"Content-Type":"application/json",Authorization:"Bearer "+env.SM_SURVEY_CAPI_TOKEN.trim()},body:JSON.stringify({data:[event]})});
 const j=await res.json().catch(()=>null);
 if(!res.ok||j?.events_received!==1){
 const number=n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647?n:0;
 await record(["provider",number(res.status),number(j?.error?.code),number(j?.error?.error_subcode)].join(":"));
 }
 if(!j)return "unconfirmed";
 if(res.ok&&j.events_received===1)return "accepted";
 if(res.status===429&&j.error?.is_transient===true&&!j.events_received){
 if(i||res.headers.has("retry-after"))return "rate_limit";
 await new Promise(resolve=>setTimeout(resolve,500+Math.random()*250));continue;
 }
 return ({190:"auth",10:"permission",200:"permission",100:"parameter"})[j.error?.code]||"unconfirmed";
 }
 }catch{return "unconfirmed"}
}
export const client=String.raw`(()=>{
 const tag=document.currentScript,events=JSON.parse(decodeURIComponent(tag.dataset.events)),pixel=tag.dataset.pixel;
 // Suppress third-party scripts on unexpected URL parameters.
 const url=new URL(location.href);
 if([...url.searchParams].some(([k,v])=>!["ref","lang","utm_source","utm_medium","utm_campaign","utm_content","utm_term","fbclid"].includes(k)||!/^[a-zA-Z0-9_.-]{1,256}$/.test(v)||/01[3-9][0-9]{8}/.test(v)))return;
 if(url.hash&&!/^#(priority|calendar|faq|contact)$/.test(url.hash))return;
 const opt=document.getElementById("sm-web-opt"),seen=new Set();
 const allowed=()=>navigator.globalPrivacyControl!==true&&(opt?opt.checked:!!events.CompleteRegistration);
 let ready=null;
 async function emit(name){
 if(!allowed()||!events[name]||seen.has(name))return;
 seen.add(name);
 const post=action=>fetch("/web-meta",{method:"POST",headers:{"X-SM-Meta":"yes"},body:events[name]+"|"+action,keepalive:true,redirect:"error"});
 try{
 if(!(await post("claim")).ok||!allowed())return;
 if(!window.fbq){
 const q=window.fbq=function(){q.callMethod?q.callMethod.apply(q,arguments):q.queue.push(arguments)};
 window._fbq=q;q.queue=[];q.push=q;q.loaded=true;q.version="2.0";
 q("set","autoConfig",false,pixel);q("init",pixel);
 const script=document.createElement("script");script.async=true;script.src="https://connect.facebook.net/en_US/fbevents.js";
 if(typeof setTimeout==="function")ready=new Promise(resolve=>{script.onload=script.onerror=resolve;setTimeout(resolve,650)});
 try{document.head.append(script)}catch{ready=null}
 
 }
 if(ready&&name!=="WhatsAppChannelClick")await ready;
 if(!allowed())return;
 window.fbq(name==="WhatsAppChannelClick"?"trackCustom":"track",name,{},{eventID:events[name].split("|")[1]});
 if(allowed())await post("queued");
 }catch{}
 }
 if(opt){
 opt.addEventListener("change",()=>{
 if(window.fbq)window.fbq("consent",allowed()?"grant":"revoke");
 if(allowed()){emit("PageView");emit("ViewContent")}
 });
 document.addEventListener("click",e=>{if(e.isTrusted&&e.target.closest?.("a[data-sm-channel]"))emit("WhatsAppChannelClick")});
 }else emit("CompleteRegistration");
})();`;
