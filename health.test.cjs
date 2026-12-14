const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const src=fs.readFileSync(__dirname+"/commerce-crm.html","utf8").split("<script>")[1].split("</script>")[0];
new vm.Script(src);
const code=src.slice(src.indexOf("async function webHealth"),src.indexOf("async function refreshResearch"));
for(const mode of ["success","error","empty","logout"]){
 test(mode,async()=>{
 const texts=[];
 const el=(tag,t)=>{if(t)texts.push(t);return {append(){},style:{},isConnected:true}};
 const ctx={token:"active",el,$:()=>el(),req:async(path,body,auth)=>{
 assert.equal(auth,true);assert.equal(path,"/rest/v1/rpc/sm_meta_health");
 if(mode==="error")throw Error();
 if(mode==="logout")ctx.token=null;
 return mode==="empty"?[]:[{name:"PageView",accepted:18,last_error:"permission",last_ok:"2026-12-13T00:00:00Z"}];
 }};
 await vm.runInNewContext(code+';webHealth(token)',ctx);
 assert.equal(texts.includes("PageView"),mode==="success");
 if(mode==="success")assert(texts.includes("18")&&texts.includes("permission"));
 if(mode==="empty")assert(texts.some(t=>t.includes("রেকর্ড হয়নি")));
 if(mode==="error")assert(texts.some(t=>t.includes("পাওয়া যায়নি")));
 if(mode==="logout")assert.equal(texts.length,1);
 });
}
test("health: evidence independent of attempts, acceptance and stage",async()=>{
 const texts=[],el=(tag,t)=>{if(t)texts.push(t);return {append(){},style:{},isConnected:true}};
 await vm.runInNewContext(code+';webHealth(token)',{token:"ok",el,$:()=>el(),req:async()=>[{environment:"qa",name:"PageView",attempts:21,actions:20,browser_queue:19,accepted:17,pending:1,uncertain:2,failed:0,missing:0,no_match:0,suppressed:0,receipts:0,deduplicated:0}]});
 assert(texts.includes("QA")&&texts.includes("21")&&texts.includes("17"));
 assert.equal(texts.filter(v=>v==="যাচাই বাকি").length,2);
});
test("source timeline preserves records and only shows verified link dates",()=>{
 const fragment=src.slice(src.indexOf("function c360Timeline"),src.indexOf("function c360Render"));
 const rows=[{source:"priority",profile:{source:"facebook",campaign:"QA",marketing_consent:false},occurred_at:"2026-12-13",stage:"unverified",linked_at:"2026-12-14"},{source:"meta",stage:"new",occurred_at:"2026-12-11",linked_at:"2026-12-14",link_status:"owner_confirmed"}];
 const result=vm.runInNewContext(fragment+";c360Timeline(rows)",{rows,c360Labels:{}});
 assert.deepEqual(Array.from(result,e=>e.label),["meta · new","priority · unverified · facebook / QA","meta · Identity link confirmed"]);
 assert.equal(rows[0].profile.marketing_consent,false)
});
