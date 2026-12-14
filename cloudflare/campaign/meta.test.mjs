import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {handle} from './worker.mjs';
import {dispatch,client,receive} from './meta.mjs';
const origin="https://example.org";
const env={SM_WEB_META_OPEN:"true",SM_META_DATASET_PIN:"123456789",SM_META_PIXEL_ID:"123456789",SM_CAMPAIGN_ALLOWED_HOSTS:"example.org",SM_CAMPAIGN_CANONICAL_ORIGIN:origin,WORKER_KEY:"a".repeat(64),CAMPAIGN_OPEN:"true",TURNSTILE_SECRET:"fixture-only",SM_RESEARCH_OPEN:"true"};
const tickets=html=>JSON.parse(decodeURIComponent(html.match(/data-events="([^"]+)"/)[1]));
const page=async(path,headers={})=>(await handle(new Request(origin+path,{headers}),env)).text();
for(const path of ["/","/blog","/blog/bangladesh-mango-season","/survey"]){
 test("opt-in "+path,async()=>{
 const html=await page(path);
 assert(html.includes("sm-web-opt"));assert(tickets(html).PageView);
 assert.equal(!!tickets(html).ViewContent,path.startsWith("/blog/"));
 assert(!(await page(path,{"Sec-GPC":"1"})).includes("sm-web-opt"));
 });
}
test("QA exclusion",async()=>assert(!(await page("/?utm_source=owner_qa")).includes("sm-web-opt")));
test("signed claim rejects alteration, replay and GPC",async()=>{
 const ticket=tickets(await page("/")).PageView;
 const used=new Set(),wait=[];
 const run=(v,g="0")=>receive(new Request(origin+"/web-meta",{method:"POST",body:v,headers:{Origin:origin,"Content-Length":String(v.length),"Sec-GPC":g,"CF-Connecting-IP":"192.0.2.1","User-Agent":"fixture","X-SM-Meta":"yes"}}),env,{waitUntil:p=>wait.push(p)},async(id,name,action)=>action==="claim"&&!used.has(id)&&!!used.add(id));
 assert.equal((await run(ticket+"|claim","1")).status,403);
 assert.equal((await run(ticket.replace("PageView","CompleteRegistration")+"|claim")).status,403);
 assert.equal((await run(ticket+"|claim")).status,204);
 assert.equal((await run(ticket+"|claim")).status,403);await Promise.all(wait);
});
test("one browser event after explicit grant, same id",async()=>{
 const events=tickets(await page("/survey")),opt={checked:false,addEventListener(k,f){this.f=f}},window={},posts=[];
 vm.runInNewContext(client,{URL,location:{href:origin+"/survey"},document:{currentScript:{dataset:{events:encodeURIComponent(JSON.stringify(events)),pixel:"123456789"}},getElementById:()=>opt,addEventListener(){},createElement:()=>({}),head:{append(){}}},window,navigator:{},fetch:async(_,o)=>{posts.push(o.body);return {ok:true}}});
 assert.equal(posts.length,0);opt.checked=true;opt.f();opt.f();await new Promise(setImmediate);
 assert.deepEqual(posts,[events.PageView+"|claim",events.PageView+"|queued"]);assert.equal(window.fbq.queue.at(-1)[3].eventID,events.PageView.split("|")[1]);
});
for(const [fresh,opt,ok,expected] of [[true,true,true,true],[false,true,true,false],[true,false,true,false],[true,true,false,false]]){
 test("registration "+[fresh,opt,ok],async()=>{
 const body=new URLSearchParams({phone:"01700000000",pack_kg:"5",consent:"yes",meta_join:opt?"yes":"no","cf-turnstile-response":"test"}).toString();
 const req=new Request(origin+"/join",{method:"POST",headers:{Origin:origin,"Content-Type":"application/x-www-form-urlencoded","Content-Length":String(body.length),"CF-Connecting-IP":"192.0.2.1"},body});
 const res=await handle(req,env,async url=>Response.json(url.includes("turnstile")?{success:true,hostname:"example.org",action:"sm_waitlist"}:{ok,new_registration:fresh}));
 assert.equal((await res.text()).includes("CompleteRegistration"),expected);
 });
}
const cfg={...env,SM_GRAPH_VERSION:"v25.0",SM_SURVEY_CAPI_TOKEN:"fixture"};
test("no ambiguous retry",async()=>{let n=0;assert.equal(await dispatch(cfg,{},async()=>{n++;throw Error()}),"unconfirmed");assert.equal(n,1)});
test("only explicit transient rejection retries",async()=>{let n=0;assert.equal(await dispatch(cfg,{},async()=>++n===1?Response.json({error:{is_transient:true}},{status:429}):Response.json({events_received:1})),"accepted");assert.equal(n,2)});
