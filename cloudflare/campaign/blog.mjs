import { posts } from "./blog-content.mjs";

const blogTitle = "আমের গাইড";
const organicSignupPath = "/?ref=SM-DEC-07&utm_source=chatgpt.com#priority";
const heroImage = "/assets/sm-hero-original-v15.webp";
const postPath = post => "/blog/" + post.slug;
export const blogPaths = ["/blog", ...posts.map(postPath)];

const styles = `
*{box-sizing:border-box}body{margin:0;background:#fff7e7;color:#36081f;font:17px/1.75 "Hind Siliguri",system-ui,sans-serif}a{color:inherit;text-underline-offset:3px}a:focus-visible{outline:2px solid #9c5000;outline-offset:4px}header,footer{background:#36081f;color:#ffe3a4}.wrap{width:calc(100% - 32px);max-width:760px;margin-inline:auto}.nav{min-height:64px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 12px;padding-block:8px}.nav>a{min-height:44px;display:inline-flex;align-items:center}.nav>a:last-child{margin-inline-start:auto}.brand{display:flex;align-items:center;gap:8px;text-decoration:none;font:bold 16px Georgia,serif}.brand img{width:34px;height:34px;flex:none;object-fit:contain}main{min-height:65vh;padding-block:34px 52px}h1,h2{line-height:1.25}h1{font-size:clamp(1.8rem,7.5vw,3.6rem);margin:.2em 0 .35em}h2{font-size:1.45rem;margin:1.45em 0 .45em}p{margin:.65em 0 1em}.intro{font-size:1.2rem}.category{font-size:.95rem;font-weight:600;color:#754300}.cards{list-style:none;display:grid;gap:14px;padding:0}.card,.cta{border:1px solid #e9cb9d;border-radius:12px;padding:18px;background:#fff0cf}.card h2,.cta h2{margin:.35em 0}.card p{margin-bottom:0}.table-scroll{max-width:100%;overflow-x:auto}.table-scroll:focus-visible{outline:2px solid #9c5000;outline-offset:2px}table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:.95rem;overflow-wrap:anywhere}#harvest-table-caption+thead th:first-child{width:34%}#buying-table-caption+thead th:first-child{width:27%}#buying-table-caption+thead th:last-child{width:41%}th,td{padding:8px;text-align:left;border-bottom:1px solid #dfbd89}caption{text-align:left;font-weight:700;padding-bottom:6px}thead{background:#ffe1a4}.article-contents{margin:22px 0;padding:14px 18px;border-left:3px solid #b76a13;background:#fff0cf}.article-contents ul{margin:4px 0;padding-inline-start:22px}.variety-name{display:block;color:#754300;font-size:.82em;font-weight:500}.sources{font-size:.94em}.cta{margin-top:32px}footer .wrap{padding-block:18px}@media(max-width:480px){
  main{padding-block:22px 36px}
  th,td{padding:6px 4px}
  .table-scroll table{font-size:.875rem}
  .nav .brand{gap:6px;font-size:15px}
  .nav .brand img{width:30px;height:30px}
  .priority-cta{width:100%}
}
.priority-cta{position:relative;isolation:isolate;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:12px;min-height:50px;max-width:100%;padding:11px 20px;border:1px solid #ad5400;border-radius:10px;background:#ffad25 linear-gradient(120deg,#ffdc67 0%,#ffb52a 48%,#ff9518 100%);color:#36081f;font-weight:700;line-height:1.3;text-align:center;text-decoration:none;box-shadow:0 4px 0 #ad5400,0 8px 18px #a8530038}
.priority-cta--intro{margin:8px 0 18px}
.priority-cta:hover,.priority-cta:focus-visible{background:#ffc84a linear-gradient(120deg,#ffe887,#ffae20);box-shadow:0 4px 0 #ad5400,0 8px 20px #a8530059}
.priority-cta:focus-visible{outline:3px solid #36081f;outline-offset:5px}
.priority-cta:active{box-shadow:0 2px 0 #ad5400}
@media(prefers-reduced-motion:no-preference){
  .priority-cta{transition:transform 160ms ease,box-shadow 160ms ease}
  .priority-cta:hover{transform:translateY(-2px)}
  .priority-cta:active{transform:translateY(2px)}
  .priority-cta--intro::before{content:"";pointer-events:none;position:absolute;inset:0;z-index:-1;background:linear-gradient(110deg,transparent 35%,#fff6bd 50%,transparent 65%);transform:translateX(-110%);animation:mango-cta-shine 1150ms 350ms ease-out 1}
  @keyframes mango-cta-shine{to{transform:translateX(110%)}}
}

`;

