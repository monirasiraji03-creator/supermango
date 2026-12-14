// Compact, first-party contact launcher. No SDK, tracking or automatic messages.
const shapes={
 chat:'<path d="M12 3C6.5 3 2 6.8 2 11.5c0 4.6 4.5 8.5 10 8.5.8 0 1.5-.1 2.2-.3l5.3 2-1.1-4C20.6 16.1 22 14 22 11.5 22 6.8 17.5 3 12 3Z" fill="white"/><circle cx="7.5" cy="11.5" r="1.15" fill="#17483f"/><circle cx="12" cy="11.5" r="1.15" fill="#17483f"/><circle cx="16.5" cy="11.5" r="1.15" fill="#17483f"/>',
 close:'<path d="m6 6 12 12M18 6 6 18" fill="none" stroke="white" stroke-width="2" stroke-linecap="round"/>',
 messenger:'<path d="M3.6 15.3 8.9 7.8c.6-.8 1.7-1 2.5-.4l3.1 2.5 5.6-4.2c.6-.4 1.3.3.9.9l-5.3 8.2c-.5.8-1.7 1-2.4.4l-3.2-2.5-5.6 3.5c-.6.4-1.3-.3-.9-.9Z" fill="white"/>',
 whatsapp:'<path d="M7.1 3.6c-.5-.4-1.4-.4-1.9.2-1.1 1.1-1.9 2.6-1.5 4.4.9 5.6 6.3 11 11.9 11.9 1.7.3 3.3-.4 4.4-1.5.6-.6.6-1.5.1-1.9l-3.7-2.5c-.5-.3-1.1-.2-1.5.2l-1.4 1.5c-2.5-1-4.9-3.4-5.9-5.9l1.5-1.4c.4-.4.5-1 .2-1.5Z" fill="white"/>'
};
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+shapes[n]+'</svg>';
const cleanPhone=x=>typeof x==="string"&&/^(?:8801[3-9][0-9]{8}|1555[2-9][0-9]{6})$/.test(x)?x:"";
export const supportStyles=`
.sm-help{position:fixed;right:clamp(12px,2vw,24px);bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:1100;margin:0;padding:0;border:0;background:none;box-shadow:none;line-height:1}
.sm-help summary,.sm-help .sm-help-panel a{display:grid;place-items:center;width:48px;height:48px;min-height:48px;padding:0;border:0;border-radius:50%;color:#fff;text-decoration:none;box-shadow:0 3px 12px #0003;cursor:pointer;flex:none}
.sm-help summary{background:#17483f;list-style:none;margin:0 0 0 auto}
.sm-help summary::-webkit-details-marker{display:none}.sm-help summary::marker{content:""}
.sm-help svg{width:26px;height:26px;display:block;flex-shrink:0}
.sm-help summary:focus-visible,.sm-help a:focus-visible{outline:3px solid #ffc54a;outline-offset:3px}
.sm-help .sm-close,.sm-help[open] .sm-chat{display:none}.sm-help[open] .sm-close{display:block}
.sm-help-panel{position:absolute;right:0;bottom:calc(100% + 9px);display:flex;flex-direction:column;align-items:center;gap:9px;margin:0;padding:0;border:0;background:none;box-shadow:none}
.sm-help:not([open]) .sm-help-panel{display:none}
.sm-help .sm-help-panel a{position:relative;overflow:visible}
.sm-help .sm-help-panel a.whatsapp{background:#25d366;--signal:#08b958;--halo:#43ff9f}
.sm-help .sm-help-panel a.messenger{background:linear-gradient(150deg,#ff695d 4%,#d331b3 38%,#8a35f1 67%,#147bff 100%);--signal:#9851ff;--halo:#ff8bfa;--offset:-1.25s}
@media(prefers-reduced-motion:no-preference){
.sm-help[open] .sm-help-panel a::before,.sm-help[open] .sm-help-panel a::after{content:"";position:absolute;inset:-3px;border-radius:50%;pointer-events:none}
.sm-help[open] .sm-help-panel a::before{border:1.5px solid var(--signal);box-shadow:0 0 6px var(--halo);animation:sm-wave 2.5s ease-out var(--offset,0s) infinite}
.sm-help[open] .sm-help-panel a::after{border:2px solid transparent;border-top-color:#fff;border-right-color:var(--halo);filter:drop-shadow(0 0 3px var(--signal));animation:sm-orbit 2.5s linear var(--offset,0s) infinite}
@keyframes sm-orbit{to{transform:rotate(1turn)}}
@keyframes sm-wave{0%{opacity:0;transform:scale(.95)}14%{opacity:.85}72%,100%{opacity:0;transform:scale(1.2)}}
}
@media(max-width:760px){.sm-help[data-dock="true"]{bottom:calc(76px + env(safe-area-inset-bottom,0px))}}

`;
export function renderSupport({lang="bn",dock=false,whatsapp=""}={}){
 const en=lang==="en",tr=(bn,english)=>en?english:bn;
 const wa=cleanPhone(whatsapp);
 const link=(href,type,label)=>'<a class="'+type+'" href="'+href+'" aria-label="'+label+'" title="'+label+'" target="_blank" rel="noopener noreferrer">'+icon(type)+'</a>';
 return '<details class="sm-help" data-dock="'+dock+'" open><summary aria-label="'+tr("যোগাযোগের অপশন খুলুন বা বন্ধ করুন","Open or close contact options")+'"><span class="sm-chat">'+icon("chat")+'</span><span class="sm-close">'+icon("close")+'</span></summary><div class="sm-help-panel">'+
 (wa?link("https://wa.me/"+wa,"whatsapp","WhatsApp"):"")+
 link("https://m.me/supermangoo","messenger","Messenger")+
 '</div></details>';
}
export function addSupport(html,options){
 if(!html.includes("</style>")||!html.includes("</body>"))throw Error("Support widget: missing HTML anchors");
 return html.replace("</style>",supportStyles+"</style>").replace("</body>",renderSupport(options)+"</body>");
}
