// Staging-only transport. Do not import from the production worker.
// https://developers.facebook.com/docs/marketing-api/conversions-api/using-the-api/
export function testTransport(config,send){
 const {qaDataset,liveDataset,origin,code,version}=config;
 if(config.mode!=="isolated-qa"||!/^TEST[0-9]+$/.test(code)||!/^v[0-9]{2}\.0$/.test(version)||
 ![liveDataset,qaDataset].every(id=>typeof id==="string"&&/^[1-9][0-9]{5,23}$/.test(id))||
 qaDataset===liveDataset||!origin.startsWith('https://')||new URL(origin).origin!==origin||typeof send!=="function")throw Error("QA isolation required");
 return async(url,init)=>{
 if(url!=="https://graph.facebook.com/"+version+"/"+qaDataset+"/events"||init.method!=="POST")throw Error("QA destination rejected");
 const {data}=JSON.parse(init.body);
 if(!Array.isArray(data)||data.length!==1)throw Error("One QA action required");
 const e=data[0],src=new URL(e.event_source_url);
 if(src.origin!==origin||src.search||src.hash||src.username||src.password||!e.event_id||!["PageView","ViewContent","WhatsAppChannelClick","SurveyComplete","CompleteRegistration"].includes(e.event_name))throw Error("QA payload rejected");
 return send(url,{...init,redirect:"error",body:JSON.stringify({data,test_event_code:code})});
 };
}
