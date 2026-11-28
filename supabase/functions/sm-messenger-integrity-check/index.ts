// Expiring, read-only owner diagnostic. Never reads customer messages, writes DB or emits webhook events.
import { handler } from './handler.mjs';
import {createHmac,createHash} from 'node:crypto';
const APP='1616485546469216', HOST='https://zxrysizswqabcuoknxwl.supabase.co';
const CALLBACK=HOST+'/functions/v1/sm-messenger-webhook-test', EXP=1795901867857;
const encode=new TextEncoder();
const get=(n:string)=>Deno.env.get(n)||'';
const allowed=(o:string)=>/^https:\/\/super-mango-[a-z0-9-]+-monira-team\.vercel\.app$/.test(o);
async function fixture(){
 const key=encode.encode('fixture-only-secret-never-used-for-meta');
 const phrase='SM_OWNER_UAT_'+'a'.repeat(32),now=Date.now(),page='328899030304755',sender='1234567890',mid='sm-non-network-fixture';
 const body=' {\n "object":"page", "entry":'+JSON.stringify([{id:page,messaging:[{sender:{id:sender},recipient:{id:page},timestamp:now,message:{mid,text:phrase}}]}])+', "fixture":"বাংলা 😀 \\u0061"\n}\n';
 const bytes=encode.encode(body);
 const wk=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const web=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',wk,bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 const node=createHmac('sha256',key).update(bytes).digest('hex');
 const vector=createHmac('sha256',new Uint8Array(20).fill(0x0b)).update('Hi There').digest('hex')==='b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7';
 const vars:Record<string,string>={SM_MESSENGER_TEST_APP_SECRET:new TextDecoder().decode(key),SM_MESSENGER_TEST_VERIFY_TOKEN:'v'.repeat(48),SM_MESSENGER_TEST_MODE:'owner_test',SM_MESSENGER_TEST_OWNER_PSID:sender,SM_MESSENGER_TEST_PHRASE:phrase,SM_MESSENGER_TEST_INGEST_TOKEN:'t'.repeat(48),SM_MESSENGER_TEST_PUBLISHABLE_KEY:'sb_publishable_fixture',SM_MESSENGER_TEST_START_MS:String(now-1000),SM_MESSENGER_TEST_END_MS:String(now+10000)};
 let calls=0;
 const fake=async(url:string,init:RequestInit)=>{calls++;const p=JSON.parse(String(init.body));if(url!==HOST+'/rest/v1/rpc/sm_preview_messenger_ingest'||p.p_rows.length!==1||p.p_rows[0].event_key!==createHash('sha256').update(page+'\0'+mid).digest('hex'))throw Error();return new Response('{"inserted":1,"duplicates":0,"test_only":true}',{status:200})};
 const req=(b:Uint8Array)=>new Request(CALLBACK,{method:'POST',headers:{'content-type':'application/json','x-hub-signature-256':'sha256='+web},body:b});
 const ok=await handler(req(bytes),n=>vars[n],fake,()=>now);
 const okBody=await ok.json();
 const bad=await handler(req(encode.encode(body+' ')),n=>vars[n],fake,()=>now);
 return {known_hmac_vector:vector,node_webcrypto_agree:node===web,exact_bytes_accepted:ok.status===200&&okBody.accepted===1,changed_byte_rejected:bad.status===401,calls_only_mock:calls===1};
}
Deno.serve(async req=>{
 const o=req.headers.get('origin')||'', headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
 if(allowed(o)){headers['Access-Control-Allow-Origin']=o;headers['Access-Control-Allow-Methods']='POST, OPTIONS';headers['Access-Control-Allow-Headers']='authorization, apikey, content-type';}
 const out=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers});
 if(!allowed(o))return out({error:'PREVIEW_REQUIRED'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(Date.now()>=EXP)return out({error:'EXPIRED'},410);
 if(req.method!=='POST')return out({error:'POST_REQUIRED'},405);
 const auth=req.headers.get('authorization')||'', key=get('SM_MESSENGER_TEST_PUBLISHABLE_KEY');
 if(!/^Bearer [A-Za-z0-9_.-]{50,8000}$/.test(auth)||!key.startsWith('sb_publishable_'))return out({error:'OWNER_AUTH_REQUIRED'},401);
 try{
 const a=await fetch(HOST+'/rest/v1/rpc/sm_preview_messaging',{method:'POST',headers:{apikey:key,authorization:auth,'Content-Type':'application/json'},body:'{"op":"receipts","payload":{}}',redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!a.ok)return out({error:'OWNER_AUTH_DENIED'},403);
 const v=await a.json();if(v?.test_only!==true||v?.outbound_enabled!==false)return out({error:'OWNER_AUTH_DENIED'},403);
 const raw=await fixture();
 const secret=get('SM_MESSENGER_TEST_APP_SECRET');
 const shape=/^[0-9a-fA-F]{32}$/.test(secret),outer_whitespace=secret!==secret.trim();
 if(!shape)return out({test_only:true,raw_fixture:raw,secret_hex32:shape,outer_whitespace,meta_auth:'NOT_TESTED_SECRET_FORMAT'});
 // Fixed Meta app-level GET, credential only in authorization header. Never return provider body or token.
 const res=await fetch('https://graph.facebook.com/v27.0/'+APP+'/subscriptions',{method:'GET',headers:{Authorization:'Bearer '+APP+'|'+secret,Accept:'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
 const data=await res.json().catch(()=>null);
 const rows=res.ok&&Array.isArray(data?.data)?data.data:null;
 const page=rows?.filter((x:any)=>x?.object==='page')??[];
 return out({test_only:true,raw_fixture:raw,secret_hex32:shape,outer_whitespace,meta_http:res.status,meta_error_code:Number.isInteger(data?.error?.code)?data.error.code:null,meta_auth:rows!==null?'ACCEPTED':'UNVERIFIED',page_callback_matches:rows!==null?page.some((x:any)=>x.callback_url===CALLBACK):null,page_callback_active:rows!==null?page.some((x:any)=>x.callback_url===CALLBACK&&x.active===true):null,messages_app_field:rows!==null?page.some((x:any)=>x.callback_url===CALLBACK&&Array.isArray(x.fields)&&x.fields.some((f:any)=>f==='messages'||f?.name==='messages')):null,live_payload_integrity:'NOT_TESTED',ingestion:'UNCHANGED'});
 }catch{return out({error:'READ_ONLY_DIAGNOSTIC_UNAVAILABLE'},503)}
});