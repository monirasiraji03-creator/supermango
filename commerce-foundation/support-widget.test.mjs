import {test} from "node:test";
import assert from "node:assert/strict";
import {renderSupport,addSupport} from "../cloudflare/campaign/support-widget.mjs";
test("compact native launcher defaults to Messenger only in both languages",()=>{
 for(const lang of ["bn","en"]){
  const html=renderSupport({lang,dock:true,infoHref:"#season"});
  assert.ok(html.includes('<details class="sm-help" data-dock="true">'));
  assert.ok(html.includes('href="https://m.me/supermangoo"'));
  assert.equal(html.match(/<a /g).length,1);
  assert.doesNotMatch(html,/wa\.me|tel:|<script| open[ >]/);
  assert.ok(addSupport("<style></style><body></body>",{lang}).includes("bottom:calc(76px"));
 }
});
test("two chat actions with configured BD or Meta number, no phone or info menu",()=>{
 for(const whatsapp of ["8801700000000","15559053000"]){
  const html=renderSupport({whatsapp,phone:"8801800000000",infoHref:"#season"});
  assert.ok(html.includes('href="https://wa.me/'+whatsapp+'"'));
  assert.equal(html.match(/<a /g).length,2);
  assert.equal(html.match(/rel="noopener noreferrer"/g).length,2);
  assert.doesNotMatch(html,/tel:|#season/);
 }
 for(const whatsapp of ["invalid","15551935947","15559053000?text=x",null]){
  assert.doesNotMatch(renderSupport({whatsapp}),/wa\.me|tel:/);
 }
});
