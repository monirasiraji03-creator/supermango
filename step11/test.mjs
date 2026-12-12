import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {handle} from './handler.mjs';
const id='a96df4eb-964d-45a2-a14a-6f63f6cfacc9',other=crypto.randomUUID(),origin='https://example.invalid';
const auth='Bearer x.'+Buffer.from(JSON.stringify({sub:other,session_id:other,role:'authenticated'})).toString('base64url')+'.x';
let calls=0,reserved=false,eligible=true;
const env=k=>k.endsWith('ORIGIN')?origin:k.endsWith('ENABLED')?'true':k.endsWith('WABA_REF')?'1895257328135413':k.endsWith('ACCOUNT_REF')?'1511035505427628':k.endsWith('GRAPH_VERSION')?'v27.0':k==='SUPABASE_URL'?origin:k.endsWith('APP_ID')?'1616485546469216':'x'.repeat(32);
async function mock(url,o){
 assert(!String(url).includes('x'.repeat(32)));const path=new URL(url).pathname;
 if(path.endsWith('/user'))return Response.json({id:other});
 if(path.endsWith('/debug_token'))return Response.json({data:{expires_at:0,is_valid:true,app_id:'1616485546469216',scopes:['whatsapp_business_messaging']}});
 if(path.endsWith('/phone_numbers'))return Response.json({data:[{id:'1511035505427628',display_phone_number:'+1 555-905-3000'}]});
 if(path.endsWith('/messages')){calls++;throw Error('timeout')}
 const p=JSON.parse(o.body);
 if(p.p_op==='history')return Response.json({eligible,rows:[]});
 if(p.p_op==='reserve'){if(reserved)return Response.json({dispatch:false,state:'unknown'});reserved=true;return Response.json({dispatch:true,page:'1511035505427628',recipient:'456'})}
 assert.equal(p.p_state,'unknown');return Response.json({});
}
const run=async(extra={},headers={})=>(await handle(new Request(origin,{method:'POST',headers:{origin,authorization:auth,...headers},body:JSON.stringify({op:'send',thread_id:id,request_id:other,text:'hello',...extra})}),env,mock)).json();
assert.equal((await run({},{origin:'https://bad.invalid'})).error,'ORIGIN_DENIED');
assert.equal((await run({},{authorization:''})).error,'NOT_AUTHORIZED');
assert.equal((await run({thread_id:other})).error,'TEST_THREAD_ONLY');
for(const text of ['','  ','x'.repeat(2001)])assert.equal((await run({text})).error,'INVALID_MESSAGE');
eligible=false;assert.equal((await run()).error,'WINDOW_CLOSED');eligible=true;
const results=await Promise.all([run(),run()]);assert.equal(results.filter(x=>x.reused).length,1);assert.equal((await run()).reused,true);assert.equal(calls,1);
console.log('handler pass · simulated reservation, timeout, duplicate');
for(const state of ['unknown','accepted','rejected']){
 let count=0,rows=[];
 function el(tag,textContent){return {tag,textContent,style:{},isConnected:true,children:[],append(...xs){this.children.push(...xs)},replaceChildren(){this.children=[]},setAttribute(){},value:''}}
 const box=el(),timeline=el();
 const ctx={crypto,Array,AbortSignal,token:true,KEY:'',HOST:'',activeInboxId:id,el,inboxDate:String,refreshLiveInbox:async()=>{},inboxContext:async()=>({thread_id:id,timeline:[{body:'hello',occurred_at:'2026-01-01'}]}),fetch:async(url,o)=>{
 assert.equal(url,'/functions/v1/sm-whatsapp-reply');const p=JSON.parse(o.body);
 if(p.op==='send'){count++;rows.push({state,body:p.text,created_at:'2026-02-02'});return Response.json({state})}
 return Response.json({rows,mode:'owner_test',enabled:true,eligible:true,test_allowed:true,reply_allowed:true,token_verified:true,test_only:true})}};
 vm.runInNewContext(fs.readFileSync(new URL('../commerce-crm.html',import.meta.url),'utf8').split("const waPending=new Set();").map((s,i)=>i?"const waPending=new Set();"+s.split("async function openInboxThread(t)")[0]:"").join(""),ctx);await ctx.mountWhatsAppReply(box,id,timeline);
 const [,,check,input,send,status]=box.children[0].children;
 await check.onclick();for(const value of ['  ','a'.repeat(2001)]){input.value=value;input.oninput();assert(send.disabled)}
 input.value='QA';input.oninput();await Promise.all([send.onclick(),send.onclick()]);assert.equal(count,1);assert(send.disabled);
 assert.equal(timeline.children[0].children[1].textContent,'hello');assert.equal(timeline.children[1].children[1].textContent,'QA');
 console.log(status.textContent);
}