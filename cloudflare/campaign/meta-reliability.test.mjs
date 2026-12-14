import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {handle} from './worker.mjs';
import {matchData,client,dispatch} from './meta.mjs';
const origin="https://example.org",env={SM_META_PIXEL_ID:"123456789",SM_META_DATASET_PIN:"123456789",SM_WEB_META_OPEN:"true",SM_GRAPH_VERSION:"v25.0",SM_SURVEY_CAPI_TOKEN:"fixture",SM_CAMPAIGN_ALLOWED_HOSTS:"example.org",SM_CAMPAIGN_CANONICAL_ORIGIN:origin,WORKER_KEY:"a".repeat(64)};
const page=async e=>(await handle(new Request(origin),e)).text();
const ticket=async()=>JSON.parse(decodeURIComponent((await page(env)).match(/data-events="([^"]+)"/)[1])).PageView;
const base={"X-SM-Meta":"yes","User-Agent":"test-agent","Origin":origin};
test("no pin or mismatched dataset suppresses both paths",async()=>{
 for(const id of [undefined,"123456788","123456789/other"]){
  const e={...env,SM_META_DATASET_PIN:id};
  assert(!(await page(e)).includes("sm-web-opt"));
  assert.equal(await dispatch(e,{},()=>assert.fail()),"config_missing");
 }
});
test("no fabricated identity when UA alone, invalid IP, GPC, or refusal",()=>{
 for(const h of [{},{"CF-Connecting-IP":"invalid"},{"CF-Connecting-IP":"192.0.2.1","Sec-GPC":"1"},{"CF-Connecting-IP":"192.0.2.1","X-SM-Meta":"no"}])assert.equal(matchData(new Request(origin,{headers:{...base,...h}})),null);
});
test("first visit without cookie only uses existing trusted edge IP + user agent",()=>{
 const result=matchData(new Request(origin,{headers:{...base,"CF-Connecting-IP":"192.0.2.1","X-Forwarded-For":"example.invalid","Cookie":"_fbp=invalid"}}));
 assert.deepEqual(result,{client_ip_address:"192.0.2.1",client_user_agent:"test-agent"});
});
test("status codes only on provider failure",async()=>{
 const log=[];
 const state=await dispatch(env,{},async(u,r)=>{assert.equal(r.redirect,"manual");return Response.json({error:{message:"sensitive",code:100,error_subcode:20}},{status:400})},async v=>!!log.push(v));
 assert.equal(state,"parameter");assert.deepEqual(log,["attempt","provider:400:100:20"]);
});
test("expired ticket rejected before claim",async t=>{
 const body=await ticket()+"|claim",time=Date.now();t.mock.method(Date,"now",()=>time+1800001);
 const res=await handle(new Request(origin+"/web-meta",{method:"POST",headers:{...base,"Content-Length":String(body.length)},body}),env,()=>assert.fail(),{waitUntil:()=>assert.fail()});assert.equal(res.status,403)
});
test("reloading the document creates a new ID",async()=>assert.notEqual(await ticket(),await ticket()));
for(const mode of ["loaded","error","timeout","withdrawn","gpc","refused"]){
 test("browser timing "+mode,async()=>{
 const calls=[],window={},opt={checked:false,addEventListener(k,fn){this.change=fn}};
 let timeout,script;
 const doc={currentScript:{dataset:{events:encodeURIComponent(JSON.stringify({PageView:await ticket()})),pixel:env.SM_META_PIXEL_ID}},getElementById:()=>opt,addEventListener(){},createElement:()=>({}),head:{append(s){script=s}}};
 vm.runInNewContext(client,{URL,location:{href:origin},navigator:{globalPrivacyControl:mode==="gpc"},window,document:doc,setTimeout:fn=>timeout=fn,fetch:async(_,o)=>{calls.push(o.body.split("|").at(-1));return {ok:true}}});
 assert.equal(script,undefined);opt.checked=mode!=="refused";opt.change();
 if(["gpc","refused"].includes(mode)){assert.equal(script,undefined);assert.equal(calls.length,0);return}
 await new Promise(setImmediate);assert.deepEqual(calls,["claim"]);
 if(mode==="withdrawn"){opt.checked=false;opt.change()}
 if(mode==="timeout")timeout();else if(mode==="error")script.onerror();else script.onload();
 await new Promise(setImmediate);
 if(mode==="withdrawn")assert(!window.fbq.queue.some(x=>x[0]==="track"));
 assert.deepEqual(calls,mode==="withdrawn"?["claim"]:["claim","queued"]);
 });
}
test("no identifiers records reason without contacting provider",async t=>{
 const value=await ticket(),steps=[],jobs=[];
 t.mock.method(globalThis,"fetch",async()=>assert.fail("provider should never be called"));
 for(const a of ["claim","queued"]){
 const body=value+"|"+a;
 const res=await handle(new Request(origin+"/web-meta",{method:"POST",headers:{...base,"Content-Length":String(body.length)},body}),env,async(_,o)=>{steps.push(JSON.parse(o.body).step);return Response.json(true)},{waitUntil:p=>jobs.push(p)});
 assert.equal(res.status,204)
 }
 await Promise.all(jobs);assert.deepEqual(steps,["claim","queued","no_match"])
});
test("redirect cannot forward claim credentials",async()=>{
 const body=await ticket()+"|claim";let mode;
 const res=await handle(new Request(origin+"/web-meta",{method:"POST",body,headers:{...base,"Content-Length":String(body.length)}}),env,async(_,o)=>{mode=o.redirect;return Response.redirect("https://invalid.example/")},{waitUntil:()=>assert.fail()});
 assert.equal(res.status,403);assert.equal(mode,"manual");
});

test("click cookie disclosure is opt-in on both controls",async()=>{
 const notice="কুকিতে থাকা Facebook ক্লিক আইডিসহ";
 assert.equal((await page(env)).includes(notice),false);
 assert.equal((await page({...env,SM_WEB_FBC_OPEN:"true",CAMPAIGN_OPEN:"true",TURNSTILE_SITE_KEY:"fixture",TURNSTILE_SECRET:"fixture-secret-only"})).split(notice).length-1,2);
});
test("no click identifier inferred from URL, malformed cookies or refusal",()=>{
 for(const Cookie of ["","_fbc=","_fbc=invalid","_fbc=invalid; _fbc=invalid"]){
  const headers={...base,Cookie,"CF-Connecting-IP":"192.0.2.1"};
  assert(!("fbc" in matchData(new Request(origin+"/?fbclid=invalid",{headers}),true)));
  for(const h of [{"Sec-GPC":"1"},{"X-SM-Meta":"no"}])assert.equal(matchData(new Request(origin,{headers:{...headers,...h}}),true),null);
 }
});
