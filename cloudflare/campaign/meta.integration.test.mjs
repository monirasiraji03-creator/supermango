import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {handle} from "./worker.mjs";
const origin="https://example.org";
const env={SM_WEB_META_OPEN:"true",SM_META_DATASET_PIN:"123456789",SM_META_PIXEL_ID:"123456789",SM_CAMPAIGN_ALLOWED_HOSTS:"example.org",SM_CAMPAIGN_CANONICAL_ORIGIN:origin,WORKER_KEY:"a".repeat(64),CAMPAIGN_OPEN:"true",TURNSTILE_SECRET:"fixture-only",SM_RESEARCH_OPEN:"true",SM_SURVEY_CAPI_TOKEN:"fixture",SM_GRAPH_VERSION:"v25.0"};
for(const path of ["/","/blog","/blog/bangladesh-mango-season","/survey","/?email=private","/?utm_medium=test"]){
 test("Worker + browser queue + simulated API "+path,async t=>{
 const sent=[],steps=[],tasks=[],scripts=[],window={};
 t.mock.method(globalThis,"fetch",async(url,o)=>{
 assert(url.startsWith("https://graph.facebook.com/"));
 sent.push(JSON.parse(o.body).data[0]);return Response.json({events_received:1});
 });
 const html=await (await handle(new Request(origin+path),env)).text();
 if(path.includes("test"))return assert(!html.includes("/web-meta.js"));
 const script=await (await handle(new Request(origin+"/web-meta.js"),env)).text();
 const opt={checked:false,addEventListener(_,fn){this.change=fn}};
 const document={currentScript:{dataset:{events:html.match(/data-events="([^"]+)"/)[1],pixel:env.SM_META_PIXEL_ID}},getElementById:()=>opt,addEventListener(_,fn){this.click=fn},createElement:()=>({}),head:{append:x=>scripts.push(x.src)}};
 vm.runInNewContext(script,{URL,location:{href:origin+path},window,document,navigator:{},fetch:(url,o)=>handle(new Request(origin+url,{...o,headers:{...o.headers,Origin:origin,"Content-Length":String(o.body.length),"User-Agent":"fixture","CF-Connecting-IP":"192.0.2.1"}}),env,async(_,r)=>{steps.push(JSON.parse(r.body).step);return Response.json(true)},{waitUntil:p=>tasks.push(p)})});
 assert.equal(sent.length+steps.length+scripts.length,0);
 if(path.includes("email"))return assert.equal(opt.change,undefined);
 opt.checked=true;opt.change();opt.change();
 if(path==="/")document.click({isTrusted:true,target:{closest:()=>true}});
 const n=path==="/"||path.startsWith("/blog/")?2:1;
 for(let i=0;i<100&&steps.filter(x=>x==="queued").length<n;i++)await new Promise(r=>setTimeout(r,5));
 await Promise.all(tasks);
 assert.equal(scripts.length,1);
 const q=window.fbq.queue.filter(x=>x[0].startsWith("track")).map(x=>x[1]+x[3].eventID);
 assert.equal(q.length,n);assert.deepEqual([...q].sort(),sent.map(e=>e.event_name+e.event_id).sort());
 assert.equal(steps.filter(x=>x==="accepted").length,n);
 assert(sent.every(e=>e.event_source_url===origin+path));
 });
}
