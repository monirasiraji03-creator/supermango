import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
const {importLeadAds,readLeadChanges}=await import(pathToFileURL(resolve(process.env.CRM_RC_ROOT || process.cwd(),"supabase/functions/sm-live-message-inbox/leadgen.mjs")));
import test from "node:test";
import assert from "node:assert/strict";
const env=n=>({SM_LIVE_LEADGEN_ENABLED:"true",SM_LIVE_LEADGEN_PAGE_ACCESS_TOKEN:"fixture",SM_LIVE_LEADGEN_GRAPH_VERSION:"v25.0",SM_LIVE_LEADGEN_FORM_ID:"77",SUPABASE_URL:"https://fixture.invalid",SUPABASE_SERVICE_ROLE_KEY:"fixture"})[n];
const lead={page_id:"22",form_id:"77",leadgen_id:"33"};
const batch=readLeadChanges([{id:"22",changes:[{field:"leadgen",value:lead}]}],"22");
test("reject incorrect page",()=>assert.throws(()=>readLeadChanges([{id:"22",changes:[{field:"leadgen",value:{...lead,page_id:"44"}}]}],"22")));
test("exclude organic test leads",async()=>assert.equal((await importLeadAds(batch,"22",env,async()=>Response.json({id:"33",form_id:"77",is_organic:true}))).skipped,1));
test("paid fixture routed only to lead RPC once",async()=>{
let writes=0;
const r=await importLeadAds([...batch,...batch],"22",env,async(u,o)=>{
 if(o.method!=="POST")return Response.json({id:"33",form_id:"77",ad_id:"55",created_time:"2026-12-13T12:00:00Z",field_data:[{name:"full_name",values:["QA Fixture"]}]});
 assert.equal(u,"https://fixture.invalid/rest/v1/rpc/sm_meta_leads_ingest_v1");writes++;assert.equal(JSON.parse(o.body).p_rows.length,1);return Response.json({accepted:1,duplicates:0})
});
assert.equal(writes,1);assert.equal(r.skipped,1);assert.equal(r.accepted,1)
});
