// Optional GA4, independent of private first-party stats. No tag before explicit consent.
export const gaId=env=>/^G-[A-Z0-9]{6,20}$/.test(env.SM_GA4_MEASUREMENT_ID||"")?env.SM_GA4_MEASUREMENT_ID:"";
export const gaReady=(env,u)=>env.SM_GA4_OPEN==="true"&&!!gaId(env)&&u.origin===env.SM_CAMPAIGN_CANONICAL_ORIGIN&&u.pathname==="/";
export function gaMarkup(env,lang,path="/"){
 const en=lang==="en";
 return '<div class="sm-stats-choice" id="sm-ga4-choice" data-qa-transport="'+(env.SM_GA4_QA_TRANSPORT==="true"?"enabled":"off")+'" data-id="'+gaId(env)+'" data-path="'+path+'"><p>'+(en?"Optional Google Analytics: if you allow it, Google receives page activity and technical information and may store analytics cookies for up to one day. No advertising consent. Joining the club does not require this.":"ঐচ্ছিক Google Analytics: অনুমতি দিলে Google পেজের ব্যবহার ও প্রযুক্তিগত তথ্য পাবে এবং এক দিন পর্যন্ত পরিসংখ্যানের কুকি রাখতে পারে। বিজ্ঞাপনের অনুমতি নয়। সদস্য হতে এই অনুমতি প্রয়োজন নেই।")+'</p><button id="sm-ga4-allow" type="button">'+(en?"Allow Google Analytics":"Google Analytics অনুমতি দিন")+'</button> <button id="sm-ga4-deny" type="button">'+(en?"No thanks / turn off":"না / বন্ধ করুন")+'</button><small id="sm-ga4-state" aria-live="polite"></small></div><script src="/ga4.js" defer></script>';
}
export const gaScript=String.raw`(()=>{
"use strict";
const box=document.getElementById("sm-ga4-choice"),allow=document.getElementById("sm-ga4-allow"),deny=document.getElementById("sm-ga4-deny"),state=document.getElementById("sm-ga4-state");
if(!box||!allow||!deny||!state)return;
const id=box.dataset.id;
const path=box.dataset.path||"/"; if(!/^G-[A-Z0-9]{6,20}$/.test(id)||location.pathname!==path||!(path==="/"||/^\/blog(?:\/[a-z0-9-]+)?$/.test(path)))return;
const en=document.documentElement.lang==="en",key="sm-ga4-consent-v1",flag="ga-disable-"+id;
const get=()=>{try{return sessionStorage.getItem(key)==="yes"}catch{return false}};
const store=v=>{try{sessionStorage.setItem(key,v)}catch{}};
const params=new URLSearchParams(location.search);
const sources=["facebook","fb","instagram","ig","google","whatsapp","wa","messenger","youtube","yt","chatgpt","chatgpt.com","owner_qa","direct"];
const mediums=["organic","social","referral","email","sms","cpc","paid","test"];
const campaign=v=>/^(?:SM-(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)-(?:0[1-9]|[12][0-9]|3[01])|AW01)$/.test(v);
const allowed=(k,v)=>k==="lang"?["bn","en"].includes(v):k==="join"?v==="1":k==="ref"||k==="utm_campaign"?campaign(v):k==="utm_source"?sources.includes(v):k==="utm_medium"?mediums.includes(v):false;
const safe=globalThis.navigator?.globalPrivacyControl!==true&&['','#priority','#privacy','#calendar'].includes(location.hash)&&[...params].every(([k,v])=>allowed(k,v));
const qa=params.getAll("utm_source").includes("owner_qa")||params.getAll("utm_medium").includes("test");
const source=params.get("utm_source");
const alias={fb:"facebook",ig:"instagram",wa:"whatsapp",yt:"youtube","chatgpt.com":"chatgpt"};
const cleanUrl=new URL(path,location.origin);
for(const [k,v] of params)if(allowed(k,v))cleanUrl.searchParams.set(k,v);
let loaded=false;
const show=(s)=>{state.textContent=s;};
const off=()=>{window[flag]=true;store("no");allow.disabled=!safe;show(en?"Google Analytics off":"Google Analytics বন্ধ");};
const start=()=>{
 if(qa&&box.dataset.qaTransport!=="enabled"){off();show("QA: Analytics off");return}
 if(!safe){off();show(en?"Analytics unavailable for this link":"এই লিংকে Google Analytics বন্ধ");return}
 if(loaded)return;
 window[flag]=false;loaded=true;allow.disabled=true;
 window.dataLayer=window.dataLayer||[];
 function gtag(){window.dataLayer.push(arguments)}
 const ads={ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"};
 if(path==="/"||qa)gtag("set","send_page_view",false);
 if(qa)gtag("set","debug_mode",true);
 gtag("consent","default",{...ads,analytics_storage:"denied"});
 gtag("consent","update",{...ads,analytics_storage:"granted"});
 gtag("js",new Date());
 const cfg={send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_prefix:"sm_ga4",cookie_expires:86400,cookie_update:false,page_location:cleanUrl.href,page_referrer:"",page_title:"Super Mango · Priority Club 2027"};
 if(source)cfg.campaign_source=alias[source]||source;
 if(params.get("utm_medium"))cfg.campaign_medium=params.get("utm_medium");
 if(params.get("utm_campaign"))cfg.campaign_name=params.get("utm_campaign");
 if(qa)cfg.debug_mode=true;
 gtag("config",id,cfg);
 if(path==="/")gtag("event","page_view",{send_to:id,page_location:cleanUrl.href,page_referrer:"",page_title:cfg.page_title,...(qa?{debug_mode:true,qa_test:"owner_qa"}:{})});
 if(qa)gtag("event","sm_channel_qa",{send_to:id,debug_mode:true,qa_test:"owner_qa",channel_page:path});
 const tag=document.createElement("script");tag.async=true;tag.referrerPolicy="no-referrer";tag.src="https://www.googletagmanager.com/gtag/js?id="+encodeURIComponent(id);
 tag.onerror=()=>show(en?"Google Analytics could not load":"Google Analytics লোড হয়নি");
 document.head.appendChild(tag);
 show(en?"Google Analytics allowed":"Google Analytics অনুমোদিত");
};
let channelSent=false; document.addEventListener?.("click",e=>{if(channelSent||!loaded||!get()||window[flag]||qa||globalThis.navigator?.globalPrivacyControl===true||!e.target?.closest?.("a[data-sm-channel]"))return;channelSent=true;(function(){window.dataLayer.push(arguments)})("event","whatsapp_channel_click",{send_to:id,page_location:location.origin+path,page_referrer:"",channel_page:path,channel_source:source?(alias[source]||source):"direct",transport_type:"beacon"});});
window[flag]=true;
allow.addEventListener("click",()=>{if(safe){store("yes");start()}});
deny.addEventListener("click",()=>{
 off();
 for(const entry of document.cookie.split(";")){const name=entry.trim().split("=")[0];if(!/^sm_ga4_[A-Za-z0-9_]+$/.test(name))continue;document.cookie=name+"=; Max-Age=0; Path=/; Secure; SameSite=Lax";document.cookie=name+"=; Max-Age=0; Path=/; Domain="+location.hostname+"; Secure; SameSite=Lax";}
 if(loaded)location.reload();
});
if(get()&&safe)start();else{allow.disabled=!safe;show(en?"Google Analytics off":"Google Analytics বন্ধ");}
})();`;
