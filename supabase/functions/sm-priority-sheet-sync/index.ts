// Owner-only sheet bridge. No customer data or credentials in logs.
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"no-store","x-content-type-options":"nosniff"}});
Deno.serve(async(req)=>{
 if(req.method!=="POST")return response({ok:false},405);
 const key=req.headers.get("x-sm-sheet-key")||"";
 if(!/^[a-f0-9]{64}$/.test(key))return response({ok:false},401);
 if(!req.headers.get("content-type")?.startsWith("application/json"))return response({ok:false},415);
 try{
 const raw=await req.text();if(raw.length>2048)return response({ok:false},413);
 const body=JSON.parse(raw);const op=body?.op;
 if(!["health","pending","ack"].includes(op))return response({ok:false},400);
 const payload:Record<string,unknown>={sync_key:key};
 if(op==="ack"){if(typeof body.id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(body.id)||!Number.isInteger(body.revision)||body.revision<1)return response({ok:false},400);payload.id=body.id;payload.revision=body.revision;}
 const base=Deno.env.get("SUPABASE_URL"),serverKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!base||!serverKey)return response({ok:false},503);
 const r=await fetch(base+"/rest/v1/rpc/sm_campaign_sheet_sync_v3",{method:"POST",headers:{apikey:serverKey,authorization:"Bearer "+serverKey,"content-type":"application/json"},body:JSON.stringify({op,payload}),signal:AbortSignal.timeout(12000)});
 if(!r.ok)return response({ok:false},r.status===401||r.status===403?401:503);
 return response(await r.json());
 }catch{return response({ok:false},503)}
});