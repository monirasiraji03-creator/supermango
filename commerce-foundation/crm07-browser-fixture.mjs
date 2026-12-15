import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const html=readFileSync(new URL('../commerce-crm.html',import.meta.url),'utf8');
const browser=process.env.SM_TEST_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
assert.ok(existsSync(browser),'Existing browser required');
const mock=String.raw`
const fixtureThreads=[{id:'wa-fixture',channel:'whatsapp',classification:'owner_test',display_name:'Owner QA',name_source:'owner_confirmed',needs_reply:true,unread:false},{id:'ms-fixture',channel:'messenger',classification:'live',display_name:'Synthetic customer',name_source:'owner_confirmed',needs_reply:true,unread:false}];
const inbound={direction:'incoming',kind:'text',body:'Synthetic inbound message',occurred_at:'2026-12-12T01:00:00Z'};
let prohibited=0;
window.fetch=async(url,init)=>{const p=JSON.parse(init.body),op=p.p_op||p.op;let data;
if(url.endsWith('sm_inbox_profile_admin_v1')&&op==='list')data={channels:[{channel:'messenger',enabled:true},{channel:'whatsapp',enabled:true}],threads:fixtureThreads};
else if(url.endsWith('sm_live_inbox_admin_v22')&&op==='read')data={};
else if(url.endsWith('sm_live_inbox_admin_v22')&&op==='needs_reply'){fixtureThreads.find(t=>t.id===p.p.thread_id).needs_reply=p.p.value;data={};}
else if(url.endsWith('sm_inbox_context_v1')&&op==='read')data={thread_id:p.p_thread,timeline:[inbound],total:1,contact:{},history_sync:{complete:true}};
else if(url.endsWith('sm-whatsapp-reply')&&op==='history')data={rows:[{state:'rejected',body:'Synthetic rejected attempt',created_at:'2026-12-12T02:00:00Z'}],mode:'owner_test',test_allowed:true,reply_allowed:true,eligible:false,enabled:false};
else if(url.endsWith('sm-messenger-reply')&&op==='history')data={rows:[],enabled:false,eligible:false};
else {prohibited++;throw Error('Unexpected fixture API '+op);}
return {ok:true,status:200,json:async()=>structuredClone(data)};};
`;
const check=String.raw`
(async()=>{let checks=0;function ok(v,label){if(!v)throw Error(label);checks++}
try{
document.body.classList.add('crm-authenticated');$('workspace').hidden=false;for(const s of document.querySelectorAll('.crm-page>section'))s.hidden=s.id!=='liveInbox';token='fixture-only';await refreshLiveInbox();
await openInboxThread(inboxThreads.find(t=>t.id==='wa-fixture'));ok($('liveMessages').textContent.includes('Synthetic rejected attempt'),'rejected attempt visible');ok($('liveMessages').textContent.includes('2 CRM timeline events'),'combined count');
ok(document.documentElement.scrollWidth<=innerWidth+1,'viewport overflow '+document.documentElement.scrollWidth+'/'+innerWidth);
for(const id of ['inboxChannel','inboxState','inboxClass','inboxSearch','liveMessages','inboxDetails']){const r=$(id).getBoundingClientRect();ok(r.right<=innerWidth+1&&r.left>=-1,id+' clipped');}
const oldButton=[...$('inboxDetails').querySelectorAll('button')].find(b=>b.textContent==='Mark handled');$('inboxChannel').value='messenger';$('inboxChannel').dispatchEvent(new Event('change'));ok(activeInboxId===null,'filter clears hidden thread');ok(!$('liveMessages').textContent.includes('Synthetic rejected attempt'),'history cleared');await oldButton.onclick();ok(fixtureThreads[0].needs_reply,'detached action blocked');
$('inboxChannel').value='all';$('inboxState').value='needs_reply';renderInboxThreads();await openInboxThread(inboxThreads.find(t=>t.id==='wa-fixture'));const handled=[...$('inboxDetails').querySelectorAll('button')].find(b=>b.textContent==='Mark handled');await handled.onclick();ok(!fixtureThreads[0].needs_reply&&activeInboxId===null,'handled clears selection');ok($('inboxCount').textContent.startsWith('1 / 2'),'handled count');
$('inboxState').value='all';renderInboxThreads();await openInboxThread(inboxThreads.find(t=>t.id==='ms-fixture'));ok($('liveMessages').textContent.includes('Synthetic customer'),'Messenger selection');fixtureThreads[1].classification='validation_test';await refreshLiveInbox();ok($('liveMessages').querySelector('[data-inbox-classification]').textContent==='Validation test','header sync');$('inboxClass').value='owner_test';renderInboxThreads();ok(activeInboxId===null,'type filter clears');$('inboxClass').value='all';renderInboxThreads();await openInboxThread(inboxThreads.find(t=>t.id==='wa-fixture'));$('inboxSearch').value='no such name';renderInboxThreads();ok(activeInboxId===null,'search clears');ok(prohibited===0,'no unexpected network operation');
document.body.dataset.qa='PASS '+innerWidth+' '+checks;
}catch(e){document.body.dataset.qa='FAIL '+e.message}
})();
`;
const source=html.replace(/connect-src [^;]+;/,'connect-src \'none\';').replace('<script>','<script>'+mock+'\n').replace('</script>',check+'\n</script>');
const dir=mkdtempSync(join(tmpdir(),'sm-crm07-fixture-'));
try{
const file=join(dir,'test.html');
const widths=[320,390,768,1366];
// An iframe forces true CSS viewport widths even if Chromium imposes a minimum outer window size.
const escaped=JSON.stringify(source).replaceAll('<','\\u003c');
writeFileSync(file,'<!doctype html><body><pre id="result">WAITING</pre><script>const source='+escaped+';const widths='+JSON.stringify(widths)+';const frames=widths.map(w=>{const f=document.createElement("iframe");f.style.width=w+"px";f.style.height="800px";f.srcdoc=source;document.body.append(f);return f});let n=0;const timer=setInterval(()=>{const results=frames.map(f=>f.contentDocument?.body?.dataset.qa||"WAITING");if(results.every(s=>s!=="WAITING")||++n>150){document.getElementById("result").textContent=results.join("|");clearInterval(timer)}},40);</script>','utf8');
const run=spawnSync(browser,['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--user-data-dir='+join(dir,'profile'),'--virtual-time-budget=12000','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:45000,maxBuffer:8*1024*1024});
const summary=run.stdout?.match(/<pre id="result">([^<]+)<\/pre>/)?.[1];
console.log('CRM-07 real DOM fixture:',summary||'no DOM result');
assert.equal(run.error,undefined,run.error?.message);assert.equal(run.status,0);assert.ok(summary);for(const width of widths)assert.match(summary,new RegExp('PASS '+width+' \\d+'));
}finally{try{rmSync(dir,{recursive:true,force:true})}catch{}}
