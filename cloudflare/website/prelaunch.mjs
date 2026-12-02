const varieties = [
  ["himsagar","হিমসাগর","Himsagar","webp"],
  ["gopalbhog","গোপালভোগ","Gopalbhog","webp"],
  ["langra","ল্যাংড়া","Langra","webp"],
  ["amrapali","আম্রপালি","Amrapali","webp"],
  ["harivanga","হাঁড়িভাঙ্গা","Haribhanga","webp"],
  ["fazli","ফজলি","Fazli","webp"],
  ["gourmoti","গৌড়মতি","Gourmati","jpg"],
  ["banana-mango","ব্যানানা ম্যাঙ্গো","Banana Mango","webp"],
];
const packs = [
  ["৩","3","Discovery","প্রথমবার চেখে দেখার জন্য","For your first taste"],
  ["৫","5","Small Family","ছোট পরিবারের জন্য","For a small family"],
  ["১০","10","Medium Family","পরিবার ও অতিথি আপ্যায়নের জন্য","For family and guests"],
  ["২০","20","Big Family","বড় পরিবার ও আনন্দের আয়োজনের জন্য","For larger families and gatherings"],
];
const icons = [
  '<path d="M20 4C8 3 3 8 5 16c7 3 14-2 15-12ZM3 21 15 9"/>',
  '<path d="m12 2 9 4v6c0 5-4 8-9 10-5-2-9-5-9-10V6Z"/><path d="m8 12 3 3 5-6"/>',
  '<path d="M2 4h13v13H2zM15 8h4l3 4v5h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  '<path d="M20 5a5 5 0 0 0-8 2 5 5 0 0 0-8-2c-4 4 0 9 8 15 8-6 12-11 8-15Z"/>'
];
const mango = "#ffb51f";
const mobileIcons = {
  home:'<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3Z"/>',
  packs:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  cart:'<path d="M5 8h14l2 13H3L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
  account:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>'
};
const mobileIcon=(name)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+mobileIcons[name]+'</svg>';
export function renderPrelaunch(language="bn") {
  const en=language==="en", tr=(bn,english)=>en?english:bn;
  const lang=en?"en":"bn";
  const shopLink=(view,extra="")=>"/shop.html?view="+view+"&amp;lang="+lang+extra;
  const benefits=[
    ["বাগান থেকে সংগ্রহ","সরাসরি সংগ্রহের লক্ষ্য","Orchard sourcing","Direct sourcing goal"],
    ["যত্নে বাছাই","মান যাচাইয়ের অঙ্গীকার","Carefully selected","Committed to quality checks"],
    ["পরিকল্পিত ডেলিভারি","ঠিকানায় পৌঁছে দেওয়ার লক্ষ্য","Planned delivery","To your doorstep"],
    ["পরিবারের জন্য","আনন্দ ভাগ করার উপলক্ষ","For your family","Share the joy"]
  ];
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#36081f">
<meta name="description" content="${tr("Super Mango-এর আমের জাত ও পরিবারভিত্তিক প্যাকের পরিচিতি। মৌসুমে অর্ডার চালু হবে।","Discover Super Mango varieties and family packs. Ordering opens in season.")}">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">
<title>Super Mango — Premium Mango Delights</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700&display=swap');
:root{--mango:${mango};--plum:#36081f;--dark:#230616;--cream:#fff2cd;--gold:#ffca52;--ink:#32101d;--line:#6d361e30}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--mango);color:var(--ink);font:16px/1.6 'Hind Siliguri','Noto Sans Bengali',Arial,sans-serif}html[lang=en] body{font-family:'DM Sans',Arial,sans-serif}a{color:inherit;text-decoration:none}a:focus-visible{outline:3px solid currentColor;outline-offset:4px}h1,h2,h3,p{margin:0}.wrap{max-width:1240px;margin:auto;padding:0 32px}.announcement{background:var(--dark);color:#fbe3ad;text-align:center;font-size:12px;letter-spacing:.08em;padding:8px 16px}.header{background:var(--plum);color:var(--cream);position:relative;z-index:2}.nav{display:flex;align-items:center;gap:25px;min-height:78px}.brand{display:flex;align-items:center;gap:10px;flex-shrink:0}.brand img{width:48px;height:48px;object-fit:contain}.brand strong{font:700 20px/1.05 Georgia,serif;letter-spacing:.055em;color:#ffe5a0;display:block}.brand small{font:8px Arial,sans-serif;letter-spacing:.18em;color:#f3b950;display:block;margin-top:6px}.navlinks{display:flex;align-items:center;gap:23px;margin-left:auto;font-size:15px;white-space:nowrap}.navlinks a{padding:24px 0;position:relative}.navlinks a:first-child:after{content:'';position:absolute;bottom:16px;height:2px;background:#ffc541;left:0;right:0}.lang{display:inline-flex;align-items:center;justify-content:center;border:1px solid #ffffff32;border-radius:10px;min-width:44px;min-height:44px;padding:8px 10px;font:600 12px Arial}
.hero{background:#33091e none center/100% 100% no-repeat;color:var(--cream);position:relative;isolation:isolate;overflow:hidden}.hero:before{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#33091e70 0%,#33091e25 32%,transparent 48%)}.hero-inner{min-height:clamp(365px,31vw,440px);display:flex;align-items:center}.hero-copy{padding:25px 0;max-width:min(550px,49%)}.eyebrow{font-size:12px;font-weight:700;letter-spacing:.1em;display:flex;align-items:center;gap:10px}.eyebrow:before{content:'';width:28px;height:1px;background:currentColor}.hero .eyebrow{color:#ffc752}.hero h1{font-size:clamp(36px,3.65vw,53px);font-weight:700;letter-spacing:-.045em;line-height:1.12;margin:13px 0 12px}.hero h1 em{color:#ffbf36;display:block;font-style:normal}.hero p{font-size:17px;max-width:490px;color:#f8e4c4;margin:0 0 18px}.actions{display:flex;flex-wrap:wrap;gap:12px;align-items:center}.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;padding:13px 21px;border-radius:9px;border:1px solid transparent;min-height:48px;font-weight:600;line-height:1.25}.btn.gold{background:#ffc54a;color:var(--dark)}.btn.outline{border-color:currentColor;color:inherit}.hero-note{margin-top:13px;color:#e5b980;font-size:13px;background:#33091e;display:inline-block;padding-right:4px}.hero-mobile{display:none}.trust{background:#ffc03c;border-bottom:1px solid var(--line)}.trustgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}.trustitem{display:flex;align-items:center;gap:13px;padding:21px 14px;border-right:1px solid var(--line)}.trustitem:first-child{padding-left:0}.trustitem:last-child{border:0}.trustitem svg{width:29px;height:29px;flex-shrink:0;stroke-width:1.4}.trustitem b{display:block;line-height:1.4}.trustitem small{display:block;font-size:13px;opacity:.8}.catalog{padding-block:62px;border-bottom:1px solid var(--line);scroll-margin-top:12px}.heading{margin-bottom:26px}.heading h2{font-size:clamp(32px,4vw,48px);line-height:1.18;letter-spacing:-.035em;margin:8px 0 5px}.heading p{max-width:640px}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}.fruit,.pack{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:#ffc84c}.fruit img{display:block;width:100%;height:auto;aspect-ratio:480/206;object-fit:cover}.fruit h3{padding:.75rem 1rem .9rem;font-size:1.12rem}.packvisual{height:200px;background:#36081f none right center/auto 110% no-repeat;position:relative}.size{position:absolute;top:15px;left:15px;background:#ffca52;border-radius:6px;padding:5px 11px;font-weight:700}.packbody{padding:20px}.pack h3{font-size:24px;line-height:1.2}.pack p{margin-top:.4rem}.story{background:var(--plum);color:var(--cream);border-radius:16px;padding:32px}.story h2{font-size:32px;margin-bottom:10px}.footer{background:var(--dark);color:#f8e6bf;padding:36px 0 20px}.footgrid{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:30px}.footer h3{color:#ffc54a;margin-bottom:10px;font-size:16px}.footer a:not(.brand){display:block;margin:6px 0}.footbottom{border-top:1px solid #ffffff20;margin-top:24px;padding-top:14px;font-size:13px}
@media(max-width:1000px){.wrap{padding:0 24px}.navlinks{gap:13px;font-size:14px}.nav{gap:12px}.brand strong{font-size:18px}.hero h1{font-size:clamp(32px,4.2vw,47px)}.trustitem{gap:8px}.trustitem small{font-size:12px}}
@media(max-width:760px){.wrap{padding:0 18px}.announcement{font-size:11px;letter-spacing:0}.nav{min-height:64px;flex-wrap:wrap;justify-content:space-between;gap:0;padding-top:8px}.brand img{width:38px;height:38px}.brand strong{font-size:16px}.brand small{font-size:6px}.navlinks{order:3;margin:0;width:100%;overflow-x:auto;gap:18px}.navlinks a{padding:8px 0;min-height:40px}.navlinks a:first-child:after{bottom:5px}.lang{min-height:40px;min-width:40px}.hero{background:#33091e}.hero:before{display:none}.hero-inner{min-height:0;display:block}.hero-copy{max-width:none;padding:23px 0 0}.hero h1{font-size:clamp(31px,8.2vw,42px);margin:10px 0 9px}.hero p{font-size:15px;margin-bottom:13px}.hero-note{margin-top:9px}.hero .actions{gap:8px;flex-wrap:wrap}.hero .btn{font-size:14px;padding:10px 12px;min-height:44px}.hero-mobile{display:block;height:clamp(200px,56vw,280px);margin:0 -18px;background:none right center/auto 100% no-repeat;mask-image:linear-gradient(180deg,transparent,#000 22%);-webkit-mask-image:linear-gradient(180deg,transparent,#000 22%)}.trustgrid{grid-template-columns:1fr 1fr}.trustitem{padding:13px 8px}.trustitem:first-child{padding-left:8px}.trustitem:nth-child(2){border-right:0}.trustitem:nth-child(-n+2){border-bottom:1px solid var(--line)}.trustitem b{font-size:14px}.trustitem small{font-size:11px}.trustitem svg{width:24px;height:24px}.catalog{padding-block:34px}.heading h2{font-size:33px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.pack-grid{grid-template-columns:1fr}.pack{display:grid;grid-template-columns:38% 62%}.packvisual{height:auto;min-height:145px}.packbody{padding:13px}.story{padding:24px}.footgrid{grid-template-columns:1fr 1fr;gap:20px}.footgrid>div:first-child{grid-column:1/-1}.footer{padding-top:25px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
/* V1.4: compact desktop layout, original-photo card framing and footer */
.wrap{max-width:1600px;padding-inline:clamp(22px,3.4vw,56px)}
.nav{min-height:66px}
.navlinks a{padding:19px 0}
.navlinks a:first-child:after{bottom:12px}
.hero{background-color:#33091e;background-position:right center;background-size:auto 100%}
.hero:before{background:linear-gradient(90deg,#33091e 0%,#33091e 22%,#33091ef5 31%,#33091e80 44%,transparent 60%)}
.hero-inner{min-height:clamp(320px,26vw,380px)}
.hero-copy{max-width:min(630px,50%);padding-block:19px}
.hero h1{font-size:clamp(33px,3.1vw,48px);line-height:1.12}
.hero-note{background:transparent}
.trustitem{padding-block:15px}
.catalog{padding-block:30px}
.heading{margin-bottom:16px}
.heading h2{font-size:clamp(28px,3vw,42px)}
.grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.fruit,.pack{border-radius:13px;background:#ffca50}
.fruitvisual{aspect-ratio:4/3;background:radial-gradient(ellipse at center,#fff7dd,#edd6a6);overflow:hidden;border:8px solid #36081f;display:grid;place-items:center}
.fruit img{display:block;width:100%;height:100%;max-height:100%;aspect-ratio:auto;object-fit:contain;min-height:0}
.fruit.gourmoti img{object-fit:cover;object-position:50% 43%}
.fruit h3{padding:9px 14px}
.packvisual{height:clamp(130px,13vw,190px);background:radial-gradient(ellipse at 65% 20%,#842d46,#36081f 72%);display:grid;place-items:center}
.packvisual svg{width:100%;height:100%}
.size{top:10px;left:10px;padding:4px 9px}
.packbody{padding:12px 15px 16px}
.pack h3{font-size:21px}
.small-note{font-size:13px;margin-top:10px}
.small-note a,.info a{text-decoration:underline;text-underline-offset:3px}
.story{padding:24px}
.info-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.info{scroll-margin-top:16px;background:#ffc84c;border:1px solid var(--line);border-radius:12px;padding:17px;overflow-wrap:anywhere}
.info h2{font-size:20px;margin:0 0 7px}
.info h3{font-size:16px;margin:0 0 5px}
.info p{font-size:14px}
.footer{padding:27px 0 14px}
.footgrid{grid-template-columns:minmax(260px,1.4fr) repeat(3,minmax(0,1fr));gap:22px}
.footbrand{width:fit-content;max-width:100%;text-align:center}
.footbrand .brand{justify-content:center;text-align:left;white-space:nowrap}
.brand-tagline{margin:8px 0 0;font-size:15px;text-align:center}
.brand-motto{font-size:13px;max-width:290px;margin:4px auto 0}
.footbottom{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;margin-top:18px;padding-top:10px}
.footbottom .developer-credit{text-align:center}
.footbottom a:not(.brand){display:inline;text-decoration:underline;margin:0}
@media(max-width:1100px){.wrap{padding-inline:24px}.hero-copy{max-width:55%}.hero:before{background:linear-gradient(90deg,#33091e 0%,#33091ee0 38%,transparent 72%)}.footgrid{grid-template-columns:1.2fr 1fr 1fr;gap:16px}.footgrid>div:last-child{grid-column:2}.footbottom{grid-template-columns:1fr;text-align:center}.footbottom>span:last-child{display:none}}
@media(max-width:760px){.wrap{padding-inline:18px}.nav{min-height:64px}.navlinks a{padding:8px 0}.navlinks a:first-child:after{bottom:5px}.hero{background:#33091e}.hero-inner{min-height:0}.hero-copy{max-width:none;padding:22px 0 0}.hero h1{font-size:clamp(31px,8.2vw,40px)}.trustitem{padding:12px 8px}.catalog{padding-block:24px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.pack-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.pack{display:block}.packvisual{height:128px;min-height:0}.packbody{padding:10px}.pack h3{font-size:18px}.pack p{font-size:13px}.fruitvisual{border-width:5px}.info-grid{grid-template-columns:1fr 1fr;gap:10px}.info{padding:12px}.info h2{font-size:18px}.footgrid{grid-template-columns:1fr 1fr;gap:16px}.footgrid>div:first-child{grid-column:1/-1;justify-self:center}.footgrid>div:last-child{grid-column:auto}.footbottom{font-size:12px}}
@media(max-width:370px){.info-grid{grid-template-columns:1fr}.pack h3{font-size:16px}.footbrand .brand strong{font-size:16px}}
/* V1.5: original owner image, seamless responsive composition, photographic basket concepts */
.hero{background:radial-gradient(ellipse at 75% 55%,#61203b 0%,#36081f 46%,#33091e 78%);position:relative;isolation:isolate;overflow:hidden}
.hero:before{display:none}
.hero-inner{min-height:clamp(330px,26vw,390px)}
.hero-copy{position:relative;z-index:2;max-width:min(650px,53%);padding-block:22px}
.hero-art{position:absolute;right:0;top:0;bottom:0;width:clamp(470px,45vw,700px);z-index:-1;overflow:hidden;mask-image:linear-gradient(90deg,transparent 0%,#000 24%);-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 24%)}
.hero-art img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 66%;filter:none}
.hero-note{background:transparent}
.packvisual{position:relative;display:block;aspect-ratio:1.5;height:auto;min-height:0;background:#39051c;overflow:hidden}
.packvisual img{display:block;width:100%;height:100%;object-fit:contain;position:absolute;inset:0}
.packvisual .size{z-index:1}
.fruitvisual{position:relative;display:block;aspect-ratio:4/3;background:#f9efd8;border:0;overflow:hidden}
.fruitvisual img,.fruit.gourmoti img{position:absolute;inset:0;display:block;width:100%;height:100%;max-height:100%;object-fit:contain;object-position:center;border:0;padding:0;filter:none}
@media(min-width:761px) and (max-width:1100px){.hero-copy{max-width:55%}.hero-art{width:50%;mask-image:linear-gradient(90deg,transparent,#000 24%);-webkit-mask-image:linear-gradient(90deg,transparent,#000 24%)}}
@media(max-width:760px){.hero{background:#33091e}.hero-inner{min-height:0;display:block}.hero-copy{max-width:none;padding:22px 0 0}.hero-art{position:relative;width:calc(100% + 36px);margin:0 -18px;right:auto;top:auto;bottom:auto;height:clamp(210px,62vw,300px);z-index:0;mask-image:linear-gradient(180deg,transparent,#000 17%);-webkit-mask-image:linear-gradient(180deg,transparent,#000 17%)}.hero-art img{object-position:50% 65%}.packvisual{height:auto;aspect-ratio:1.4;min-height:0}.packvisual .size{top:6px;left:6px;font-size:12px;padding:3px 7px}.fruitvisual{border:0}}
/* V1.6 — owner-supplied mango visual, updated pack photography and compact cards */
.hero{background:radial-gradient(ellipse at 68% 62%,#592039 0%,#360b22 42%,#33091e 78%)}
@media(min-width:1101px){
.hero-art{width:clamp(580px,49vw,800px);right:clamp(55px,7vw,150px);mask-image:linear-gradient(90deg,transparent 0%,#000 17%,#000 94%,transparent 100%);-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 17%,#000 94%,transparent 100%)}
.hero-art img{object-position:50% 65%}
.hero-copy{max-width:min(650px,48%)}
}
@media(min-width:761px) and (max-width:1100px){.hero-art{width:52%;right:3%;mask-image:linear-gradient(90deg,transparent,#000 22%,#000 94%,transparent);-webkit-mask-image:linear-gradient(90deg,transparent,#000 22%,#000 94%,transparent)}}
.packvisual{aspect-ratio:4/3;background:#39051c}
.packvisual img{object-fit:cover}
.fruitvisual{aspect-ratio:1.6;background:#36081f;border:0}
.fruitvisual img,.fruit.gourmoti img{object-fit:cover;object-position:50% 66%;border:0}
.fruitbody{padding:10px 14px 13px}
.fruitbody h3{padding:0;font-size:20px;line-height:1.3}
.cultivar-link{font-size:12px;text-decoration:underline;text-underline-offset:3px;display:inline-block;margin-top:4px;line-height:1.4}
@media(max-width:760px){.hero{background:#33091e}.packvisual{aspect-ratio:4/3}.fruitbody{padding:9px 10px 12px}.fruitbody h3{font-size:17px}.cultivar-link{font-size:11px}}
/* V1.7 — approved mobile header and fixed bottom navigation */
.mobile-cart,.mobile-menu,.mobile-bottom,.mobile-state{display:none}
.mobile-state:target{display:block;padding:24px;margin:20px 0;background:var(--plum);color:var(--cream);border-radius:12px;scroll-margin-top:80px}
.mobile-state p{margin:8px 0 14px}
@media(max-width:760px){
body{padding-bottom:0}
.announcement{font-size:10px;padding:6px 8px}
.header{position:sticky;top:0;z-index:20}
.header .nav{min-height:64px;flex-wrap:nowrap;justify-content:flex-start;gap:6px;padding:8px 14px}
.header .brand{gap:7px;flex:1;min-width:0}
.header .brand img{width:34px;height:34px;flex-shrink:0}
.header .brand strong{font-size:clamp(12px,3.6vw,17px);white-space:nowrap}
.header .brand small{font-size:clamp(5px,1.45vw,7px);letter-spacing:.12em;white-space:nowrap;margin-top:4px}
.header .navlinks{display:none}
.header .lang,.mobile-cart,.mobile-menu summary{display:inline-flex;align-items:center;justify-content:center;min-width:40px;min-height:42px;border:1px solid #ffffff32;border-radius:10px;padding:6px;color:var(--cream);flex-shrink:0}
.mobile-cart{gap:3px;font-size:10px}
.mobile-cart svg,.mobile-menu svg{width:20px;height:20px}
.mobile-menu{display:block;flex-shrink:0}
.mobile-menu summary{cursor:pointer;list-style:none}
.mobile-menu summary::-webkit-details-marker{display:none}
.mobile-menu summary:focus-visible{outline:2px solid var(--gold)}
.mobile-menu[open] summary{color:var(--gold)}
.mobile-menu nav{position:absolute;top:100%;left:0;right:0;background:var(--plum);padding:8px 18px 14px;border-top:1px solid #ffffff20;box-shadow:0 10px 20px #23061655}
.mobile-menu nav a{display:block;padding:11px 4px;border-bottom:1px solid #ffffff20;font-size:15px}
.mobile-bottom{position:-webkit-sticky;position:sticky;bottom:0;left:0;right:0;width:100%;min-height:62px;z-index:1000;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:var(--plum);color:var(--cream);border-top:1px solid #ffffff22;padding:6px 4px calc(6px + env(safe-area-inset-bottom,0px));box-shadow:0 -3px 12px #23061628}
.mobile-bottom a{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:3px;min-height:48px;text-align:center;font-size:11px;line-height:1.2}
.mobile-bottom svg{width:21px;height:21px}
.mobile-bottom .bottom-home{color:var(--gold)}
body:has(#packs:target) .bottom-home,body:has(#cart:target) .bottom-home,body:has(#account:target) .bottom-home{color:var(--cream)}
body:has(#packs:target) .bottom-packs,body:has(#cart:target) .bottom-cart,body:has(#account:target) .bottom-account{color:var(--gold)}
#packs,#varieties,#story,#season,#contact{scroll-margin-top:78px}
.hero-copy{padding-top:22px}
.hero .actions{flex-direction:column;align-items:flex-start;gap:10px}
.hero .actions .btn{min-height:44px;padding:10px 14px}
.hero-note{margin-top:12px}
.hero-art{height:clamp(210px,68vw,320px);mask-image:linear-gradient(180deg,transparent,#000 18%);-webkit-mask-image:linear-gradient(180deg,transparent,#000 18%)}
}
@media(max-width:350px){.header .nav{padding-inline:9px;gap:4px}.header .brand{gap:4px}.header .brand img{width:28px;height:28px}.header .lang,.mobile-cart,.mobile-menu summary{min-width:35px;padding:4px}.mobile-bottom a{font-size:10px}}
/* V1.7.1: keep the mobile dock in document flow at the footer, sticky to viewport while scrolling. */
@media(max-width:760px){
.mobile-bottom{visibility:visible;opacity:1;flex-shrink:0;isolation:isolate}
.mobile-bottom a{min-width:0;white-space:normal}
html{scroll-padding-bottom:calc(62px + env(safe-area-inset-bottom,0px))}
}
/* V1.8 — real routes into protected test commerce */
.card-action{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:7px 12px;margin:8px 0 3px;border-radius:7px;background:var(--plum);color:var(--cream);font-size:14px;font-weight:600}
.fruitbody .card-action{display:flex;width:100%}
.availability-note{display:block;font-size:13px;margin-top:6px}
@media(max-width:760px){.mobile-bottom{position:sticky!important;bottom:0;display:grid!important;z-index:1000;min-height:62px}.card-action{font-size:12px;width:100%;padding:7px 5px}.mobile-bottom a{min-height:48px}}
</style></head>
<body id="top">
<div class="announcement">${tr("২০২৭ মৌসুমের প্রস্তুতি চলছে • বাগান থেকে পরিবারের টেবিলে","Preparing for the 2027 season • From orchard to family table")}</div>
<header class="header"><div class="wrap nav">
<a class="brand" href="#top"><img src="/assets/sm-brand-emblem-v12.webp" alt="" width="48" height="48"><span><strong>SUPER MANGO</strong><small>PREMIUM MANGO DELIGHTS</small></span></a>
<nav class="navlinks" aria-label="${tr("স্টোরফ্রন্ট","Storefront")}"><a href="#top">${tr("হোম","Home")}</a><a href="#packs">${tr("আমের প্যাক","Packs")}</a><a href="#varieties">${tr("আমের জাত","Varieties")}</a><a href="#story">${tr("আমাদের গল্প","Our story")}</a><a href="#season">${tr("মৌসুমের খবর","Season news")}</a></nav>
<a class="lang" href="${en?"/":"/en.html"}" hreflang="${en?"bn":"en"}" lang="${en?"bn":"en"}" aria-label="${en?"বাংলা":"English"}">${en?"বাংলা":"EN"}</a>
<a class="mobile-cart" href="${shopLink("cart")}" aria-label="${tr("পরীক্ষামূলক কার্ট","Test cart")}">${mobileIcon("cart")}</a>
<details class="mobile-menu"><summary aria-label="${tr("মেনু","Menu")}">${mobileIcon("menu")}</summary><nav aria-label="${tr("মোবাইল মেনু","Mobile menu")}">
<a href="#top">${tr("হোম","Home")}</a><a href="#packs">${tr("আমের প্যাক","Packs")}</a><a href="#varieties">${tr("আমের জাত","Varieties")}</a><a href="#story">${tr("আমাদের গল্প","Our story")}</a><a href="#season">${tr("মৌসুমের খবর","Season news")}</a><a href="#contact">${tr("যোগাযোগ","Contact")}</a>
</nav></details>
</div></header>
<main>
<section class="hero" aria-labelledby="hero-heading"><div class="wrap hero-inner"><div class="hero-copy">
<div class="eyebrow">${tr("২০২৭ · আমের মৌসুম","2027 · MANGO SEASON")}</div>
<h1 id="hero-heading">${tr("আম কিনুন নিশ্চিন্তে,","Mangoes you can trust.")}<em>${tr("আনন্দ ভাগ করুন পরিবারের সাথে।","Joy to share with family.")}</em></h1>
<p>${tr("বাগান থেকে যত্নে বাছাই করা আমের স্বাদ—আপনার পরিবারের মিষ্টি মুহূর্তের জন্য।","The taste of carefully selected orchard mangoes, for the sweetest moments with your family.")}</p>
<div class="actions"><a class="btn gold" href="#packs">${tr("আমের প্যাক দেখুন","Explore mango packs")} <span aria-hidden="true">→</span></a><a class="btn outline" href="${shopLink("priority")}">${tr("আগাম খবর পান","Get season updates")} <span aria-hidden="true">→</span></a></div>
<div class="hero-note">Trust · Happiness · Love</div></div><div class="hero-art" aria-hidden="true"><img src="/assets/sm-hero-original-v15.webp" alt="" width="941" height="1672" fetchpriority="high" decoding="async"></div></div></section>
<div class="trust"><div class="wrap trustgrid">${benefits.map(([bn,bs,english,es],i)=>`<div class="trustitem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[i]}</svg><div><b>${tr(bn,english)}</b><small>${tr(bs,es)}</small></div></div>`).join("")}</div></div>
<div class="wrap">
<section class="catalog" id="packs" aria-labelledby="pack-heading"><div class="heading"><div class="eyebrow">${tr("সুপার ম্যাঙ্গো সংগ্রহ","SUPER MANGO COLLECTION")}</div><h2 id="pack-heading">${tr("প্রতিটি পরিবারের জন্য একটি প্যাক","A pack for every family")}</h2><p>${tr("আপনার প্রয়োজন ও আনন্দের মুহূর্ত অনুযায়ী বেছে নিন।","Choose for your needs and moments of joy.")}</p></div><div class="grid pack-grid">${packs.map(([bn,english,name,purpose,purposeEn])=>`<article class="pack"><div class="packvisual"><img src="/assets/sm-pack-${english}-v16.webp" alt="${tr(bn+" কেজির আমভর্তি ঝুড়ির ধারণাচিত্র",english+" kg mango basket concept")}" loading="lazy" decoding="async"><span class="size">${tr(bn+" কেজি",english+" kg")}</span></div><div class="packbody"><h3>${name}</h3><p>${tr(purpose,purposeEn)}</p><a class="card-action" href="${shopLink("cart","&amp;kg="+english)}">${tr("প্যাক বেছে নিন","Select pack")} →</a></div></article>`).join("")}</div><p class="small-note">${tr("ঝুড়ির ছবিগুলো AI-নির্মিত উপস্থাপনা; প্রকৃত ওজন ও প্যাকেজিং মৌসুমে নিশ্চিত করা হবে।","AI-generated basket concepts; actual weights and packaging will be confirmed in season.")}</p></section>
<section class="catalog" id="varieties" aria-labelledby="variety-heading"><div class="heading"><div class="eyebrow">${tr("স্বাদের বৈচিত্র্য","MANGO VARIETIES")}</div><h2 id="variety-heading">${tr("আমের জাত","Explore mango varieties")}</h2><p>${tr("ছবিগুলো নমুনা। মৌসুমে মজুত নিশ্চিত হলে কোন জাত পাওয়া যাবে জানানো হবে।","Illustrative photos. Availability will be confirmed during the season.")}</p></div><div class="grid variety-grid">${varieties.map(([asset,bn,english,ext])=>`<article class="fruit ${asset}"><div class="fruitvisual"><img src="/assets/sm-hero-original-v15.webp" alt="${tr("সুপার ম্যাঙ্গোর নমুনা আমের ছবি","Super Mango illustrative mango image")}" width="941" height="1672" loading="lazy" decoding="async"></div><div class="fruitbody"><h3>${tr(bn,english)}</h3>${["gourmoti","banana-mango"].includes(asset)?`<span class="availability-note">${tr("মৌসুম শুরু হলে মূল্য জানানো হবে","Will update once season starts")}</span>`:`<a class="card-action" href="${shopLink("cart","&amp;variety="+(asset==="harivanga"?"haribhanga":asset))}">${tr("প্যাক নির্বাচন","Select pack")} →</a>`}<a class="cultivar-link" href="/assets/sm-variety-${asset}-v14.${ext}" target="_blank" rel="noopener">${tr("এই জাতের আসল গবেষণা-ছবি","View cultivar research photo")} <span aria-hidden="true">↗</span></a></div></article>`).join("")}</div><p class="small-note">${tr("কার্ডে ব্র্যান্ডের নমুনা ছবি দেখানো হয়েছে; প্রতিটি জাতের আলাদা গবেষণা-ছবি লিংকে পাওয়া যাবে। এগুলো বর্তমান মজুতের ছবি নয়।","Cards use a common brand illustration; individual cultivar research photos are linked. These are not current inventory photos.")} <a href="#image-credits">${tr("ছবির উৎস","Image credits")}</a></p></section>
<section class="catalog" id="story"><div class="story"><h2>${tr("আমাদের গল্প","Our story")}</h2><p>${tr("বিশ্বাস, আনন্দ ও ভালোবাসা—পরিবারের সাথে আমের মৌসুমের আনন্দ ভাগ করে নেওয়াই আমাদের লক্ষ্য।","Trust, happiness and love — our goal is to share the joy of mango season with families.")}</p></div></section>
<section class="catalog" id="season"><div class="heading"><div class="eyebrow">${tr("২০২৭ মৌসুম","2027 SEASON")}</div><h2>${tr("নতুন মৌসুমের অপেক্ষায়","A new season is coming")}</h2><p>${tr("মৌসুমে অর্ডার চালু হবে। মজুত, মূল্য ও অর্ডারের খবর এই ওয়েবসাইটে প্রকাশ করা হবে।","Ordering opens in season. Availability, prices and ordering updates will be published on this website.")}</p></div></section>
<section class="catalog info-grid" aria-label="${tr("গ্রাহক তথ্য","Customer information")}">
<article id="articles" class="info"><h2>${tr("ব্লগ ও আর্টিকেল","Blog & articles")}</h2><h3>${tr("আম ঘরে রাখার সহজ উপায়","Keeping mangoes at home")}</h3><p>${tr("অপাকা আম ঘরের তাপমাত্রায় রাখুন। পাকা আম আলাদা করে রাখুন, খাওয়ার আগে পরিষ্কার পানিতে ধুয়ে নিন।","Keep unripe mangoes at room temperature. Separate ripe fruit and wash it with clean water before eating.")}</p></article>
<article id="contact" class="info"><h2>${tr("যোগাযোগ","Contact")}</h2><p>${tr("অর্ডার চালুর আগে Super Mango-এর গ্রাহক সহায়তার নম্বর ও যোগাযোগের ঠিকানা এখানে প্রকাশ করা হবে।","Super Mango customer care contact details will be published before ordering opens.")}</p></article>
<article id="tracking" class="info"><h2>${tr("কুরিয়ার ট্র্যাকিং","Courier tracking")}</h2><p>${tr("অর্ডার ও কুরিয়ার সেবা চালু হলে আপনার পার্সেলের ট্র্যাকিং তথ্য পাওয়া যাবে।","Parcel tracking will be available when ordering and courier services open.")}</p></article>
<article id="complaints" class="info"><h2>${tr("অভিযোগ ও সহায়তা","Complaints & support")}</h2><p>${tr("অর্ডার চালুর পর অর্ডার নম্বরসহ পণ্যের সমস্যা জানানোর ব্যবস্থা থাকবে। এখন অভিযোগ গ্রহণের ফর্ম চালু নেই।","After launch you will be able to report product issues with an order number. Complaint submission is not yet active.")}</p></article>
<article id="privacy" class="info"><h2>${tr("গোপনীয়তা","Privacy")}</h2><p>${tr("এই প্রাক-মৌসুম পেজে অর্ডার বা গ্রাহকের তথ্য জমা দেওয়ার ফর্ম নেই। চূড়ান্ত গোপনীয়তা নীতিমালা অর্ডার চালুর আগে প্রকাশ করা হবে।","This pre-season page has no ordering or customer data submission form. The final privacy policy will be published before ordering opens.")}</p></article>
<article id="image-credits" class="info"><h2>${tr("ছবির উৎস","Image credits")}</h2><p><a href="https://mangomatch.org/explore/fruit-photos">MangoClassify-12, v1 — Ashraful Islam / research team (via MangoMatch)</a> · <a href="https://doi.org/10.34740/kaggle/dsv/12460544">dataset</a>. Gourmati: <a href="https://doi.org/10.17632/hp2cdckpdr.2">Ferdaus et al., MangoImageBD, V2 (2024)</a>, MangoOriginal/Gourmoti/Gourmoti_4036648.jpg. <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. ${tr("কার্ডের জন্য প্রদর্শন বিন্যাস পরিবর্তিত।","Display framing adapted for the cards.")}</p></article>
</section>
</div></main>
<footer class="footer"><div class="wrap"><div class="footgrid">
<div class="footbrand"><a class="brand" href="#top"><img src="/assets/sm-brand-emblem-v12.webp" alt="" width="48" height="48"><span><strong>SUPER MANGO</strong><small>PREMIUM MANGO DELIGHTS</small></span></a><p class="brand-tagline">Trust · Happiness · Love</p><p class="brand-motto">${tr("আম কিনুন নিশ্চিন্তে, আনন্দ ভাগ করুন পরিবারের সাথে।","Mangoes you can trust. Joy to share with family.")}</p></div>
<div><h3>${tr("আমাদের সংগ্রহ","Our collection")}</h3><a href="#packs">${tr("আমের প্যাক","Mango packs")}</a><a href="#varieties">${tr("আমের জাত","Varieties")}</a><a href="#season">${tr("মৌসুমের খবর","Season news")}</a></div>
<div><h3>${tr("গ্রাহক সহায়তা","Customer care")}</h3><a href="${shopLink("contact")}">${tr("যোগাযোগ","Contact")}</a><a href="${shopLink("tracking")}">${tr("কুরিয়ার ট্র্যাকিং","Courier tracking")}</a><a href="${shopLink("complaints")}">${tr("অভিযোগ ও সহায়তা","Complaints & support")}</a><a href="#privacy">${tr("গোপনীয়তা","Privacy")}</a></div>
<div><h3>${tr("Super Mango সম্পর্কে","About Super Mango")}</h3><a href="#story">${tr("আমাদের গল্প","Our story")}</a><a href="#articles">${tr("ব্লগ ও আর্টিকেল","Blog & articles")}</a><a href="#image-credits">${tr("ছবির উৎস","Image credits")}</a></div>
</div><div class="footbottom"><span>© 2027 Super Mango · Premium Mango Delights</span><span class="developer-credit">Developed by : <a href="https://agentsiraji.com">AgentSiraji.com</a> &nbsp; Contact: <a href="mailto:business@agentsiraji.com">business@agentsiraji.com</a></span><span aria-hidden="true"></span></div></div></footer>
<nav class="mobile-bottom" aria-label="${tr("প্রধান মোবাইল নেভিগেশন","Main mobile navigation")}">
<a class="bottom-home" href="#top">${mobileIcon("home")}<span>${tr("হোম","Home")}</span></a>
<a class="bottom-packs" href="#packs">${mobileIcon("packs")}<span>${tr("আমের প্যাক","Packs")}</span></a>
<a class="bottom-cart" href="${shopLink("cart")}">${mobileIcon("cart")}<span>${tr("কার্ট","Cart")}</span></a>
<a class="bottom-account" href="${shopLink("account")}">${mobileIcon("account")}<span>${tr("আমার অ্যাকাউন্ট","My account")}</span></a>
</nav>
</body></html>`;
}
