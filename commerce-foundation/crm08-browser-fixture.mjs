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
let calls=0,prohibited=0;
const fixtureSources=['instagram_dm','facebook_comment','instagram_comment','messenger'].map((source,i)=>({source_key:'fixture:'+i,customer_key:'fixture:'+i,source,name:'Same name',phone:null,email:null,identity_status:'provider_reviewed',stage:'conversation',occurred_at:'2026-12-15T01:00:00Z',profile:{account_label:'Synthetic account',interaction_count:2,consent_status:'not_granted'},possible_phone_matches:0,link_status:'source_only'}));
const fixtureCoverage=Object.fromEntries(['instagram_dm','facebook_comment','instagram_comment'].map(s=>[s,{verified_accounts:0,reviewed_sources:0}]));
window.fetch=async(url,init)=>{const p=JSON.parse(init.body);
if(!url.endsWith('/sm_customer360_list_v1')||p.p_limit!==100){prohibited++;throw Error('Unexpected fixture request');}
calls++;return {ok:true,status:200,json:async()=>({source_records:4,candidate_phone_groups:0,verified_cross_source_links:0,distinct_customer_count:null,rows:structuredClone(fixtureSources),social_coverage:fixtureCoverage})};};
`;
const check=String.raw`
(async()=>{let checks=0;function ok(v,label){if(!v)throw Error(label);checks++}
try{
document.body.classList.add('crm-authenticated');$('workspace').hidden=false;for(const s of document.querySelectorAll('.crm-page>section'))s.hidden=s.id!=='customer360';token='fixture-only';await refreshCustomer360(0);
ok(calls===1,'one read-only request');ok($('c360Coverage').querySelectorAll('.c360-channel').length===3,'three social sources');ok($('c360Coverage').textContent.includes('Connection pending'),'unconnected status');
ok($('c360Rows').querySelectorAll('.c360-card').length===4,'same names not merged');ok($('c360Kpis').textContent.includes('Not measured'),'no invented unique customers');
for(const s of ['instagram_dm','facebook_comment','instagram_comment']){$('c360Source').value=s;c360Render();ok($('c360Rows').querySelectorAll('.c360-card').length===1,'source filter '+s);const card=$('c360Rows').querySelector('.c360-card');card.open=true;ok(card.textContent.includes('Marketing consent: not granted'),'consent '+s);ok(card.textContent.includes('No automated reply or follow-up enabled'),'no auto send '+s);ok(!card.querySelector('a[href="#liveInbox"]'),'no incorrect Inbox navigation');}
ok(document.documentElement.scrollWidth<=innerWidth+1,'viewport overflow '+document.documentElement.scrollWidth+'/'+innerWidth);
for(const id of ['c360Coverage','c360Search','c360Source','c360Rows']){const r=$(id).getBoundingClientRect();ok(r.right<=innerWidth+1&&r.left>=-1,id+' clipped');}
$('c360Source').value='';$('c360Search').value='nonexistent';c360Render();ok($('c360Rows').textContent.includes('No matching source records'),'empty state');ok(prohibited===0,'no unexpected network operation');
document.body.dataset.qa='PASS '+innerWidth+' '+checks;
}catch(e){document.body.dataset.qa='FAIL '+e.message}
})();
`;
const source=html.replace(/connect-src [^;]+;/,'connect-src \'none\';').replace('<script>','<script>'+mock+'\n').replace('</script>',check+'\n</script>');
const dir=mkdtempSync(join(tmpdir(),'sm-crm08-fixture-'));
try{
const file=join(dir,'test.html');
const widths=[320,390,768,1366];
// An iframe forces true CSS viewport widths even if Chromium imposes a minimum outer window size.
const escaped=JSON.stringify(source).replaceAll('<','\\u003c');
writeFileSync(file,'<!doctype html><body><pre id="result">WAITING</pre><script>const source='+escaped+';const widths='+JSON.stringify(widths)+';const frames=widths.map(w=>{const f=document.createElement("iframe");f.style.width=w+"px";f.style.height="800px";f.srcdoc=source;document.body.append(f);return f});let n=0;const timer=setInterval(()=>{const results=frames.map(f=>f.contentDocument?.body?.dataset.qa||"WAITING");if(results.every(s=>s!=="WAITING")||++n>150){document.getElementById("result").textContent=results.join("|");clearInterval(timer)}},40);</script>','utf8');
const run=spawnSync(browser,['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--user-data-dir='+join(dir,'profile'),'--virtual-time-budget=12000','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:45000,maxBuffer:8*1024*1024});
const summary=run.stdout?.match(/<pre id="result">([^<]+)<\/pre>/)?.[1];
console.log('CRM-08 real DOM fixture:',summary||'no DOM result');
assert.equal(run.error,undefined,run.error?.message);assert.equal(run.status,0);assert.ok(summary);for(const width of widths)assert.match(summary,new RegExp('PASS '+width+' \\d+'));
}finally{try{rmSync(dir,{recursive:true,force:true})}catch{}}
