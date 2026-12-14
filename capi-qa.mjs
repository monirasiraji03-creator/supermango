// Isolated web build only. Never deploy the original Wrangler configuration for QA.
import {readFile,writeFile,mkdir,rm,copyFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir='cloudflare/campaign';
const out=dir+'/capi-qa';
const ref='fyxbwqpuybhblxdouyxo';
const name='super-mango-capi-web-qa';
const pk=process.env.QA_PUBLISHABLE_KEY;
assert(/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(pk||''),'QA publishable key required');
const {createHash}=await import('node:crypto');
assert.equal(createHash('sha256').update(pk).digest('hex'),'6398488f229318a48d6d68671f17d0a4fc788c4d71774b1be2272e94fbea9ebe','Wrong QA key');
await rm(out,{recursive:true,force:true});
await mkdir(out+'/public',{recursive:true});
let changed=0;
async function isolate(file,dest){
 let src=await readFile(file,'utf8');
 if(src.includes('.supabase.co')){
   assert(src.includes('sb_publishable_'),file);
   src=src.replace(/https:\/\/[a-z]{20}\.supabase\.co/g,'https://'+ref+'.supabase.co').replace(/sb_publishable_[a-zA-Z0-9_-]+/g,pk);
   assert(src.includes(ref+'.supabase.co')&&src.includes(pk));
   changed++;
 }
 assert(!src.replaceAll(ref+'.supabase.co','').includes('.supabase.co'));
 await writeFile(dest,src);
}
const cfg={name,compatibility_date:'2026-12-01',workers_dev:false,preview_urls:false,keep_vars:true,assets:{directory:'./public',not_found_handling:'none'}};
for(const f of await readdir(dir))if(f.endsWith('.mjs')&&!f.endsWith('.test.mjs')&&!['build.mjs','deploy-production.mjs'].includes(f))await isolate(dir+'/'+f,out+'/'+f);
assert.equal(changed,4);
cfg.main='worker.mjs';
cfg.assets.binding='ASSETS';
if(!process.argv.includes('--check')){
 await import('./cloudflare/campaign/build.mjs');
 const {cp}=await import('node:fs/promises');
 await cp(dir+'/public',out+'/public',{recursive:true});
}
await writeFile(out+'/wrangler.json',JSON.stringify(cfg,null,2));
console.log(name,changed,'QA modules isolated. No routes configured.');
