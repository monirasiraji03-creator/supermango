const varieties = [
  ["himsagar", "হিমসাগর"],
  ["gopalbhog", "গোপালভোগ"],
  ["langra", "ল্যাংড়া"],
  ["amrapali", "আম্রপালি"],
  ["haribhanga", "হাড়িভাঙ্গা"],
  ["fazli", "ফজলি"],
];

const packs = [
  ["৩", "Discovery", "প্রথমবার চেখে দেখার জন্য"],
  ["৫", "Family", "পরিবারে ভাগ করে খাওয়ার জন্য"],
  ["১০", "Family XL", "বড় পরিবার ও অতিথি আপ্যায়নের জন্য"],
];

const mango = "#ffb52e";

export function renderPrelaunch() {
  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="${mango}">
  <meta name="description" content="Super Mango-এর আমের জাত ও পরিবারভিত্তিক প্যাকের পরিচিতি। মৌসুমে অর্ডার চালু হবে।">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">
  <title>Super Mango — পরিবারের আনন্দের আম</title>
  <style>
    :root { --mango: ${mango}; --plum: #35051f; --cream: #fff4de; }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { margin: 0; background: var(--mango); color: var(--plum); font: 1rem/1.65 system-ui, sans-serif; }
    a { color: inherit; }
    a:focus-visible { outline: 3px solid var(--plum); outline-offset: 5px; }
    .wrap { width: min(100% - 2.5rem, 72rem); margin-inline: auto; }
    header { border-bottom: 1px solid #35051f52; }
    .top { min-height: 4.5rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    .wordmark { font: 700 clamp(1.15rem, 3vw, 1.65rem)/1 Georgia, serif; text-decoration: none; }
    nav { display: flex; gap: clamp(.6rem, 3vw, 1.6rem); }
    nav a { display: grid; place-items: center; min-height: 44px; font-weight: 650; text-decoration: none; }
    nav a:hover { text-decoration: underline; }
    .hero { display: grid; grid-template-columns: 1fr 1.13fr; gap: clamp(1.5rem, 5vw, 5rem); align-items: center; padding-block: clamp(2.5rem, 7vw, 6rem); }
    h1, h2, h3, p { margin: 0; }
    h1 { font-size: clamp(2.35rem, 5.6vw, 5rem); line-height: 1.11; letter-spacing: -.025em; }
    h2 { font-size: clamp(1.65rem, 4vw, 2.75rem); line-height: 1.25; }
    .hero p { margin-top: 1rem; max-width: 30ch; font-size: clamp(1.05rem, 2vw, 1.2rem); }
    .action { margin-top: 1.65rem; display: inline-flex; align-items: center; gap: .8rem; min-height: 48px; padding: .6rem 1.3rem; background: var(--plum); color: var(--cream); text-decoration: none; border-radius: 999px; font-weight: 700; }
    .hero img { width: 100%; height: auto; display: block; border-radius: 1.2rem; box-shadow: 0 16px 32px #35051f38; }
    .catalog { display: grid; gap: 1.25rem; padding-block: clamp(2rem, 5vw, 3.5rem); border-top: 1px solid #35051f52; }
    .heading p { margin-top: .45rem; }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(.75rem, 2vw, 1.2rem); }
    .fruit, .pack { background: var(--cream); border: 1px solid #35051f22; border-radius: 1rem; overflow: hidden; }
    .fruit img { display: block; width: 100%; height: auto; aspect-ratio: 480/206; object-fit: cover; }
    .fruit h3 { padding: .75rem 1rem .9rem; font-size: 1.12rem; }
    .pack { padding: clamp(.8rem, 2.5vw, 1.5rem); }
    .pack h3 { font-size: clamp(1.55rem, 4vw, 2.4rem); line-height: 1.2; }
    .pack p { margin-top: .4rem; overflow-wrap: anywhere; }
    .pack-name { font-weight: 700; }
    footer { background: var(--plum); color: var(--cream); padding-block: 1.45rem; }
    @media (max-width: 740px) {
      .hero { grid-template-columns: 1fr; }
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .pack-grid { grid-template-columns: 1fr; }
      .top { gap: .5rem; }
    }
    @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
  </style>
</head>
<body id="top">
  <header>
    <div class="wrap top">
      <a href="#top" class="wordmark">Super Mango</a>
      <nav aria-label="স্টোরফ্রন্ট"><a href="#varieties">আমের জাত</a><a href="#packs">আমের প্যাক</a></nav>
    </div>
  </header>
  <main class="wrap">
    <section class="hero">
      <div>
        <h1>আম কিনুন নিশ্চিন্তে, আনন্দ ভাগ করুন পরিবারের সাথে।</h1>
        <p>মৌসুমে অর্ডার চালু হবে। তার আগে পছন্দের আমের জাত ও প্যাক দেখে নিন।</p>
        <a class="action" href="#varieties">আমের জাত দেখুন <span aria-hidden="true">↓</span></a>
      </div>
      <img src="/assets/mango-gopalbhog-480.webp" alt="বেতের ঝুড়িতে পাকা আম ও কাটা আমের শাঁসের নমুনা ছবি" width="480" height="206" fetchpriority="high">
    </section>
    <section class="catalog" id="varieties" aria-labelledby="variety-heading">
      <div class="heading">
        <h2 id="variety-heading">আমের জাত</h2>
        <p>ছবিগুলো নমুনা। মৌসুমে মজুত নিশ্চিত হলে কোন জাত পাওয়া যাবে জানানো হবে।</p>
      </div>
      <div class="grid">
        ${varieties.map(([asset, name]) => `<article class="fruit">
          <img src="/assets/mango-${asset}-480.webp" alt="" width="480" height="206" loading="lazy" decoding="async">
          <h3>${name}</h3>
        </article>`).join("\n")}
      </div>
    </section>
    <section class="catalog" id="packs" aria-labelledby="pack-heading">
      <h2 id="pack-heading">পরিবারের জন্য আমের প্যাক</h2>
      <div class="grid pack-grid">
        ${packs.map(([kg, name, purpose]) => `<article class="pack">
          <h3>${kg} কেজি</h3>
          <p class="pack-name">${name}</p>
          <p>${purpose}</p>
        </article>`).join("\n")}
      </div>
    </section>
  </main>
  <footer><div class="wrap">Super Mango · Trust · Happiness · Love</div></footer>
</body>
</html>
`;
}
