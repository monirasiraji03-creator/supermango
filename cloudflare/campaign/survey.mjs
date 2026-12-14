import {validPixel,matchData} from "./meta.mjs";
import {questions,version} from "./survey-questions.mjs";
import {districts} from "./priority-geography.mjs";
const endpoint="https://zxrysizswqabcuoknxwl.supabase.co/rest/v1/rpc/sm_research_event_v2";
const publishable="sb_publishable_IebVrXKD6Mmup8Vw5imMHQ_S-qX9GIK";
const sitekey="0x4AAAAAAGcXo2vlAC4cnxCZ";
export const surveyReady=(env,u)=>env.SM_RESEARCH_OPEN==="true"&&u.origin===env.SM_CAMPAIGN_CANONICAL_ORIGIN&&/^[0-9a-f]{64}$/.test(env.WORKER_KEY||"")&&typeof env.TURNSTILE_SECRET==="string"&&env.TURNSTILE_SECRET.length>10;
export const sourceOf=u=>{const s=u.searchParams.get("utm_source"),m=u.searchParams.get("utm_medium"),c=u.searchParams.get("utm_campaign");if(u.searchParams.getAll("utm_source").some(v=>v.toLowerCase()==="owner_qa")||u.searchParams.getAll("utm_medium").some(v=>v.toLowerCase()==="test"))return "owner_qa";if((s==="facebook"||s==="fb")&&m==="paid_social"&&c==="AW02")return "facebook_paid";if(s==="facebook"||s==="fb")return "facebook_organic";return s?"other":"direct"};
export const regionOf=u=>{const c=u.searchParams.get("utm_content");return ["facebook_paid","owner_qa"].includes(sourceOf(u))&&["dhaka_savar","chattogram_sylhet"].includes(c)?c:"unknown"};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const pixel=env=>env.SM_SURVEY_META_OPEN==="true"&&validPixel(env)?env.SM_META_PIXEL_ID:"";
const analytics=env=>env.SM_GA4_OPEN==="true"&&/^G-[A-Z0-9]{6,20}$/.test(env.SM_GA4_MEASUREMENT_ID||"")?env.SM_GA4_MEASUREMENT_ID:"";
function choices(env,source){
 if(source!=="facebook_paid")return "";
 return (pixel(env)?'<label class="choice"><input type="checkbox" id="metaOk"><span>চাইলে বিজ্ঞাপনের ফল বুঝতে সাহায্য করুন। এতে Meta-কে জরিপ শেষ করার তথ্য, লিংকের অঞ্চল, আইপি ও ব্রাউজারের তথ্য পাঠানো এবং কুকি ব্যবহার করা হবে। আপনার উত্তর পাঠানো হবে না।</span></label>':"")+
 (analytics(env)?'<label class="choice"><input type="checkbox" id="gaOk"><span>চাইলে ওয়েবসাইট উন্নত করতে সাহায্য করুন। এতে Google Analytics-এ জরিপ শেষ করার তথ্য, লিংকের অঞ্চল ও ডিভাইসের তথ্য পাঠানো এবং এক দিনের পরিসংখ্যান কুকি ব্যবহার করা হবে।</span></label>':"")
}
const baseHeaders={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","Permissions-Policy":"camera=(), microphone=(), geolocation=()","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'; img-src 'self' https://www.facebook.com https://*.google-analytics.com https://www.googletagmanager.com; style-src 'unsafe-inline'; script-src 'self' https://challenges.cloudflare.com https://connect.facebook.net https://www.googletagmanager.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com https://www.facebook.com https://connect.facebook.net https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'"};
export const surveyHeaders=baseHeaders;
const html=body=>new Response(body,{headers:{...baseHeaders,"Content-Type":"text/html; charset=utf-8"}});
const json=(o,status=200)=>Response.json(o,{status,headers:baseHeaders});
export function validPayload(p){
 if(!p||Array.isArray(p)||typeof p!=="object"||Object.keys(p).sort().join(",")!=="answers,consent,district,eligible,id,note,token,version")return false;
 if(p.version!==version||p.consent!==true||p.eligible!==true||typeof p.id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.id)||typeof p.token!=="string"||!p.token||p.token.length>2048)return false;
 if(!p.answers||Array.isArray(p.answers)||typeof p.answers!=="object"||Object.keys(p.answers).length!==questions.length)return false;
 for(const [key,,max,options] of questions){const a=p.answers[key];if(!Array.isArray(a)||!a.length||a.length>max||new Set(a).size!==a.length||a.some(x=>!options.some(o=>o[0]===x))||(a.includes("none")&&a.length!==1))return false;}
 return typeof p.district==="string"&&(p.district===""||p.district==="outside"||districts.some(d=>d[0]===p.district))&&typeof p.note==="string"&&p.note.length<=300&&!/[0-9০-৯]{6,}|@/.test(p.note);
}
export function surveyPage(env,u){
 if(!surveyReady(env,u))return new Response("Survey is not open",{status:503,headers:baseHeaders});
 const source=sourceOf(u),options=districts.slice().sort((a,b)=>a[1].localeCompare(b[1],"bn")).map(([id,bn])=>'<option value="'+esc(id)+'">'+esc(bn)+'</option>').join("");
 const markup=questions.map(([key,label,max,opts],i)=>'<fieldset class="step" data-step="'+(i+1)+'" data-key="'+key+'" data-max="'+max+'" hidden><legend>'+esc(label)+'</legend><p class="hint">'+(max===1?"একটি উত্তর বেছে নিন।":"চাইলে "+max.toLocaleString("bn-BD")+"টি পর্যন্ত বেছে নিতে পারেন।")+'</p>'+opts.map(([value,label])=>'<label class="choice"><input type="'+(max===1?"radio":"checkbox")+'" name="'+key+'" value="'+value+'"><span>'+esc(label)+'</span></label>').join("")+'</fieldset>').join("");
 return html('<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#32192D"><title>আম কেনার অভিজ্ঞতা | Super Mango</title><style>*{box-sizing:border-box}body{margin:0;background:#fff5df;color:#32192d;font:16px/1.55 system-ui,sans-serif}header{background:#32192d;color:#e2af49;padding:14px 20px;display:flex;align-items:center;gap:10px}header img{width:38px;height:38px;object-fit:contain}header strong{letter-spacing:.08em}main{max-width:580px;margin:auto;padding:18px 16px 35px}h1{font-size:clamp(25px,6vw,34px);margin:0 0 8px;line-height:1.3}p{margin:7px 0 14px}fieldset{border:0;margin:0;padding:0;min-width:0}legend{font-size:21px;font-weight:700;line-height:1.4;padding:0;margin-bottom:6px}.hint,.small{font-size:14px;color:#66505b}.choice{display:flex;gap:12px;align-items:center;background:#fff;border:1px solid #dac6b5;border-radius:12px;min-height:48px;padding:10px 14px;margin:8px 0;cursor:pointer}.choice:has(input:checked){border:2px solid #a66b15;background:#fff0ca;padding:9px 13px}.choice input{accent-color:#32192d;width:20px;height:20px;flex:none}button,a.button{font:inherit;font-weight:700;border:0;border-radius:10px;padding:13px 17px;background:#32192d;color:#fff5df;cursor:pointer;text-decoration:none;text-align:center;min-height:48px}button:disabled{opacity:.55;cursor:default}.actions{display:flex;gap:10px;margin-top:18px}.actions button:last-child{flex:1}.back{background:#efdfcb;color:#32192d}progress{width:100%;height:8px;accent-color:#b27d23}.status{display:block;min-height:25px;color:#7c2519;font-size:14px}select,textarea{width:100%;padding:12px;font:inherit;background:white;border:1px solid #b9a28c;border-radius:10px}textarea{min-height:90px}label.block{display:block;font-weight:600;margin:10px 0 6px}[hidden]{display:none!important}.qa{background:#fff;border:1px dashed #9d7138;padding:8px 12px;border-radius:10px}.thanks{background:white;border-radius:16px;padding:20px;border:1px solid #dac6b5}.thanks a{display:block;margin-top:14px}.cf-turnstile{max-width:100%;overflow:hidden;margin:12px 0}footer{font-size:13px;color:#66505b;text-align:center;padding:10px 15px}button:focus-visible,input:focus-visible,a:focus-visible{outline:3px solid #ba8c31;outline-offset:3px}</style><script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async></script><script src="/survey.js" defer></script></head><body><header><img src="/assets/sm-brand-emblem-v12.webp" alt=""><strong>SUPER MANGO</strong></header><main id="survey" data-source="'+source+'" data-region="'+regionOf(u)+'" data-version="'+version+'" data-sitekey="'+sitekey+'"><h1>আম কিনতে আপনার কী ভালো লাগে?</h1><p>আপনার পছন্দ জানতে চাই। আপনার মূল্যবান ২ মিনিট সময় দিন। আপনার মতামত আমাদের আরও ভালো আম ও উন্নত সেবা দিতে সাহায্য করবে। নাম বা ফোন নম্বর লাগবে না।</p>'+(source==="owner_qa"?'<p class="qa">পরীক্ষামূলক survey — ব্যবসায়িক ফলাফলে গণনা হবে না।</p>':'')+'<div id="flow"><div class="small" id="progressText" aria-live="polite">প্রশ্ন ১ / ১০</div><progress id="progress" value="1" max="10"></progress><form id="surveyForm"><fieldset class="step" data-step="0"><legend>গত দুই আমের মৌসুমে কি নিজের বা পরিবারের জন্য আম কিনেছেন?</legend><label class="choice"><input type="radio" name="eligible" value="yes"><span>হ্যাঁ, কিনেছি</span></label><label class="choice"><input type="radio" name="eligible" value="no"><span>না, কিনিনি</span></label><details class="small" style="margin:10px 0"><summary>আপনার তথ্য কীভাবে ব্যবহার করি</summary><p>এই জরিপ প্রাপ্তবয়স্কদের জন্য। পেজ খোলা ও জরিপের ধাপগুলো নাম ছাড়াই গণনা করি। হ্যাঁ বলে এগোলে জরিপ শুরুর হিসাব রাখি। উত্তর শেষে পাঠালে তবেই সংরক্ষণ করি। অপব্যবহার ঠেকাতে অল্প সময়ের জন্য আইপি ঠিকানার একটি সাংকেতিক রূপ রাখি।</p></details></fieldset>'+markup+'<fieldset class="step" data-step="8" hidden><legend>আপনি কোন জেলায় থাকেন?</legend><p class="hint">চাইলে আপনার জেলা বেছে নিন।</p><select name="district" aria-label="জেলা"><option value="">জেলা বেছে নিন (না দিলেও চলবে)</option>'+options+'<option value="outside">বাংলাদেশের বাইরে</option></select></fieldset><fieldset class="step" data-step="9" hidden><legend>আম কেনার অভিজ্ঞতা নিয়ে আমাদের কিছু বলতে চান?</legend><p class="hint">ইচ্ছা হলে বলুন। নাম, ফোন নম্বর বা ঠিকানা লিখবেন না।</p><textarea name="note" maxlength="300" aria-label="পরামর্শ" placeholder="আমাদের কী করলে আরও ভালো লাগবে?"></textarea><div id="captcha" class="cf-turnstile"></div><p class="small" id="researchConsentNotice">মতামত পাঠালে আমরা তা আম কেনার অভিজ্ঞতা বোঝার জন্য সংরক্ষণ করব। অংশ নেওয়া আপনার ইচ্ছা। এটি কোনো অর্ডার বা নিবন্ধন নয়। অপব্যবহার ঠেকাতে অল্প সময়ের জন্য আইপি ঠিকানার সাংকেতিক রূপ রাখি।</p>'+choices(env,source)+'</fieldset><span class="status" id="status" role="status"></span><div class="actions"><button type="button" id="back" class="back" hidden>আগের প্রশ্ন</button><button type="button" id="next">এগিয়ে যাই</button></div></form></div><section id="thanks" class="thanks" hidden><h2>আন্তরিক ধন্যবাদ!</h2><p id="thanksText"></p><div id="club" hidden><p>পছন্দের আমের আগাম খবর পেতে চাইলে আমাদের Priority Club-এ যোগ দিতে পারেন.</p><a class="button" href="/?utm_source=facebook&amp;utm_campaign=AW02#priority">বিনামূল্যে Priority Club-এ যোগ দিন</a></div></section><noscript><p>এই ফর্ম পূরণ করতে JavaScript চালু করুন।</p></noscript></main><footer>আপনার মতামতই আমাদের জন্য গুরুত্বপূর্ণ।<br>এই জরিপ প্রাপ্তবয়স্কদের জন্য।<br>আম কিনুন নিশ্চিন্তে, আনন্দ ভাগ করুন পরিবারের সাথে।<br>Super Mango · গবেষণা, বিক্রয় নয়</footer></body></html>');
}
export const surveyScript=String.raw`(()=>{
"use strict";
const root=document.getElementById("survey"),form=document.getElementById("surveyForm");if(!root||!form)return;
const $=id=>document.getElementById(id),steps=[...form.querySelectorAll(".step")],next=$("next"),back=$("back"),status=$("status"),key="sm-aw02-v2-id-"+root.dataset.source+"-"+root.dataset.region;
let step=0,busy=false,widget=null,id=crypto.randomUUID?.()||"10000000-1000-4000-8000-100000000000".replace(/[018]/g,c=>(Number(c)^crypto.getRandomValues(new Uint8Array(1))[0]&15>>Number(c)/4).toString(16)),startRecorded=false;try{id=sessionStorage.getItem(key)||id;}catch{}
function surveyQuery(){const query=root.dataset.source==="facebook_paid"?"?utm_source=facebook&utm_medium=paid_social&utm_campaign=AW02":root.dataset.source==="facebook_organic"?"?utm_source=facebook&utm_medium=organic&utm_campaign=AW02":root.dataset.source==="owner_qa"?"?utm_source=owner_qa&utm_medium=test&utm_campaign=AW02":root.dataset.source==="other"?"?utm_source=other":"";return query+((root.dataset.region==="dhaka_savar"||root.dataset.region==="chattogram_sylhet")?"&utm_content="+root.dataset.region:"");}
const seen=new Set();
// SurveyView = view and SurveyStart = successful start RPC. No Meta consent at these steps.
function countEntry(stage){
 if(root.dataset.source!=="facebook_paid"||navigator.globalPrivacyControl===true||seen.has(stage))return;
 seen.add(stage);
 try{fetch("/survey/entry"+surveyQuery(),{method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",keepalive:true,referrerPolicy:"no-referrer",body:JSON.stringify({stage})}).then(r=>{if(!r?.ok)seen.delete(stage)}).catch(()=>seen.delete(stage))}catch{seen.delete(stage)}
}
for(const type of ["input","change"])form.addEventListener(type,e=>{if(e.target.name==="eligible")countEntry("first_input")});
async function recordStart(){if(startRecorded)return;try{const r=await fetch("/survey/start"+surveyQuery(),{method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout?.(3500),body:JSON.stringify({id,version:root.dataset.version,consent:true,eligible:true})});const j=await r.json();startRecorded=r.ok&&j.ok===true;}catch{}}
function show(msg){status.textContent=msg||""}
function afterSave(m){
 if(root.dataset.source!=="facebook_paid"||navigator.globalPrivacyControl===true)return;
 const meta=$("metaOk")?.checked&&m.pixel,ga=$("gaOk")?.checked&&m.ga;
 if(!meta&&!ga)return;
 const region=root.dataset.region;
 history.replaceState(null,"","/survey"+surveyQuery());
 $("flow").remove();
 const load=src=>{const script=document.createElement("script");script.async=true;script.src=src;document.head.append(script)};
 if(meta){
 if(!window.fbq){const q=window.fbq=function(){q.callMethod?q.callMethod.apply(q,arguments):q.queue.push(arguments)};
 window._fbq=q;q.queue=[];q.push=q;q.loaded=true;q.version="2.0";
 q("set","autoConfig",false,meta);q("init",meta);load("https://connect.facebook.net/en_US/fbevents.js")}
 else window.fbq("consent","grant");window.fbq("trackCustom","SurveyComplete",{utm_content:region},{eventID:m.event});
 countEntry("pixel_queued")}
 if(ga){
 window.dataLayer=window.dataLayer||[];function tag(){window.dataLayer.push(arguments)}
 tag("consent","default",{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
 tag("js",new Date());tag("config",ga,{send_page_view:false,cookie_expires:86400,cookie_update:false,allow_google_signals:false,allow_ad_personalization_signals:false});
 tag("event","survey_complete",{utm_content:region,campaign_id:"AW02",send_to:ga});
 load("https://www.googletagmanager.com/gtag/js?id="+ga)}
}
function finish(saved){$("flow").hidden=true;$("thanks").hidden=false;$("thanksText").textContent=saved?"আপনার মূল্যবান সময় ও মতামত আমাদের আরও ভালো আম এবং উন্নত সেবা দিতে সাহায্য করবে।":"সময় দেওয়ার জন্য ধন্যবাদ! এই জরিপটি গত দুই মৌসুমে আম কিনেছেন এমন মানুষের জন্য। আপনার কোনো উত্তর জমা হয়নি।";$("club").hidden=!saved||root.dataset.source==="owner_qa";}
window.addEventListener?.("load",()=>{if(step===9&&widget===null&&window.turnstile)render()});
function render(){if(step>0)countEntry("q"+(step+1));steps.forEach((s,i)=>s.hidden=i!==step);$("progress").value=step+1;$("progressText").textContent="প্রশ্ন "+(step+1).toLocaleString("bn-BD")+" / ১০";back.hidden=step===0;next.textContent=step===9?"মতামত পাঠান":"এগিয়ে যাই";show("");if(step===9&&widget===null){if(window.turnstile){widget=turnstile.render("#captcha",{sitekey:root.dataset.sitekey,action:"sm_research",theme:"light","error-callback":()=>{countEntry("security_failed");show("যাচাই শেষ হয়নি। আবার চেষ্টা করুন।")}});}else show("একটু অপেক্ষা করুন, যাচাই হচ্ছে। প্রয়োজন হলে পেজটি আবার খুলুন।");}if(step>0){const legend=steps[step].querySelector("legend");legend.setAttribute("tabindex","-1");legend.focus({preventScroll:true});window.scrollTo({top:0,behavior:"instant"});}}
function values(s){return [...s.querySelectorAll('input[name="'+s.dataset.key+'"]:checked')].map(e=>e.value);}
form.addEventListener("change",e=>{const s=e.target.closest(".step");if(!s?.dataset.key||e.target.type!=="checkbox")return;const selected=[...s.querySelectorAll("input:checked")];if(e.target.value==="none"&&e.target.checked)selected.forEach(x=>{if(x!==e.target)x.checked=false});else if(e.target.checked){selected.filter(x=>x.value==="none").forEach(x=>x.checked=false);if(values(s).length>Number(s.dataset.max)){e.target.checked=false;show("সর্বোচ্চ "+Number(s.dataset.max).toLocaleString("bn-BD")+"টি উত্তর দিতে পারবেন।");return}}show("");});
back.onclick=()=>{if(!busy&&step>0){step--;render()}};
form.addEventListener("submit",e=>e.preventDefault());
next.onclick=async()=>{if(busy)return;const s=steps[step];if(step===0){const eligible=form.querySelector('input[name="eligible"]:checked')?.value;if(!eligible){countEntry("invalid");show("একটি উত্তর বেছে নিন।");return}countEntry("first_input");if(eligible==="no"){countEntry("exit");finish(false);return}countEntry("eligible");try{sessionStorage.setItem(key,id)}catch{}busy=true;next.disabled=true;try{await recordStart();if(!startRecorded)countEntry("start_failed")}finally{busy=false;next.disabled=false}}
 else if(step<=7&&!values(s).length){countEntry("invalid");show("অন্তত একটি উত্তর বেছে নিন।");return}
 if(step<9){step++;render();return}
 countEntry("attempt");if(widget===null&&window.turnstile)render();
 const token=widget!==null&&window.turnstile?turnstile.getResponse(widget):"";if(!token){countEntry("security_failed");show("মতামত পাঠাতে নিচের যাচাইটি শেষ করুন।");return}
 const note=form.elements.note.value.trim();if(/[0-9০-৯]{6,}|@/.test(note)){countEntry("invalid");show("দয়া করে ফোন নম্বর বা ইমেইল ছাড়া মতামত লিখুন।");return}
 const answers={};for(const field of steps.filter(x=>x.dataset.key))answers[field.dataset.key]=values(field);
 const payload={id,version:root.dataset.version,consent:true,eligible:true,answers,district:form.elements.district.value,note,token};
 busy=true;next.disabled=true;back.disabled=true;show("আপনার মতামত পাঠানো হচ্ছে…");
 try{
 if(!startRecorded)await recordStart();
 const r=await fetch("/survey/submit"+surveyQuery(),{method:"POST",headers:{"Content-Type":"application/json","X-SM-Meta":navigator.globalPrivacyControl!==true&&$("metaOk")?.checked?"yes":"no","X-SM-GA":navigator.globalPrivacyControl!==true&&$("gaOk")?.checked?"yes":"no"},credentials:"omit",referrerPolicy:"no-referrer",body:JSON.stringify(payload)});const j=await r.json();if(r.status===403)countEntry("security_failed");if(!r.ok||j.ok!==true)throw Error(r.status===429?"দয়া করে কিছুক্ষণ পর আবার চেষ্টা করুন।":r.status===409?"এই জরিপে আপনার মতামত আগেই পাঠানো হয়েছে।":"মতামত পাঠানো যায়নি। আবার চেষ্টা করুন।");try{sessionStorage.setItem(key+"-done","yes")}catch{}finish(true);countEntry("thanks");try{if(j.measure)afterSave(j.measure)}catch{}
 }catch(e){countEntry("submit_failed");show(e.message||"সংযোগ সমস্যা। আবার চেষ্টা করুন।");if(widget!==null&&window.turnstile)turnstile.reset(widget)}finally{busy=false;next.disabled=false;back.disabled=false}};
try{if(sessionStorage.getItem(key+"-done")==="yes"){finish(true);return}}catch{}
render();countEntry("view");
if(root.dataset.source==="facebook_paid"&&navigator.globalPrivacyControl!==true)try{
 if(!sessionStorage.getItem(key+"-view")){sessionStorage.setItem(key+"-view","1");countEntry("session_view")}
}catch{}
})();`;
export const validStart=p=>!!p&&!Array.isArray(p)&&typeof p==="object"&&Object.keys(p).sort().join(",")==="consent,eligible,id,version"&&p.version===version&&p.consent===true&&p.eligible===true&&typeof p.id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.id);
export async function serverStage(env,u,stage_name,fetcher){
 try{const result=await fetcher(endpoint.replace("sm_research_event_v2","sm_aw02_entry_v1"),{method:"POST",redirect:"manual",headers:{apikey:publishable,"Content-Type":"application/json"},body:JSON.stringify({worker_key:env.WORKER_KEY,cohort:regionOf(u),stage_name}),signal:AbortSignal.timeout(4000)});if(result.ok&&await result.json()===true)return true}catch{} console.warn("AW02 stage write unconfirmed",stage_name);return false
}
export async function surveySubmit(req,env,fetcher=fetch,ctx){
 const u=new URL(req.url),start=u.pathname==="/survey/start";
 if(!surveyReady(env,u))return json({ok:false},503);
 if(req.method!=="POST"||req.headers.get("origin")!==u.origin||!req.headers.get("content-type")?.startsWith("application/json"))return json({ok:false},403);
 const ip=req.headers.get("cf-connecting-ip");if(!ip||ip.length>64)return json({ok:false},403);
 let p;try{const reader=req.body?.getReader();if(!reader)return json({ok:false},400);let n=0,s="";const dec=new TextDecoder();try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>8192){await reader.cancel();return json({ok:false},413)}s+=dec.decode(value,{stream:true})}s+=dec.decode();p=JSON.parse(s)}finally{reader.releaseLock()}}catch{return json({ok:false},400)}
 if(u.pathname==="/survey/entry"){
  if(sourceOf(u)!=="facebook_paid"||req.headers.get("Sec-GPC")==="1"||!p||Object.keys(p).length!==1||!["view","first_input","eligible","exit","start_failed","submit_failed","attempt","invalid","security_failed","thanks","pixel_queued","session_view","q2","q3","q4","q5","q6","q7","q8","q9","q10"].includes(p.stage))return json({ok:false},400);
  try{
   const res=await fetcher(endpoint.replace("sm_research_event_v2","sm_aw02_entry_v1"),{method:"POST",headers:{apikey:publishable,"Content-Type":"application/json"},body:JSON.stringify({worker_key:env.WORKER_KEY,cohort:regionOf(u),stage_name:p.stage}),signal:AbortSignal.timeout(3500)});
   if(res.ok&&await res.json()===true)return json({ok:true});
  }catch{}
  return json({ok:false},503);
 }
 if(start?!validStart(p):!validPayload(p))return json({ok:false},400);
 try{
 if(!start){const vr=await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:p.token,remoteip:ip}),signal:AbortSignal.timeout(6000)});
 const v=await vr.json();if(!vr.ok||v.success!==true||v.hostname!==u.hostname||v.action!=="sm_research")return json({ok:false},403);}
 const day=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(env.WORKER_KEY),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const signature=await crypto.subtle.sign("HMAC",k,new TextEncoder().encode("research:"+day+":"+ip));
 const ip_hash=Array.from(new Uint8Array(signature),x=>x.toString(16).padStart(2,"0")).join("");
 const {token,...data}=p;
 const r=await fetcher(endpoint,{method:"POST",headers:{apikey:publishable,"Content-Type":"application/json"},body:JSON.stringify({worker_key:env.WORKER_KEY,op:start?"start":"submit",p:{...data,source:sourceOf(u),utm_content:regionOf(u),ip_hash}}),signal:AbortSignal.timeout(6000)});
 if(!r.ok)return json({ok:false},r.status===400?409:503);
 const j=await r.json();
 if(!start&&j.ok===true&&j.duplicate===false&&sourceOf(u)==="facebook_paid"&&req.headers.get("Sec-GPC")!=="1"){
 const match=matchData(req);
 const px=req.headers.get("X-SM-Meta")==="yes"?pixel(env):"";
 const ga=req.headers.get("X-SM-GA")==="yes"?analytics(env):"";
 // Aggregate operational evidence only. No receipt ID or answers.
 const audit=stage=>{if(env.SM_AW02_HEALTH==="true"&&ctx?.waitUntil)ctx.waitUntil(serverStage(env,u,stage,fetcher))};
 if(req.headers.get("X-SM-Meta")!=="yes")audit("meta_no_optin");
 else if(!px)audit("meta_pixel_disabled");
 else if(!match)audit("meta_no_match");
 else if(!ctx?.waitUntil||!env.SM_SURVEY_CAPI_TOKEN?.trim()||!/^v[0-9]{2}\.0$/.test(env.SM_GRAPH_VERSION||""))audit("meta_config_missing");
 if(px||ga){
 const event=crypto.randomUUID();
 if(px&&match&&ctx?.waitUntil&&env.SM_SURVEY_CAPI_TOKEN?.trim()&&/^v[0-9]{2}\.0$/.test(env.SM_GRAPH_VERSION||"")){
 const data=[{event_name:"SurveyComplete",event_id:event,event_time:Math.floor(Date.now()/1000),action_source:"website",event_source_url:u.origin+"/survey",user_data:match,custom_data:{utm_content:regionOf(u)}}];
 ctx.waitUntil(Promise.resolve().then(async()=>{
 audit("meta_attempt");
 const sent=await fetcher("https://graph.facebook.com/"+env.SM_GRAPH_VERSION+"/"+px+"/events",{method:"POST",redirect:"manual",headers:{"Content-Type":"application/json",Authorization:"Bearer "+env.SM_SURVEY_CAPI_TOKEN.trim()},body:JSON.stringify({data}),signal:AbortSignal.timeout(5000)});
 const result=await sent.json();
 if(!sent.ok||result?.events_received!==1){
 if(result?.error?.code===190)audit("meta_auth_error");
 else if(result?.error?.code===10||result?.error?.code===200)audit("meta_permission_error");
 else if(result?.error?.code===100)audit("meta_parameter_error");
 else audit("meta_unconfirmed");
 throw Error()
 }
 }).then(()=>serverStage(env,u,"capi_ok",fetcher),()=>serverStage(env,u,"capi_failed",fetcher)))}
 return json({ok:true,measure:{event,pixel:px,ga}})}
 }
 return j.ok===true?json({ok:true}):json({ok:false},j.limit===true?429:j.conflict===true?409:503);
 }catch{return json({ok:false},503)}
}

