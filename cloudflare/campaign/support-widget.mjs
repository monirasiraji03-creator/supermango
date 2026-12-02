// First-party lightweight support launcher. External links only; no chat SDK, tracking or automatic messages.
const shapes={
 chat:'<path d="M20 11.5a8 8 0 0 1-8.5 8L5 22l1-5a8 8 0 1 1 14-5.5Z"/><circle cx="8.5" cy="11.5" r=".75" fill="currentColor"/><circle cx="12" cy="11.5" r=".75" fill="currentColor"/><circle cx="15.5" cy="11.5" r=".75" fill="currentColor"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 messenger:'<path d="M21 11.5a9 9 0 0 1-9 9l-3-.5-4 2v-4.3A9 9 0 1 1 21 11.5Z" fill="currentColor" stroke="none"/><path d="m6.5 14.2 4.1-5 3 2.2 4-2.2-4.1 5.1-3-2.2z" fill="#1677ff" stroke="none"/>',
 whatsapp:'<path d="M20.5 11.7a8.5 8.5 0 0 1-12.4 7.5L4 20.5l1.3-4A8.5 8.5 0 1 1 20.5 11.7Z"/><path d="M9 7.4c-.8-.4-1.6 1-1.5 2.1.3 2.6 3.7 5.9 6.4 6.3 1.1.1 2.5-.8 2.1-1.6l-2.1-1.2-.9.9c-1.6-.7-2.6-1.7-3.3-3.3l.9-.9Z" fill="currentColor" stroke="none"/>',
 phone:'<path d="M7 3 4 5c-2 5 9 16 14 14l2-3-5-3-2 2c-3-1-4-2-5-5l2-2Z" fill="currentColor" stroke="none"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>'
};
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[n]+'</svg>';
const cleanPhone=x=>typeof x==="string"&&/^8801[3-9][0-9]{8}$/.test(x)?x:"";
export const supportStyles=`
.sm-help{position:fixed;right:clamp(12px,2vw,26px);bottom:calc(22px + env(safe-area-inset-bottom,0px));z-index:1100;color:#fff2cd;font-family:inherit;font-size:14px;line-height:1.4;margin:0;padding:0;border:0;background:none;box-shadow:none}
.sm-help summary{display:flex;align-items:center;justify-content:center;width:56px;height:56px;min-height:56px;border-radius:50%;background:#36081f;border:1px solid #ffc54a;color:#fff2cd;cursor:pointer;list-style:none;margin-left:auto;padding:0;box-shadow:0 5px 18px #23061640}
.sm-help summary::-webkit-details-marker{display:none}.sm-help summary:focus-visible,.sm-help a:focus-visible{outline:3px solid #ffc54a;outline-offset:3px}
.sm-help svg{width:26px;height:26px;flex-shrink:0}.sm-help .sm-close,.sm-help[open] .sm-chat{display:none}.sm-help[open] .sm-close{display:flex}
.sm-help-panel{position:absolute;bottom:68px;right:0;width:min(260px,calc(100vw - 28px));padding:12px;background:#36081f;color:#fff2cd;border:1px solid #ffc54a70;border-radius:14px;box-shadow:0 8px 32px #23061655;max-height:calc(100dvh - 160px);overflow:auto}
.sm-help-panel h2{font:inherit;font-weight:700;font-size:16px;margin:0 0 10px;color:#ffca52}.sm-help-panel p{margin:8px 0 0;font-size:12px;color:#f7d9aa}
.sm-help-panel a{display:flex;gap:10px;align-items:center;min-height:48px;padding:6px;color:#fff2cd;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600}.sm-help-panel a:hover{background:#ffffff12}.sm-help-icon{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;color:white}.sm-help-icon svg{width:25px;height:25px}.sm-help-icon.messenger{background:#1677ff}.sm-help-icon.whatsapp{background:#168a48}.sm-help-icon.phone{background:#168a48}.sm-help-icon.info{background:#82522b}
@media(max-width:760px){.sm-help[data-dock="true"]{bottom:calc(76px + env(safe-area-inset-bottom,0px))}.sm-help summary{width:50px;height:50px;min-height:50px}.sm-help-panel{bottom:60px;max-height:calc(100dvh - 175px)}}
`;
export function renderSupport({lang="bn",dock=false,infoHref="#contact",whatsapp="",phone=""}={}){
 const en=lang==="en",tr=(bn,english)=>en?english:bn;
 const wa=cleanPhone(whatsapp),tel=cleanPhone(phone);
 const link=(href,type,label,external=false)=>'<a href="'+href+'"'+(external?' target="_blank" rel="noopener noreferrer"':'')+'><span class="sm-help-icon '+type+'">'+icon(type)+'</span><span>'+label+'</span></a>';
 // infoHref comes only from internal, authored routes below.
 return '<details class="sm-help" data-dock="'+dock+'"><summary aria-label="'+tr("যোগাযোগের অপশন খুলুন বা বন্ধ করুন","Open or close contact options")+'"><span class="sm-chat">'+icon("chat")+'</span><span class="sm-close">'+icon("close")+'</span></summary><div class="sm-help-panel"><h2>'+tr("কীভাবে সাহায্য করতে পারি?","How can we help?")+'</h2>'+
 (wa?link("https://wa.me/"+wa,"whatsapp","WhatsApp",true):"")+
 link("https://m.me/supermangoo","messenger","Messenger",true)+
 (tel?link("tel:+"+tel,"phone",tr("ফোন করুন","Call us")):"")+
 link(infoHref,"info",tr("মৌসুমের তথ্য ও সহায়তা","Season information & help"))+
 '<p>'+tr("Messenger-এ আমাদের মেসেজ দিন।","Send us a message in Messenger.")+'</p></div></details>';
}
export function addSupport(html,options){
 if(!html.includes("</style>")||!html.includes("</body>"))throw Error("Support widget: missing HTML anchors");
 return html.replace("</style>",supportStyles+"</style>").replace("</body>",renderSupport(options)+"</body>");
}
