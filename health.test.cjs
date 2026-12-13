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
