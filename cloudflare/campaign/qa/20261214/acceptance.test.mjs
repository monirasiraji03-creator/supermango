import {test} from "node:test";
import assert from "node:assert/strict";
import {receive,decorate,client} from "../../meta.mjs";
import vm from "node:vm";
const host="https://qa.invalid",env={WORKER_KEY:"a".repeat(64),SM_META_PIXEL_ID:"123456789"};
async function ticket(){
const res=await decorate(new Response("<body></body>",{headers:{"Content-Security-Policy":"default-src 'self'"}}),env,"/");
return JSON.parse(decodeURIComponent((await res.text()).match(/data-events="([^"]+)"/)[1])).PageView
}
test("fresh document gets distinct page ticket",async()=>assert.notEqual(await ticket(),await ticket()));
test("expired signed claim is rejected before DB or Graph",async t=>{
const body=await ticket()+"|claim",now=Date.now();
t.mock.method(Date,"now",()=>now+1801000);
const r=await receive(new Request(host+"/web-meta",{method:"POST",body,headers:{Origin:host,"X-SM-Meta":"yes","Content-Length":String(body.length),"CF-Connecting-IP":"192.0.2.1","User-Agent":"fixture"}}),env,{waitUntil:()=>assert.fail()},()=>assert.fail());
assert.equal(r.status,403)
});
test("withdrawal while claim pending prevents late browser init",async()=>{
let resolve;const opt={checked:false,addEventListener(_,fn){this.change=fn}},window={};
vm.runInNewContext(client,{URL,location:{href:host},window,document:{currentScript:{dataset:{events:encodeURIComponent(JSON.stringify({PageView:await ticket()})),pixel:env.SM_META_PIXEL_ID}},getElementById:()=>opt,addEventListener(){}},navigator:{},fetch:()=>new Promise(r=>resolve=r)});
opt.checked=true;opt.change();opt.checked=false;opt.change();resolve({ok:true});await new Promise(setImmediate);assert.equal(window.fbq,undefined)
});
import {dispatch} from "../../meta.mjs";
import {handle} from "../../worker.mjs";
test("CAPI rejects a redirect without replay or forwarding credentials",async()=>{
 let n=0;
 const state=await dispatch({...env,SM_GRAPH_VERSION:"v25.0",SM_SURVEY_CAPI_TOKEN:"fixture"}, {}, async(u,r)=>{n++;assert.equal(r.redirect,"manual");return new Response(null,{status:302,headers:{Location:"https://invalid.example/"}})});
 assert.equal(n,1);assert.equal(state,"unconfirmed")
});
test("ticket claim stops on redirect before any API call",async()=>{
 const body=await ticket()+"|claim";let mode;
 const r=await handle(new Request(host+"/web-meta",{method:"POST",body,headers:{Origin:host,"X-SM-Meta":"yes","Content-Length":String(body.length),"CF-Connecting-IP":"192.0.2.1","User-Agent":"fixture"}}),{...env,SM_CAMPAIGN_ALLOWED_HOSTS:"qa.invalid",SM_CAMPAIGN_CANONICAL_ORIGIN:host,SM_WEB_META_OPEN:"true"},async(u,o)=>{mode=o.redirect;return Response.redirect("https://invalid.example/")},{waitUntil:()=>assert.fail()});
 assert.equal(mode,"manual");assert.equal(r.status,403)
});
