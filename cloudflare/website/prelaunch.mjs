export function renderPrelaunch(shop) {
  const template = /<style>([\s\S]*?)<\/style>/.exec(shop);
  if (!template) throw new Error("Storefront stylesheet is missing.");

  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#35051f">
  <meta name="description" content="Super Mango-এর আমের জাত ও পরিবারভিত্তিক প্যাকের পরিচিতি। মৌসুমে অর্ডার চালু হবে।">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">
  <title>Super Mango — পরিবারের আনন্দের আম</title>
  <style>${template[1]}</style>
</head>
<body>
  <header>
    <strong>Super Mango</strong>
    <nav aria-label="স্টোরফ্রন্ট"><a href="#varieties">আমের জাত</a><a href="#packs">আমের প্যাক</a></nav>
  </header>
  <main>
    <section class="hero">
      <div>
        <p class="eyebrow">TRUST · HAPPINESS · LOVE</p>
        <h1>আম কিনুন নিশ্চিন্তে, আনন্দ ভাগ করুন পরিবারের সাথে।</h1>
        <p>মৌসুমে অর্ডার চালু হবে। তার আগে আমের জাত ও পরিবারের জন্য প্যাকগুলো দেখে নিন।</p>
        <a href="#varieties">আমের জাত দেখুন</a>
      </div>
      <img src="/assets/sm-hero-640-v1.webp"
        srcset="/assets/sm-hero-640-v1.webp 640w, /assets/sm-hero-1040-v1.webp 1040w"
        sizes="(max-width:700px) min(calc(100vw - 36px), 320px), (max-width:1200px) 42vw, 520px"
        alt="Super Mango — Premium Mango Delights" width="1040" height="585" fetchpriority="high" decoding="async">
    </section>
    <section class="panel" id="varieties">
      <h2>আমের জাত</h2>
      <p class="muted">মৌসুমে কোন জাত পাওয়া যাবে, তা মজুত নিশ্চিত হলে জানানো হবে।</p>
      <ul>
        <li>হিমসাগর</li><li>গোপালভোগ</li><li>ল্যাংড়া</li>
        <li>আম্রপালি</li><li>হাড়িভাঙ্গা</li><li>ফজলি</li>
      </ul>
    </section>
    <section class="panel" id="packs">
      <h2>পরিবারের জন্য আমের প্যাক</h2>
      <ul><li>৩ কেজি · Discovery</li><li>৫ কেজি · Family</li><li>১০ কেজি · Family XL</li></ul>
    </section>
  </main>
</body>
</html>
`;
}
