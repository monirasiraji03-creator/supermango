import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {handle} from "./worker.mjs";
import {surveyReady,sourceOf,regionOf,validStart,validPayload,surveySubmit,surveyScript} from "./survey.mjs";
import {questions} from "./survey-questions.mjs";
const env={SM_RESEARCH_OPEN:"true",SM_GA4_OPEN:"true",SM_GA4_MEASUREMENT_ID:"G-TEST123456",SM_CAMPAIGN_CANONICAL_ORIGIN:"https://supermangobd.com",SM_CAMPAIGN_ALLOWED_HOSTS:"supermangobd.com,super-mango-campaign.minhazsiraji.workers.dev",MEASUREMENT_OPEN:"true",WORKER_KEY:"a".repeat(64),SM_PRIORITY_PROFILE_V3:"true",SM_PRIORITY_SYNC_READY:"true",CAMPAIGN_OPEN:"true",TURNSTILE_SECRET:"test-only-secret"};
const u=(p="/survey")=>new URL(p,env.SM_CAMPAIGN_CANONICAL_ORIGIN);
const payload=()=>({id:"abcdabcd-abcd-4abc-8abc-abcdabcdabcd",version:"AW02-V1",consent:true,eligible:true,answers:Object.fromEntries(questions.map(([k,,n,opts])=>[k,[opts[0][0]]])),district:"BD3026",note:"",token:"mock"});
const request=(p=payload(),path="/survey/submit?utm_source=facebook&utm_medium=paid_social&utm_campaign=AW02",headers={})=>new Request(u(path),{method:"POST",headers:{"origin":u().origin,"content-type":"application/json","cf-connecting-ip":"192.0.2.1","user-agent":"fixture",...headers},body:JSON.stringify(p)});
test("campaign source fixed enum, no raw query capture",()=>{assert.equal(sourceOf(u("/survey?utm_source=facebook&utm_medium=paid_social&utm_campaign=AW02&fbclid=private")), "facebook_paid");assert.equal(sourceOf(u("/survey?utm_source=facebook")),"facebook_organic");assert.equal(sourceOf(u("/survey?utm_source=owner_qa&utm_medium=test&utm_campaign=AW02")),"owner_qa");assert.equal(sourceOf(u("/survey?utm_source=untrusted")),"other")});
test("closed or noncanonical route denied",()=>{assert.equal(surveyReady({...env,SM_RESEARCH_OPEN:"false"},u()),false);assert.equal(surveyReady(env,new URL("https://super-mango-campaign.minhazsiraji.workers.dev/survey")),false)});
test("valid answer, limits and single-choice constraints",()=>{assert.equal(validPayload(payload()),true);let p=payload();p.answers.concern=["taste","quality","price"];assert.equal(validPayload(p),false);p=payload();p.answers.channel=["online","market"];assert.equal(validPayload(p),false);p=payload();p.answers.mango=["green_sweet","green_sour","ripe"];assert.equal(validPayload(p),true);p.answers.mango.push("none");assert.equal(validPayload(p),false)});
test("none exclusive, duplicate and unknown answers denied",()=>{for(const x of [["taste","none"],["taste","taste"],["unknown"],[]]){let p=payload();p.answers.concern=x;assert.equal(validPayload(p),false)}});
test("no consent/eligibility, invalid district, extra data, contact detail denied",()=>{for(const p of [{...payload(),consent:false},{...payload(),eligible:false},{...payload(),district:"fake"},{...payload(),phone:"fake"},{...payload(),note:"01700000000"},{...payload(),note:"a@b"}])assert.equal(validPayload(p),false)});
test("render 10 steps with consent and no default checked option",async()=>{const r=await handle(new Request(u()),env);const h=await r.text();assert.equal(r.status,200);assert.equal([...h.matchAll(/data-step="/g)].length,10);assert.doesNotMatch(h,/id="researchConsent"/);assert.match(h,/id="researchConsentNotice"/);assert.match(surveyScript,/মতামত পাঠান/);assert.doesNotMatch(h,/\schecked[ >]/);assert.match(h,/আম কিনতে আপনার কী ভালো লাগে/);assert.match(h,/মূল্যবান ২ মিনিট/);assert.match(h,/হ্যাঁ, কিনেছি/);assert.doesNotMatch(h,/আপনার বয়স কি/);assert.match(h,/আপনার তথ্য কীভাবে ব্যবহার করি/);assert.match(h,/name="district"/);assert.match(h,/id="captcha"/);assert.match(r.headers.get("x-robots-tag"),/noindex/);assert.equal(r.headers.get("x-frame-options"),"DENY");assert.doesNotMatch(h,/googletagmanager|facebook\.net|name="phone"/);new vm.Script(surveyScript);const j=await handle(new Request(u("/survey.js")),env);assert.equal(j.status,200)});
test("owner QA labelled and original pages preserved",async()=>{const qa=await handle(new Request(u("/survey?utm_source=owner_qa&utm_medium=test&utm_campaign=AW02")),env);assert.match(await qa.text(),/data-source="owner_qa"/);const home=await handle(new Request(u("/")),env);const h=await home.text();assert.match(h,/name="customer_name"/);assert.match(h,/id="sm-ga4-choice"/);assert.equal((await handle(new Request(u("/blog")),env)).status,200)});
test("no network if invalid or cross-origin",async()=>{let calls=0;const f=async()=>{calls++;throw Error("unexpected")};assert.equal((await surveySubmit(request({...payload(),consent:false}),env,f)).status,400);assert.equal((await surveySubmit(request(payload(),"/survey/submit",{"origin":"https://wrong.example"}),env,f)).status,403);assert.equal(calls,0)});
test("CAPTCHA hostname/action mandatory, no database request on failure",async()=>{for(const v of [{success:false},{success:true,hostname:"other",action:"sm_research"},{success:true,hostname:"supermangobd.com",action:"wrong"}]){let calls=0;const r=await surveySubmit(request(),env,async()=>{calls++;return Response.json(v)});assert.equal(r.status,403);assert.equal(calls,1)}});
test("mock full capture accepts only sanitized source, no raw IP or token",async()=>{let calls=0;const r=await surveySubmit(request(),env,async(url,opt)=>{calls++;if(calls===1)return Response.json({success:true,hostname:"supermangobd.com",action:"sm_research"});const b=JSON.parse(opt.body);assert.equal(b.p.source,"facebook_paid");assert.match(b.p.ip_hash,/^[0-9a-f]{64}$/);assert.equal(b.p.token,undefined);assert.equal(b.p.ip,undefined);assert.equal(b.p.id,payload().id);return Response.json({ok:true,duplicate:false})});assert.equal(r.status,200);assert.equal(calls,2);assert.equal((await r.json()).ok,true)});
test("rate limit and storage failure never present success",async()=>{for(const [response,status] of [[Response.json({ok:false,limit:true}),429],[Response.json({error:"failure"},{status:500}),503]]){let n=0;const r=await surveySubmit(request(),env,async()=>++n===1?Response.json({success:true,hostname:"supermangobd.com",action:"sm_research"}):response);assert.equal(r.status,status);assert.equal((await r.json()).ok,false)}});

test("rewritten ChatGPT QA source stays excluded",()=>{assert.equal(sourceOf(u("/survey?utm_source=chatgpt.com&utm_medium=test&utm_campaign=AW02")),"owner_qa");assert.equal(sourceOf(u("/survey?utm_source=chatgpt.com&utm_medium=paid_social&utm_campaign=AW02")),"other")});

test("region labels are allowlisted, missing and organic are Unknown, QA remains separate",()=>{for(const c of ["dhaka_savar","chattogram_sylhet"]){assert.equal(regionOf(u("/survey?utm_source=facebook&utm_medium=paid_social&utm_campaign=AW02&utm_content="+c)),c);assert.equal(regionOf(u("/survey?utm_source=chatgpt.com&utm_medium=test&utm_campaign=AW02&utm_content="+c)),c);assert.equal(regionOf(u("/survey?utm_source=facebook&utm_content="+c)),"unknown")}assert.equal(regionOf(u("/survey?utm_source=facebook&utm_medium=paid_social&utm_campaign=AW02&utm_content=private")),"unknown")});
test("start captures only affirmative minimal data and server-derived cohort",async()=>{const p={id:payload().id,version:"AW02-V1",consent:true,eligible:true};assert.equal(validStart(p),true);assert.equal(validStart({...p,answers:{}}),false);let calls=0;const path="/survey/start?utm_source=facebook&utm_medium=paid_social&utm_campaign=AW02&utm_content=dhaka_savar";const r=await surveySubmit(request(p,path),env,async(url,opt)=>{calls++;const b=JSON.parse(opt.body);assert.equal(b.op,"start");assert.equal(b.p.utm_content,"dhaka_savar");assert.equal(b.p.answers,undefined);assert.equal(b.p.token,undefined);assert.equal(b.p.source,"facebook_paid");assert.match(b.p.ip_hash,/^[0-9a-f]{64}$/);return Response.json({ok:true})});assert.equal(r.status,200);assert.equal(calls,1);assert.equal((await surveySubmit(request({...p,consent:false},path),env,async()=>{throw Error("network")})).status,400)});
test("submit passes same cohort and real CAPTCHA remains required",async()=>{let calls=0;const r=await surveySubmit(request(payload(),"/survey/submit?utm_source=facebook&utm_medium=paid_social&utm_campaign=AW02&utm_content=chattogram_sylhet"),env,async(url,opt)=>{if(++calls===1)return Response.json({success:true,hostname:"supermangobd.com",action:"sm_research"});const b=JSON.parse(opt.body);assert.equal(b.op,"submit");assert.equal(b.p.utm_content,"chattogram_sylhet");return Response.json({ok:true})});assert.equal(r.status,200);assert.equal(calls,2)});

const config={...env,SM_SURVEY_META_OPEN:"true",SM_META_DATASET_PIN:"123456789",SM_META_PIXEL_ID:"123456789",SM_SURVEY_CAPI_TOKEN:"fake",SM_GRAPH_VERSION:"v24.0"};
const paidPath="/survey/submit?utm_source=facebook&utm_medium=paid_social&utm_campaign=AW02&utm_content=dhaka_savar";
const opt={"X-SM-Meta":"yes","X-SM-GA":"yes","User-Agent":"test"};
for(const [label,path,headers,result,meta,ga] of [
 ["consent",paidPath,opt,{ok:true,duplicate:false},true,true],
 ["refusal",paidPath,{}, {ok:true,duplicate:false},false,false],
 ["GA only",paidPath,{"X-SM-GA":"yes"},{ok:true,duplicate:false},false,true],
 ["Meta only",paidPath,{"X-SM-Meta":"yes"},{ok:true,duplicate:false},true,false],
 ["GPC",paidPath,{...opt,"Sec-GPC":"1"},{ok:true,duplicate:false},false,false],
 ["QA","/survey/submit?utm_source=owner_qa&utm_medium=test&utm_campaign=AW02",opt,{ok:true,duplicate:false},false,false],
 ["duplicate",paidPath,opt,{ok:true,duplicate:true},false,false],
 ["storage failure",paidPath,opt,{ok:false},false,false]
])test("conversion "+label,async()=>{
 const jobs=[],sent=[];
 const response=await handle(request(payload(),path,headers),config,async(url,init)=>{
 if(String(url).includes("turnstile"))return Response.json({success:true,action:"sm_research",hostname:u().hostname});
 if(String(url).includes("graph.facebook.com")){sent.push(JSON.parse(init.body).data[0]);return Response.json({events_received:1})}
 return Response.json(result)
 },{waitUntil:p=>jobs.push(p)});
 await Promise.all(jobs);const body=await response.json();
 assert.equal(!!body.measure?.ga,ga);assert.equal(!!body.measure?.pixel,meta);assert.equal(sent.length,Number(meta));
 assert.equal(body.ok,result.ok);
 if(meta){assert.equal(sent[0].event_id,body.measure.event);assert.deepEqual(sent[0].custom_data,{utm_content:"dhaka_savar"});assert.doesNotMatch(JSON.stringify(sent),/answers|note|district|abcdabcd|fake/)}
});

test("paid survey client: 10 steps, consistent links and consented events once",async()=>{
 const steps=Array.from({length:10},(_,i)=>({dataset:i>0&&i<8?{key:"q"+i}:{},querySelector:()=>({setAttribute(){},focus(){}}),querySelectorAll:()=>[{value:"x"}]}));
 const ids={survey:{dataset:{source:"facebook_paid",region:"dhaka_savar",version:"AW02-V1"}},surveyForm:{querySelectorAll:()=>steps,querySelector:()=>({value:"yes"}),addEventListener(){},elements:{note:{value:""},district:{value:""}}},metaOk:{checked:true},gaOk:{checked:true},flow:{remove(){}}};
 const stages=[],posts=[],tags=[],stored={};
 const ctx={document:{getElementById:k=>ids[k]??={},createElement:()=>({}),head:{append:s=>tags.push(s.src)}},crypto,AbortSignal,navigator:{},history:{replaceState(){}},sessionStorage:{getItem:k=>stored[k],setItem:(k,v)=>stored[k]=v},turnstile:{render:()=>1,getResponse:()=>"test"},scrollTo(){},fetch:async (path,opt)=>{if(path.startsWith("/survey/entry"))stages.push(JSON.parse(opt.body).stage);else posts.push(path);return Response.json({ok:true,measure:{event:"matched",ga:"G-TEST123456",pixel:"123456789"}})}};
 ctx.window=ctx;vm.runInNewContext(surveyScript,ctx);
 for(let i=0;i<10;i++){assert.equal(tags.length,0);await ids.next.onclick()}
 assert.deepEqual(stages,["view","session_view","first_input","eligible",...Array.from({length:9},(_,i)=>"q"+(i+2)),"attempt","thanks","pixel_queued"]);assert.equal(posts.length,2);assert(posts.every(v=>v.endsWith("utm_content=dhaka_savar")));
 assert.equal(ctx.fbq.queue[2][3].eventID,"matched");assert.equal(ctx.dataLayer.at(-1)[1],"survey_complete");
 vm.runInNewContext(surveyScript,ctx);assert.equal(tags.length,2)
});
test("paid entry collects only anonymous stage and allowlisted link region",async()=>{
 const url=paidPath.replace("submit","entry");let calls=0;
 const stub=async(path,o)=>{calls++;assert(path.endsWith("/sm_aw02_entry_v1"));assert.deepEqual(JSON.parse(o.body),{worker_key:env.WORKER_KEY,cohort:"dhaka_savar",stage_name:"exit"});return Response.json(true)};
 assert.equal((await handle(request({stage:"exit"},url),env,stub)).status,200);
 for(const [data,path] of [[{stage:"exit",name:"x"},url],[{stage:"other"},url],[{stage:"view"},"/survey/entry?utm_source=owner_qa&utm_medium=test&utm_campaign=AW02"]])assert.equal((await handle(request(data,path),env,stub)).status,400);
 assert.equal(calls,1)
});
test("decline never submits a response and optional consent stays off the first screen",async()=>{
 const h=await (await handle(new Request(u(paidPath.replace("/submit",""))),config)).text();
 assert(h.indexOf('id="metaOk"')>h.indexOf('data-step="9"'));
 const seen=[],ids={survey:{dataset:{source:"facebook_paid",region:"dhaka_savar"}},surveyForm:{querySelectorAll:()=>[{}],querySelector:()=>({value:"no"}),addEventListener(){}}};
 const c={document:{getElementById:k=>ids[k]??={}},crypto,navigator:{},fetch:async(path,opt)=>seen.push(JSON.parse(opt.body).stage)};c.window=c;
 vm.runInNewContext(surveyScript,c);await ids.next.onclick();assert.deepEqual(seen,["view","first_input","exit"]);assert.match(ids.thanksText.textContent,/জমা হয়নি/);
});

test("page request count excludes QA and GPC and ignores storage failures",async()=>{
 for(const [path,h,n] of [[paidPath,{},1],[paidPath,{"Sec-GPC":"1"},0],["/survey?utm_source=owner_qa&utm_medium=test&utm_campaign=AW02",{},0]]){
 const jobs=[],events=[];
 const r=await handle(new Request(u(path.replace("/submit","")),{headers:h}),env,async(url,o)=>{events.push(JSON.parse(o.body).stage_name);throw Error()},{waitUntil:p=>jobs.push(p)});
 await Promise.all(jobs);assert.equal(r.status,200);assert.deepEqual(events,n?["page_request"]:[])
 }
});
test("client cannot claim server acceptance",async()=>{
 for(const stage of ["page_request","capi_ok","capi_failed"])assert.equal((await handle(request({stage},paidPath.replace("submit","entry")),env,()=>{throw Error()})).status,400)
});

test("AW02 keeps GPC browser-only consent out of request headers", async()=>{
 const steps=Array.from({length:10},(_,i)=>({dataset:i>0&&i<8?{key:"q"+i}:{},querySelector:()=>({setAttribute(){},focus(){}}),querySelectorAll:()=>[{value:"x"}]}));
 const ids={survey:{dataset:{source:"facebook_paid",region:"chattogram_sylhet",version:"AW02-V1"}},surveyForm:{querySelectorAll:()=>steps,querySelector:()=>({value:"yes"}),addEventListener(){},elements:{note:{value:""},district:{value:""}}},metaOk:{checked:true},gaOk:{checked:true}};
 const posts=[];
 const c={scrollTo(){},crypto,AbortSignal,navigator:{globalPrivacyControl:true},turnstile:{render:()=>1,getResponse:()=>"mock"},document:{getElementById:k=>ids[k]??={}},fetch:async(url,init)=>{posts.push([url,init.headers]);return Response.json({ok:true})}};
 c.window=c;vm.runInNewContext(surveyScript,c);
 for(let i=0;i<10;i++)await ids.next.onclick();
 assert.equal(posts.length,2);assert(posts.every(([url])=>url.endsWith("utm_content=chattogram_sylhet")));
 assert.equal(posts[1][1]["X-SM-Meta"],"no");assert.equal(posts[1][1]["X-SM-GA"],"no");assert.equal(c.fbq,undefined)
});
test("unconfirmed Meta receipt cannot fail a valid save or be counted as accepted",async()=>{
 const jobs=[],stages=[];
 const r=await handle(request(payload(),paidPath,opt),config,async(url,init)=>{
 if(url.includes("turnstile"))return Response.json({success:true,action:"sm_research",hostname:u().hostname});
 if(url.includes("graph.facebook.com"))return Response.json({events_received:0});
 if(url.includes("sm_aw02_entry_v1")){stages.push(JSON.parse(init.body).stage_name);return Response.json(true)}
 return Response.json({ok:true,duplicate:false})
 },{waitUntil:p=>jobs.push(p)});
 await Promise.all(jobs);assert.equal((await r.json()).ok,true);assert.deepEqual(stages,["capi_failed"])
});

test("Worker compatibility: reject redirects manually for both server counters and CAPI",async()=>{
 const jobs=[],calls=[];
 const r=await handle(request(payload(),paidPath,opt),config,async(url,init)=>{
 if(url.includes("turnstile"))return Response.json({success:true,action:"sm_research",hostname:u().hostname});
 if(url.includes("graph.facebook.com")||url.includes("sm_aw02_entry_v1")){
  calls.push([init.redirect,JSON.parse(init.body).stage_name||"graph"]);
  return new Response(null,{status:302,headers:{location:"https://invalid.example/"}})
 }
 return Response.json({ok:true,duplicate:false})
 },{waitUntil:p=>jobs.push(p)});
 await Promise.all(jobs);
 assert.equal((await r.json()).ok,true);
 assert.deepEqual(calls,[["manual","graph"],["manual","capi_failed"]])
});

test("QA beats paid attribution without campaign",()=>{for(const q of ["utm_source=owner_qa","utm_source=facebook&utm_medium=test","utm_source=chatgpt.com&utm_medium=test"])assert.equal(sourceOf(u("/survey?"+q)),"owner_qa")});

for(const [name,headers,token,code,expected] of [
 ["no opt-in",{},"fake",0,["meta_no_optin"]],
 ["GPC",{...opt,"Sec-GPC":"1"},"fake",0,[]],
 ["missing",opt," ",0,["meta_config_missing"]],
 ["auth",opt,"fake",190,["meta_attempt","meta_auth_error","capi_failed"]],
 ["permission",opt,"fake",10,["meta_attempt","meta_permission_error","capi_failed"]],
 ["invalid",opt,"fake",100,["meta_attempt","meta_parameter_error","capi_failed"]],
 ["accepted",opt,"fake",0,["meta_attempt","capi_ok"]]
])test("aggregate health "+name,async()=>{
 const jobs=[],seen=[];let calls=0;
 const response=await handle(request(payload(),paidPath,headers),{...config,SM_AW02_HEALTH:"true",SM_SURVEY_CAPI_TOKEN:token},async(url,init)=>{
 if(url.includes("turnstile"))return Response.json({success:true,action:"sm_research",hostname:u().hostname});
 if(url.includes("graph.facebook.com")){calls++;return code?Response.json({error:{code}},{status:400}):Response.json({events_received:1})}
 if(url.includes("sm_aw02_entry_v1")){seen.push(JSON.parse(init.body).stage_name);return Response.json(true)}
 return Response.json({ok:true,duplicate:false})
 },{waitUntil:p=>jobs.push(p)});
 await Promise.all(jobs);assert.equal((await response.json()).ok,true);
 assert.equal(calls,Number(expected.includes("meta_attempt")));assert.deepEqual(seen,expected)
});