export function blogPage(path, origin, registrationOpen, headers, escape) {
  const isIndex = path === "/blog";
  const post = posts.find(item => postPath(item) === path);
  if (!isIndex && !post) return null;

  const title = post?.title ?? blogTitle;
  const description = post?.description ?? "বাংলাদেশের আমের মৌসুম, জাত ও কেনার গাইড পড়ুন। মিষ্টি কাঁচা আম ও পাকা আমের আগাম খবরের জন্য থাকুন Super Mango-এর সঙ্গে।";
  const canonical = origin ? origin + path : null;
  const schema = post && canonical ? {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: title,
    description,
    inLanguage: "bn-BD",
    mainEntityOfPage: canonical,
    author: { "@type": "Organization", name: "Super Mango", url: origin + "/" },
    publisher: { "@id": origin + "/#organization" },
  } : null;
  const social = canonical ? `
<link rel="canonical" href="${escape(canonical)}">
<meta property="og:type" content="${post ? "article" : "website"}">
<meta property="og:site_name" content="Super Mango">
<meta property="og:locale" content="bn_BD">
<meta property="og:url" content="${escape(canonical)}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:image" content="${escape(origin + heroImage)}">
${schema ? '<script type="application/ld+json">' + JSON.stringify(schema).replace(/</g, "\\u003c") + "</script>" : ""}` : "";
  const signupHref = escape((origin ?? "") + organicSignupPath);
  const signupButton = (intro = false) => registrationOpen
    ? `<a class="priority-cta${intro ? ' priority-cta--intro' : ''}" href="${signupHref}">${intro ? 'Priority Club-এ আগাম খবর পান' : 'Priority Club-এ যোগ দিন'}<span aria-hidden="true">→</span></a>`
    : "";
  const content = post ? `
<article><p class="category">${escape(post.category)} · Super Mango</p><h1>${escape(title)}</h1>${signupButton(true)}${post.content}</article>` : `
<h1>${blogTitle}</h1><p class="intro">কোন আম কখন আসে, কাঁচা নাকি পাকা কিনবেন এবং খাওয়ার জন্য কখন প্রস্তুত থাকবে, জেনে নিন।</p>${signupButton(true)}
<ul class="cards">${posts.map(item => `<li class="card"><p class="category">${escape(item.category)}</p><h2><a href="${postPath(item)}">${escape(item.title)}</a></h2><p>${escape(item.description)}</p></li>`).join("")}</ul>`;
  const signup = registrationOpen ? `
<aside class="cta"><h2>আপনার পছন্দের আমের আগাম খবর পান</h2><p>Priority Club-এ মিষ্টি কাঁচা, টক কাঁচা বা পাকা আমের পছন্দ জানান।</p>${signupButton()}</aside>` : "";
  return new Response(`<!doctype html>
<html lang="bn-BD"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#36081f">
<title>${escape(title)} | Super Mango</title><meta name="description" content="${escape(description)}">${social}
<style>@import url(https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap);${styles}</style></head>
<body><header><nav class="wrap nav" aria-label="প্রধান মেনু"><a class="brand" href="/"><img src="/assets/sm-brand-emblem-v12.webp" width="34" height="34" alt="">SUPER MANGO</a><a href="/blog"${isIndex ? ' aria-current="page"' : ""}>${blogTitle}</a></nav></header>
<main class="wrap">${content}${signup}</main><footer><div class="wrap"><a href="/#privacy">গোপনীয়তা ও সম্মতি</a></div></footer></body></html>`, { headers });
}
