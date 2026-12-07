// Super Mango Priority Club — bind this script to the private Lead Register.
// Set SM_PRIORITY_SYNC_KEY in Project Settings > Script properties. Never paste the key into source.
const SM_SHEET_ID="1vhWncEX3x5sMIWGrJPsiktfVYdhM_PwMgnDR6wTRsFA";
const SM_SYNC_URL="https://zxrysizswqabcuoknxwl.supabase.co/functions/v1/sm-priority-sheet-sync";
const SM_HEADERS=["lead_id","created_at","state","customer_name","mobile","district","thana_upazila","other_thana","area","mango_type","varieties","pack_kg","contact_channel","season_consent","marketing_consent","consent_version","source","campaign_ref","qualified_at","withdrawn_at","sync_revision"];
function smRpc(op,fields){
 const k=PropertiesService.getScriptProperties().getProperty("SM_PRIORITY_SYNC_KEY");
 if(!k||!/^[a-f0-9]{64}$/.test(k))throw Error("Scoped sync key missing. Configure Script Properties.");
 const r=UrlFetchApp.fetch(SM_SYNC_URL,{method:"post",contentType:"application/json",headers:{"x-sm-sheet-key":k},payload:JSON.stringify(Object.assign({op:op},fields||{})),muteHttpExceptions:true,followRedirects:false});
 if(r.getResponseCode()!==200)throw Error("Sheet sync failed: HTTP "+r.getResponseCode());
 return JSON.parse(r.getContentText());
}
function smRow(l){
 const p=l.profile||{},w=l.state==="withdrawn",text=v=>v==null?"":String(v),list=v=>Array.isArray(v)?v.join(", "):"";
 return [l.id,l.created_at,l.state,w?"":p.customer_name,w?"":l.phone,w?"":p.district_code,w?"":p.thana_code,w?"":p.thana_other,w?"":p.area,w?"":list(p.preferences),w?"":list(p.varieties),w?"":l.pack_kg,w?"":p.contact_channel,w?"false":"true",w?"false":p.marketing_consent===true?"true":"false",l.consent_version,l.source,l.campaign,l.qualified_at,l.withdrawn_at,l.sync_revision].map(text);
}
// Prevent formulas, preserve leading zeros; format all values as literal strings.
function smSafe(v){return /^[\s]*[=+\-@]/.test(v)?"'"+v:v;}
function smSheet(){
 const ss=SpreadsheetApp.openById(SM_SHEET_ID),s=ss.getSheetByName("Lead Inbox");
 if(!s||JSON.stringify(s.getRange(1,1,1,SM_HEADERS.length).getDisplayValues()[0])!==JSON.stringify(SM_HEADERS))throw Error("Lead Inbox header mismatch");
 return {ss:ss,s:s};
}
function syncPriorityLeads(){
 const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;
 try{
 const {ss,s}=smSheet(),pending=smRpc("pending",{}).rows;
 if(!Array.isArray(pending)||pending.length>100)throw Error("Invalid pending response");
 const index=new Map(),last=s.getLastRow();
 if(last>1)s.getRange(2,1,last-1,1).getDisplayValues().forEach((r,i)=>{if(r[0]){if(index.has(r[0]))throw Error("Duplicate lead_id in Sheet; stop.");index.set(r[0],i+2)}});
 for(const l of pending){
 if(!/^[a-f0-9-]{36}$/i.test(l.id)||!Number.isInteger(l.sync_revision)||l.sync_revision<1||!["unverified","qualified","withdrawn"].includes(l.state))throw Error("Invalid lead envelope");
 let row=index.get(l.id);
 if(row){const old=Number(s.getRange(row,21).getDisplayValue());if(old>l.sync_revision)throw Error("Stale lead revision");}
 else{row=s.getLastRow()+1;if(row>s.getMaxRows())s.insertRowsAfter(s.getMaxRows(),Math.max(100,row-s.getMaxRows()));index.set(l.id,row);}
 const data=smRow(l),range=s.getRange(row,1,1,SM_HEADERS.length);
 range.setNumberFormat("@");range.setValues([data.map(smSafe)]);SpreadsheetApp.flush();
 const actual=range.getDisplayValues()[0];if(actual[0]!==l.id||Number(actual[20])!==l.sync_revision||actual[2]!==l.state||actual[4]!==data[4]||actual[3]!==data[3])throw Error("Sheet readback mismatch");
 if(l.state==="withdrawn"&&actual.slice(3,13).some(Boolean))throw Error("Withdrawal not scrubbed");
 const ack=smRpc("ack",{id:l.id,revision:l.sync_revision});if(ack.ok!==true)throw Error("Revision changed before acknowledgement; next run will retry");
 }
 ss.getSheetByName("Read Me").getRange("B4").setValue("Authorized sync checked "+new Date().toISOString()+"; processed "+pending.length+" record(s).");
 }finally{lock.releaseLock();}
}
function installPrioritySync(){
 smSheet();if(smRpc("health",{}).ok!==true)throw Error("Sync health failed");
 syncPriorityLeads();
 const triggers=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="syncPriorityLeads");
 if(triggers.length>1)throw Error("Multiple sync triggers; review existing triggers.");
 if(!triggers.length)ScriptApp.newTrigger("syncPriorityLeads").timeBased().everyMinutes(5).create();
}
// This script never sends marketing messages, creates sales or qualifies contacts.
// Withdrawal clears active PII cells; retained Google version history is subject to retention policy.
