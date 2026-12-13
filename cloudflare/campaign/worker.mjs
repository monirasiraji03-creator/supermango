import {enabled,decorate,receive,client} from "./meta.mjs";
import {serverStage,sourceOf,surveyReady,surveyPage,surveyScript,surveySubmit,surveyHeaders} from "./survey.mjs";
import {gaReady,gaMarkup,gaScript} from "./ga4.mjs";
import {calendarMarkup,profileFields,parsePriority,priorityClient} from "./priority-v3.mjs";
import {measurementReady,measure,consentMarkup,clientScript,measureHealth} from "./measurement.mjs";
import {blogImages,blogPage,blogPaths,channelFollowMarkup} from "./blog.mjs";
import {clickReady,channelGaReady,channelConsent,channelClick,channelScript} from "./channel-click.mjs";
import {addSupport} from "./support-widget.mjs";
// Isolated public campaign site. No customer checkout/admin endpoints.
const hostname="super-mango-campaign.minhazsiraji.workers.dev";
const indexNowKey="17b3515dd3dcbe62311a975140ce4c4b";
const allowedHosts=env=>String(env.SM_CAMPAIGN_ALLOWED_HOSTS||hostname).split(",").map(h=>h.trim().toLowerCase()).filter(Boolean);
function canonicalOrigin(env){
 try{const u=new URL(env.SM_CAMPAIGN_CANONICAL_ORIGIN);return u.protocol==="https:"&&u.origin===env.SM_CAMPAIGN_CANONICAL_ORIGIN&&allowedHosts(env).includes(u.hostname)?u.origin:null}catch{return null}
}
function seoHead(env,en){
 const origin=canonicalOrigin(env);if(!origin)return "";
 const bn=origin+"/",english=origin+"/?lang=en",canonical=en?english:bn;
 const graph={"@context":"https://schema.org","@graph":[{"@type":"Organization","@id":bn+"#organization",name:"Super Mango",url:bn,logo:origin+"/assets/sm-brand-emblem-v12.webp"},{"@type":"WebSite","@id":bn+"#website",name:"Super Mango",url:bn,inLanguage:["bn-BD","en"],publisher:{"@id":bn+"#organization"}}]};
 return '<meta name="business-profile-verification" content="bo8_O2ZQ16ZCggFVvJmVyWFErIw3_NY6Qpa5BmGRugY"><link rel="canonical" href="'+esc(canonical)+'"><link rel="alternate" hreflang="bn-BD" href="'+esc(bn)+'"><link rel="alternate" hreflang="en" href="'+esc(english)+'"><link rel="alternate" hreflang="x-default" href="'+esc(bn)+'"><meta property="og:type" content="website"><meta property="og:site_name" content="Super Mango"><meta property="og:url" content="'+esc(canonical)+'"><meta property="og:title" content="Super Mango · Priority Club 2027"><meta property="og:image" content="'+esc(origin+"/assets/sm-hero-original-v15.webp")+'"><script type="application/ld+json">'+JSON.stringify(graph).replace(/</g,"\\u003c")+'</script>';
}
const endpoint="https://zxrysizswqabcuoknxwl.supabase.co/rest/v1/rpc/sm_campaign_capture_v20";
const key="sb_publishable_IebVrXKD6Mmup8Vw5imMHQ_S-qX9GIK";
const sitekey="0x4AAAAAAGcXo2vlAC4cnxCZ";
const consentVersion="SM-WAITLIST-2026-12-02";
const safe=(s,max=60)=>typeof s==="string"&&new RegExp("^[A-Za-z0-9_-]{1,"+max+"}$").test(s)?s:"direct";
const leadSource=s=>s==="chatgpt.com"?"chatgpt":safe(s,40);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin","X-Frame-Options":"DENY","Permissions-Policy":"camera=(), microphone=(), geolocation=()","Content-Security-Policy":"default-src 'none'; img-src 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'"};
const v3=env=>env.SM_PRIORITY_PROFILE_V3==="true";
const ready=env=>(!v3(env)||env.SM_PRIORITY_SYNC_READY==="true")&&env.CAMPAIGN_OPEN==="true"&&typeof env.WORKER_KEY==="string"&&/^[0-9a-f]{64}$/.test(env.WORKER_KEY)&&typeof env.TURNSTILE_SECRET==="string"&&env.TURNSTILE_SECRET.length>10;
const packs=[[3,"Discovery","প্রথমবার চেখে দেখার জন্য","For your first taste"],[5,"Small Family","ছোট পরিবারের জন্য","For a small family"],[10,"Medium Family","পরিবার ও অতিথির জন্য","For family and guests"],[20,"Big Family","বড় পরিবারের আয়োজন","For large family gatherings"]];
function page(env,u,{notice="",receipt="",status=200,language=null}={}){
 const en=(language||u.searchParams.get("lang"))==="en",lang=en?"en":"bn",tr=(bn,enText)=>en?enText:bn,open=ready(env),source=leadSource(u.searchParams.get("utm_source")),campaign=safe(u.searchParams.get("ref")||u.searchParams.get("utm_campaign"));
 const alternate=new URL(u);alternate.pathname="/";alternate.searchParams.set("lang",en?"bn":"en");alternate.hash="";
 const challenge='<div class="cf-turnstile" data-sitekey="'+sitekey+'" data-action="sm_waitlist" data-language="'+lang+'"></div>';
 const hidden='<input type="hidden" name="lang" value="'+lang+'"><input type="hidden" name="source" value="'+esc(source)+'"><input type="hidden" name="campaign" value="'+esc(campaign)+'">';
 const form=(u.searchParams.getAll("utm_source").some(v=>v.toLowerCase()==="owner_qa")||u.searchParams.getAll("utm_medium").some(v=>v.toLowerCase()==="test"))?"<p>Owner QA · Priority Club submission disabled</p>":open?'<form method="post" action="/join">'+hidden+(v3(env)?profileFields(en):'')+'<label>'+tr("মোবাইল নম্বর","Mobile number")+'<input type="tel" name="phone" inputmode="tel" autocomplete="tel-national" required maxlength="20" placeholder="01XXXXXXXXX"></label><label>'+tr("পছন্দের প্যাক","Preferred pack")+'<select name="pack_kg">'+packs.map(([n,name])=>'<option value="'+n+'">'+n+' kg · '+name+'</option>').join("")+'</select></label><label class="check"><input type="checkbox" name="consent" value="yes" required> '+tr("আমি গোপনীয়তা নীতি অনুযায়ী আমার তথ্য সংরক্ষণ ও পছন্দের আমের মৌসুমের খবর পেতে সম্মত। এটি কোনো অর্ডার নয়।","I agree to store my registration details under the privacy notice and receive updates about my selected mangoes. This is not an order.")+'</label>'+challenge+'<button>'+tr("Priority Club-এ যোগ দিন","Join Priority Club")+'</button></form>':'<div class="notice">'+tr("নিবন্ধন শিগগির চালু হবে। এখন কোনো ফোন নম্বর বা অর্ডার নেওয়া হচ্ছে না।","Registration will open after verification. No phone numbers or orders are being collected yet.")+'</div>';
 const withdrawal=open?'<details><summary>'+tr("সম্মতি প্রত্যাহার","Withdraw consent")+'</summary><form method="post" action="/withdraw">'+hidden+'<label>'+tr("নিবন্ধনের রসিদ কোড","Registration receipt code")+'<input name="receipt" required maxlength="64" pattern="[0-9a-f]{64}" autocomplete="off"></label>'+challenge+'<button>'+tr("সম্মতি প্রত্যাহার করুন","Withdraw consent")+'</button></form></details>':'';
 return new Response(addSupport('<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#36081f"><meta name="description" content="'+tr("২০২৭ আমের মৌসুমের জন্য Super Mango Priority Club।","Super Mango Priority Club for the 2027 mango season.")+'"><title>Super Mango · Priority Club 2027</title>'+seoHead(env,en)+(open?'<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>':'')+'<style>@import url(https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700&display=swap);*{box-sizing:border-box}html{scroll-behavior:smooth}#priority{scroll-margin-top:12px}body{margin:0;background:#ffb51f;color:#36081f;font:16px/1.55 '+(en?'DM Sans':'Hind Siliguri')+',system-ui,sans-serif}a{color:inherit}header,footer{background:#36081f;color:#ffe8ad}.wrap{max-width:1180px;margin:auto;padding:0 24px}.bar{padding:8px;text-align:center;background:#230616;font-size:12px}.nav{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;min-height:68px;gap:4px 12px;padding-block:6px}.brand{display:flex;align-items:center;gap:9px;text-decoration:none}.brand img{width:42px;height:42px;object-fit:contain}.brand strong{display:block;font:700 21px Georgia,serif;color:#ffe3a4}.brand small{font:8px Arial;letter-spacing:.12em}.nav-links{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin-inline-start:auto}.nav-links a{display:inline-flex;align-items:center;min-height:44px}.nav-links a{white-space:nowrap}.lang{border:1px solid #fff5;border-radius:8px;padding:9px 13px;text-decoration:none}.hero{color:#fff2cd;background:#36081f;overflow:hidden}.hero-inner{display:grid;grid-template-columns:1.05fr .95fr;align-items:center;min-height:380px}.hero h1{font-size:clamp(34px,4vw,56px);line-height:1.13;margin:10px 0}.hero em{color:#ffc54a;display:block;font-style:normal}.hero p{max-width:480px}.hero .kicker{font-size:13px;color:#ffc54a;font-weight:700}.hero-media{height:380px;background:url(/assets/sm-hero-original-v15.webp) center 63%/cover no-repeat;mask-image:linear-gradient(90deg,transparent,#000 24%);-webkit-mask-image:linear-gradient(90deg,transparent,#000 24%)}.button,button{display:inline-flex;justify-content:center;align-items:center;background:#36081f;color:#fff2cd;border:0;border-radius:8px;font:inherit;font-weight:700;min-height:46px;padding:10px 18px;text-decoration:none;cursor:pointer}.hero .button{background:#ffc54a;color:#36081f}.pills{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;background:#ffc94d;padding:10px;gap:8px;font-weight:600}.main{padding-block:32px}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.card,.join,.privacy{background:#ffcf64;border:1px solid #36081f25;border-radius:12px;padding:18px}.card strong{font-size:22px}.card p{margin:4px 0}.join{margin:24px 0;max-width:740px}.join h2,.privacy h2{margin:0 0 8px}.join form{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}label{display:grid;gap:4px;font-weight:500}input,select{width:100%;min-width:0;min-height:44px;border:1px solid #36081f55;border-radius:7px;padding:8px;background:#fff9e9;font:inherit;color:#36081f}.check{display:flex;gap:8px;align-items:flex-start;font-weight:400}.check input{width:18px;flex-shrink:0;min-height:18px;margin-top:5px}.notice{background:#fff1c9;padding:14px;border-radius:8px;margin:10px 0}.receipt{overflow-wrap:anywhere;user-select:all;font-family:monospace}.privacy{font-size:14px}footer{padding:22px 0;text-align:center}details{margin-top:18px}summary{cursor:pointer}@media(max-width:680px){.wrap{padding-inline:16px}.hero-inner{grid-template-columns:1fr;min-height:0;padding-top:25px}.hero-media{height:235px;margin:0 -16px;mask-image:linear-gradient(180deg,transparent,#000 20%);-webkit-mask-image:linear-gradient(180deg,transparent,#000 20%)}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.main{padding-block:22px}.brand strong{font-size:17px}.brand img{width:35px;height:35px}.pills{font-size:12px}.join,.card{padding:14px}.cf-turnstile{justify-self:center;width:min(300px,calc(100vw - 16px));min-width:0}.hero h1{font-size:clamp(31px,8vw,43px)}}.priority-calendar{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.priority-calendar strong{font-size:17px}fieldset{min-inline-size:0;margin-inline:0;border:1px solid #32192D40;border-radius:8px;padding:12px;display:grid;gap:6px}#priority-other-label[hidden]{display:none}.sm-stats-choice{padding:10px 0}.sm-stats-choice p{margin:4px 0}.sm-stats-choice button{font-size:12px;min-height:36px;padding:6px 10px}.sm-stats-choice small{display:block;margin-top:5px}.sm-stats-choice button:disabled{opacity:.55;cursor:default}</style></head><body><header><div class="bar">'+tr("২০২৭ মৌসুমের প্রস্তুতি চলছে","Preparing for the 2027 season")+'</div><div class="wrap nav"><a class="brand" href="/?lang='+lang+'"><img src="/assets/sm-brand-emblem-v12.webp" alt=""><span><strong>SUPER MANGO</strong><small>PREMIUM MANGO DELIGHTS</small></span></a><div class="nav-links"><a href="/blog">'+tr("আমের গাইড","Mango guide")+'</a><a class="lang" href="'+esc(alternate.pathname+alternate.search)+'">'+tr("EN","বাংলা")+'</a></div></div></header><section class="hero"><div class="wrap hero-inner"><div><div class="kicker">২০২৭ · MANGO SEASON</div><h1>'+tr("আম কিনুন নিশ্চিন্তে,","Mangoes you can trust.")+'<em>'+tr("আনন্দ ভাগ করুন পরিবারের সাথে।","Joy to share with family.")+'</em></h1><p>'+tr("বাগান থেকে পরিবারের টেবিলে—নতুন মৌসুমের খবর আগে জানতে Super Mango-এর সাথে থাকুন।","From orchard to family table. Stay with Super Mango for early season updates.")+'</p><a class="button" href="#priority">'+tr("আগাম খবর পান","Get season updates")+' →</a></div><div class="hero-media" aria-hidden="true"></div></div></section><div class="pills"><span>'+tr("বিশ্বাস","Trust")+'</span><span>'+tr("আনন্দ","Happiness")+'</span><span>'+tr("ভালোবাসা","Love")+'</span></div><main class="wrap main"><h2>'+tr("প্রতিটি পরিবারের জন্য একটি প্যাক","A pack for every family")+'</h2><div class="grid">'+packs.map(([n,name,b,e])=>'<article class="card"><strong>'+n+' kg</strong><h3>'+name+'</h3><p>'+tr(b,e)+'</p></article>').join("")+'</div>'+(v3(env)?calendarMarkup(en):'')+'<section id="priority" class="join"><h2>Priority Club · 2027</h2><p>'+tr("মূল্য ও মজুত মৌসুমে নিশ্চিত হবে। সদস্য হওয়া বিনামূল্যে; কোনো অর্থ প্রদান বা অর্ডার নয়।","Prices and stock will be confirmed in season. Joining is free; no payment or order.")+'</p>'+(notice?'<div class="notice" role="status">'+esc(notice)+(receipt?'<p>'+tr("এই কোডটি নিরাপদে রাখুন; সম্মতি প্রত্যাহারে প্রয়োজন হবে।","Keep this code safely to withdraw consent.")+'</p><p class="receipt">'+esc(receipt)+'</p>':'')+'</div>':'')+form+withdrawal+(v3(env)&&open?'<script src="/priority.js" defer></script>':'')+'</section>'+channelFollowMarkup(env.SM_WHATSAPP_CHANNEL_URL,en,clickReady(env,u)?channelConsent(en):"")+'<section id="privacy" class="privacy"><h2>'+tr("গোপনীয়তা ও সম্মতি","Privacy and consent")+'</h2><p>'+tr("নিবন্ধন চালু হলে মোবাইল নম্বর, পছন্দের প্যাক, ভাষা, প্রচারের উৎস ও সম্মতি Super Mango-এর সুরক্ষিত CRM-এ রাখা হবে। Cloudflare Turnstile অপব্যবহার ঠেকাতে ব্যবহৃত হবে; সাময়িক rate limit-এর জন্য IP-এর হ্যাশ রাখা হয়। নম্বর যাচাই না হওয়া পর্যন্ত সদস্যকে qualified ধরা হবে না। রসিদ কোড দিয়ে সম্মতি প্রত্যাহার করা যাবে এবং নম্বর সরিয়ে দেওয়া হবে; অপব্যবহার ও পুনরায় যোগাযোগ রোধে সীমিত হ্যাশ রেকর্ড রাখা হবে। কোনো অর্ডার, পেমেন্ট বা স্বয়ংক্রিয় বার্তা নয়।","When registration opens, your mobile number, pack preference, language, campaign source and consent will be stored in Super Mango’s protected CRM. Cloudflare Turnstile prevents abuse; an IP hash is retained temporarily for rate limiting. A lead is not qualified until contact is confirmed. Withdraw consent with your receipt code to remove your phone number; limited hashed records prevent abuse and renewed contact. No orders, payments or automated messages.")+'</p>'+(v3(env)?'<p>'+tr("নাম, জেলা, থানা, এলাকা, আমের পছন্দ ও নিবন্ধনের সম্মতি নিরাপদ CRM এবং ব্যক্তিগত Google Sheet-এ সংরক্ষিত হবে। সম্মতি প্রত্যাহারে যোগাযোগ বন্ধ ও ব্যক্তিগত তথ্য সরানোর প্রক্রিয়া চালু হবে।","Name, district, thana, locality, preferences and registration consent are stored in the protected CRM and private Google Sheet. Withdrawal stops contact and triggers personal-data removal.")+'</p>':'')+(measurementReady(env)?consentMarkup(lang):'')+(gaReady(env,u)?gaMarkup(env,lang):'')+'</section></main><footer><strong>SUPER MANGO</strong><p>Trust · Happiness · Love</p><a href="#privacy">'+tr("গোপনীয়তা","Privacy")+'</a><p>Developed by AgentSiraji.com</p><small>© 2027 Super Mango</small></footer></body></html>',{lang,dock:false,infoHref:"#priority",whatsapp:env.SM_CUSTOMER_WHATSAPP,phone:env.SM_CUSTOMER_PHONE}),{status,headers:gaReady(env,u)?{...headers,'Content-Security-Policy':headers['Content-Security-Policy'].replace("img-src 'self'","img-src 'self' https://www.google-analytics.com https://*.google-analytics.com").replace("script-src 'self'","script-src 'self' https://www.googletagmanager.com").replace("connect-src 'self'","connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com")}:headers});
}
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,"0")).join("");
async function ipHash(secret,ip){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(ip)))}
const normalize=s=>String(s||"").replace(/[০-৯]/g,c=>"০১২৩৪৫৬৭৮৯".indexOf(c)).replace(/[\s-]/g,"").replace(/^\+?880/,"0");
export async function handle(req,env,fetcher=fetch,ctx){
 const u=new URL(req.url);
 if(!allowedHosts(env).includes(u.hostname))return new Response("Not found",{status:404});
 const canonical=canonicalOrigin(env);
 const meta=enabled(req,env,canonical);
 if(meta&&u.pathname==="/web-meta.js"&&req.method==="GET")return new Response(client,{headers:{"Content-Type":"application/javascript","Cache-Control":"no-store"}});
 if(meta&&u.pathname==="/web-meta"){
 const step=async(eid,kind,step)=>{
 try{
 const r=await fetcher(endpoint.replace("sm_campaign_capture_v20","sm_meta_step"),{method:"POST",redirect:"manual",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({worker_key:env.WORKER_KEY,eid,kind,step}),signal:AbortSignal.timeout(3000)});
 return r.ok&&await r.json()===true;
 }catch{return false}
 };
 return receive(req,env,ctx,step);
 }
 const wrap=async(r,path,registration=false)=>{
 if(!meta)return r;
 try{return await decorate(r.clone(),env,path,registration)}catch{return r}
 };
 if(req.method==="GET"&&canonical===u.origin&&u.pathname==="/"+indexNowKey+".txt"){
  return new Response(indexNowKey,{headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"public, max-age=300","X-Robots-Tag":"noindex"}});
 }
 if(req.method==="GET"&&u.pathname==="/robots.txt"&&canonical)return new Response("User-agent: *\nDisallow: /status\nDisallow: /measure\nDisallow: /join\nDisallow: /withdraw\nSitemap: "+canonical+"/sitemap.xml\n",{headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"public, max-age=300"}});
 if(req.method==="GET"&&u.pathname==="/sitemap.xml"&&canonical){
  const urls=["/","/?lang=en",...blogPaths].map(path=>{
   const image=blogImages.get(path);
   const imageEntry=image?'<image:image><image:loc>'+esc(canonical+image)+'</image:loc></image:image>':"";
   return '<url><loc>'+esc(canonical+path)+'</loc>'+imageEntry+'</url>';
  }).join("");
  return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'+urls+'</urlset>',{headers:{"Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=300"}});
 }
 if((req.method==="GET"||req.method==="HEAD")&&(u.pathname==="/blog"||u.pathname.startsWith("/blog/"))){
  const path=u.pathname.replace(/\/$/,"");
  const ga=channelGaReady(env,u)&&blogPaths.includes(path);
  const blogHeaders=ga?{...headers,"Content-Security-Policy":headers["Content-Security-Policy"].replace("img-src 'self'","img-src 'self' https://www.google-analytics.com https://*.google-analytics.com").replace("script-src 'self'","script-src 'self' https://www.googletagmanager.com").replace("connect-src 'self'","connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com")}:headers;
  const response=blogPage(path,canonical,ready(env),blogHeaders,esc,env.SM_WHATSAPP_CHANNEL_URL,(clickReady(env,u)?channelConsent(false):"")+(ga?gaMarkup(env,"bn",path):""));
  if(response){
   if(path!==u.pathname)return Response.redirect(new URL(path+u.search,u.origin),308);
   return req.method==="HEAD"?new Response(null,{headers:response.headers}):wrap(response,path);
  }
 }
 if(req.method==="GET"&&u.pathname.startsWith("/assets/"))return env.ASSETS.fetch(req);
 if(req.method==="GET"&&u.pathname==="/survey"){
 const page=surveyPage(env,u);
 if(page.ok&&ctx?.waitUntil&&sourceOf(u)==="facebook_paid"&&req.headers.get("Sec-GPC")!=="1")ctx.waitUntil(serverStage(env,u,"page_request",fetcher));
 return wrap(page,"/survey");
 }
 if(req.method==="GET"&&u.pathname==="/survey.js"&&surveyReady(env,u))return new Response(surveyScript,{headers:{...surveyHeaders,"Content-Type":"application/javascript; charset=utf-8"}});
 if(u.pathname==="/survey/entry"||u.pathname==="/survey/submit"||u.pathname==="/survey/start")return surveySubmit(req,env,fetcher,ctx);
 if(req.method==="GET"&&u.pathname==="/")return wrap(page(env,u),"/");
 if(u.pathname==="/channel-click")return channelClick(req,env,["/",...blogPaths],fetcher);
 if(req.method==="GET"&&u.pathname==="/channel-click.js"&&clickReady(env,u))return new Response(channelScript,{headers:{"Content-Type":"application/javascript; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 if(u.pathname==="/measure")return measure(req,env,fetcher);
 if(req.method==="GET"&&u.pathname==="/ga4.js"&&gaReady(env,new URL("/",u.origin)))return new Response(gaScript,{headers:{"Content-Type":"application/javascript; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 if(req.method==="GET"&&u.pathname==="/analytics.js")return measurementReady(env)?new Response(clientScript,{headers:{"Content-Type":"application/javascript; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}}):new Response("Not found",{status:404});
 if(req.method==="GET"&&u.pathname==="/priority.js"&&v3(env))return new Response(priorityClient,{headers:{"Content-Type":"application/javascript; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 if(req.method==="GET"&&u.pathname==="/status"){const status={ready:ready(env),orders:false,measurement:measurementReady(env)};if(u.searchParams.get("measurement_health")==="1"){const h=await measureHealth(env,fetcher);status.measurement_db_configured=h.configured;status.measurement_db_enabled=h.enabled}return Response.json(status,{headers:{"Cache-Control":"no-store"}})}
 if(req.method!=="POST"||!["/join","/withdraw"].includes(u.pathname))return new Response("Not found",{status:404});
 if(!ready(env))return page(env,u,{notice:"Registration is not open yet.",status:503});
 if(req.headers.get("Origin")!==u.origin||!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return new Response("Invalid request",{status:403});
 const len=Number(req.headers.get("content-length"));if(!Number.isSafeInteger(len)||len<1||len>4096)return new Response("Invalid request",{status:413});
 const raw=await req.text();if(raw.length>4096)return new Response("Invalid request",{status:413});
 const p=new URLSearchParams(raw),lang=p.get("lang")==="en"?"en":"bn",en=lang==="en",tr=(bn,e)=>en?e:bn;
 const fail=(s,status=400)=>page(env,u,{language:lang,notice:s,status});
 const ip=req.headers.get("cf-connecting-ip");
 if(!ip||ip.length>64)return fail(tr("সংযোগ যাচাই হয়নি।","Connection could not be verified."),403);
 const token=p.get("cf-turnstile-response");if(!token||token.length>2048)return fail(tr("নিরাপত্তা যাচাই সম্পন্ন করুন।","Complete the security check."),403);
 const join=u.pathname==="/join";const phone=normalize(p.get("phone")),kg=Number(p.get("pack_kg")),receipt=join?hex(crypto.getRandomValues(new Uint8Array(32))):p.get("receipt");
 if(join&&(!/^01[3-9][0-9]{8}$/.test(phone)||![3,5,10,20].includes(kg)||p.get("consent")!=="yes"))return fail(tr("সঠিক নম্বর, প্যাক ও সম্মতি দিন।","Enter a valid number, pack and consent."));
 let profile={};if(join&&v3(env)){try{profile=parsePriority(p)}catch{return fail(tr("নাম, ঠিকানা, আমের পছন্দ ও সম্মতি সঠিকভাবে দিন।","Complete the required profile, location, preferences and consents."))}}
 if(!join&&!/^[0-9a-f]{64}$/.test(receipt||""))return fail(tr("সঠিক রসিদ কোড দিন।","Enter a valid receipt code."));
 try{
  const vr=await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token}),signal:AbortSignal.timeout(8000)});
  const v=await vr.json();if(!vr.ok||v.success!==true||v.hostname!==u.hostname||v.action!=="sm_waitlist")return fail(tr("নিরাপত্তা যাচাই ব্যর্থ। আবার চেষ্টা করুন।","Security check failed. Try again."),403);
  const common={ip_hash:await ipHash(env.WORKER_KEY,ip),receipt};
  const payload=join?{...common,...profile,phone,pack_kg:kg,lang,source:leadSource(p.get("source")),campaign:safe(p.get("campaign")),consent:true}:common;
  const r=await fetcher(endpoint,{method:"POST",headers:{"apikey":key,"Content-Type":"application/json"},body:JSON.stringify({worker_key:env.WORKER_KEY,op:join?"join":"withdraw",payload}),signal:AbortSignal.timeout(8000)});
  if(!r.ok)return fail(tr("সেবা সাময়িকভাবে বন্ধ।","Service temporarily unavailable."),503);
  const result=await r.json();if(result?.ok!==true)return fail(tr("এখন আর অনুরোধ নেওয়া যাচ্ছে না। পরে চেষ্টা করুন।","Request limit reached. Try again later."),429);
  const confirmation=page(env,u,{language:lang,notice:join?tr("আপনার অনুরোধ গ্রহণ করা হয়েছে। আগে নিবন্ধন করে থাকলে আগের রসিদ রাখুন।","Your request was received. If you already registered, keep your original receipt."):tr("সম্মতি প্রত্যাহারের অনুরোধ গ্রহণ করা হয়েছে।","Your withdrawal request was received."),receipt:join&&result.new_registration===true?receipt:""});
  return join&&result.new_registration===true&&p.get("meta_join")==="yes"?wrap(confirmation,"/",true):confirmation;
 }catch{return fail(tr("সেবা সাময়িকভাবে বন্ধ।","Service temporarily unavailable."),503)}
}
export default {fetch(req,env,ctx){return handle(req,env,fetch,ctx)}};

