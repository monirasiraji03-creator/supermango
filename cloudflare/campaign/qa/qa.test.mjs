import {testTransport} from './qa-transport.mjs';
import {dispatch} from '../meta.mjs';
import {surveySubmit} from '../survey.mjs';
import {questions} from '../survey-questions.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const cfg={mode:"isolated-qa",origin:"https://qa.invalid",liveDataset:"111111111",qaDataset:"222222222",version:"v25.0",code:"TEST123"};
const env={SM_GRAPH_VERSION:cfg.version,SM_META_PIXEL_ID:cfg.qaDataset,SM_SURVEY_CAPI_TOKEN:"fixture",SM_RESEARCH_OPEN:"true",SM_SURVEY_META_OPEN:"true",SM_CAMPAIGN_CANONICAL_ORIGIN:cfg.origin,WORKER_KEY:"a".repeat(64),TURNSTILE_SECRET:"fixture-only"};
for(const bad of [{code:""},{mode:"production"},{qaDataset:cfg.liveDataset},{version:""}])test("deny "+Object.keys(bad),()=>assert.throws(()=>testTransport({...cfg,...bad},()=>{})));
for(const name of ["PageView","ViewContent","WhatsAppChannelClick","CompleteRegistration","SurveyComplete"]){
 test(name+" isolated transport",async()=>{
 let body;
 const mock=testTransport(cfg,async(url,opt)=>{body=JSON.parse(opt.body);return Response.json({events_received:1})});
 const id=crypto.randomUUID();
 if(name==="SurveyComplete"){
 const p={id,version:"AW02-V1",consent:true,eligible:true,answers:Object.fromEntries(questions.map(([k,,n,opts])=>[k,[opts[0][0]]])),district:"BD3026",note:"",token:"mock"};
 const req=new Request(cfg.origin+"/survey/submit?utm_source=facebook&utm_medium=paid_social&utm_campaign=AW02",{method:"POST",headers:{"origin":cfg.origin,"content-type":"application/json","cf-connecting-ip":"192.0.2.1","X-SM-Meta":"yes"},body:JSON.stringify(p)});
 const jobs=[];
 const r=await surveySubmit(req,env,async(url,opt)=>url.includes("graph.facebook.com")?mock(url,opt):Response.json(url.includes("turnstile")?{success:true,hostname:"qa.invalid",action:"sm_research"}:url.includes("entry_v1")?true:{ok:true,duplicate:false}),{waitUntil:p=>jobs.push(p)});
 await Promise.all(jobs);assert.equal((await r.json()).measure.event,body.data[0].event_id);
 }else{
 assert.equal(await dispatch(env,{event_name:name,event_id:id,event_source_url:cfg.origin+"/"},mock),"accepted");
 assert.equal(body.data[0].event_id,id);
 }
 assert.equal(body.data[0].event_name,name);assert.equal(body.test_event_code,cfg.code);assert(!JSON.stringify(body).includes("answers"));
 });
}
