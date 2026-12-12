const assert=require('node:assert/strict'),vm=require('node:vm'),html=require('node:fs').readFileSync('commerce-crm.html','utf8');
for(const s of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(s[1]);
const el=(tag,t)=>({tag,t,style:{},children:[],validity:{valid:true},setAttribute(){},append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a}});
const box=el("div"),ctx={el,$:()=>box};
vm.runInNewContext(html.slice(html.indexOf("function renderPaidFunnel"),html.indexOf("async function refreshResearch")),ctx);
ctx.renderPaidFunnel([{region:"dhaka_savar",entry:{view:8,exit:3},started:4,completed:2,matched:2,incomplete:2,unmatched:0}]);
const d=box.children[2].children;
assert.match(d[1].t,/50.0%/);assert.match(d[2].t,/পেজ খোলা 8.*না দিয়ে শেষ 3/);const v=d[3].children[0],c=d[4].children[0];v.valueAsNumber=10;c.value="40";c.valueAsNumber=40;c.oninput();assert.match(d[5].textContent,/40.0%.*20.0%.*৳20.00/);
assert(!JSON.stringify(box).match(/NaN|Infinity/));console.log("CRM formula and syntax checks passed");