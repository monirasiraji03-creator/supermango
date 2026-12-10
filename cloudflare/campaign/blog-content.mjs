const rajshahiSource = "https://www.bssnews.net/others/385820";
const naogaonSource = "https://www.bssnews.net/district/385890";
const satkhiraSource = "https://www.tbsnews.net/agriculture/satkhira-mangoes-first-season-set-hit-markets-tomorrow-1429066";
const naogaonCrossCheck = "https://www.prothomalo.com/amp/story/bangladesh/district/j8lw5uknp4";
const rangpurSource = "https://www.bssnews.net/special-stories/396205";
const chapaiSource = "https://www.bssnews.net/bangla/national/306519";
const ripenessSource = "https://www.mango.org/choose-a-mango/";
const storageSource = "https://www.mango.org/ripening-and-storing-mangos/";

const varietySlugs = new Map([
  ["গোবিন্দভোগ", "gobindobhog-mango"], ["গোপালভোগ", "gopalbhog-mango"],
  ["হিমসাগর / ক্ষীরসাপাত", "himsagar-mango"], ["নাক-ফজলি", "nak-fazli-mango"],
  ["ল্যাংড়া", "langra-mango"], ["হাঁড়িভাঙা", "haribhanga-mango"],
  ["বানানা আম", "banana-mango"], ["আম্রপালি", "amrapali-mango"],
  ["ফজলি", "fazli-mango"], ["বারি আম-৪", "bari-aam-4-mango"],
  ["আশ্বিনা", "ashwina-mango"], ["গৌড়মতি", "gourmati-mango"],
]);

const harvestDates = [
  ["গুটি", "Guti", "১৫ মে", "২২ মে", ""],
  ["গোবিন্দভোগ", "Gobindobhog", "", "", "৫ মে"],
  ["গোপালভোগ", "Gopalbhog", "২২ মে", "৩০ মে", "৫ মে"],
  ["রানিপছন্দ", "Ranipasand", "২৫ মে", "", ""],
  ["লক্ষ্মণভোগ", "Lakshmanbhog", "২৫ মে", "", ""],
  ["হিমসাগর / ক্ষীরসাপাত", "Himsagar / Khirsapat", "৩০ মে", "২ জুন", "১৫ মে"],
  ["নাক-ফজলি", "Nak Fazli", "", "৫ জুন", ""],
  ["ল্যাংড়া", "Langra", "১০ জুন", "১০ জুন", "২৭ মে"],
  ["হাঁড়িভাঙা", "Haribhanga", "", "১০ জুন", ""],
  ["বানানা আম", "Banana Mango", "১০ জুন", "২৫ জুন", ""],
  ["আম্রপালি", "Amrapali", "১৫ জুন", "১৫ জুন", "৫ জুন"],
  ["ফজলি", "Fazli", "১৫ জুন", "২৫ জুন", ""],
  ["বারি আম-৪", "BARI Aam-4", "৫ জুলাই", "৫ জুলাই", ""],
  ["আশ্বিনা", "Ashwina", "১০ জুলাই", "৫ জুলাই", ""],
  ["গৌড়মতি", "Gourmati", "১৫ জুলাই", "৫ জুলাই", ""],
  ["কাটিমন", "Katimon", "সারা বছর সংগ্রহের অনুমতি", "৫ জুলাই", ""],
  ["বারি আম-১১", "BARI Aam-11", "সারা বছর সংগ্রহের অনুমতি", "", ""],
];

const calendarRows = harvestDates.map(([variety, english, ...dates]) => {
  const slug = varietySlugs.get(variety);
  const label = slug ? `<a href="/blog/${slug}">${variety}</a>` : variety;
  return `<tr><th scope="row">${label}<small class="variety-name" lang="en">${english}</small></th>${dates.map(date => `<td>${date || '<span aria-label="উৎসে তারিখ নেই">—</span>'}</td>`).join("")}</tr>`;
}).join("");

export const posts = [
  {
    slug: "bangladesh-mango-season",
    title: "বাংলাদেশে আমের মৌসুম: কোন আম কখন পাওয়া যায়?",
    description: "হিমসাগর, ল্যাংড়া, আম্রপালি, বানানা আমসহ ১৭ জাতের ২০২৬ সালের জেলা ক্যালেন্ডার দিয়ে বুঝুন কখন কোন আম খুঁজবেন।",
    category: "মৌসুমি গাইড",
    content: `<p class="intro">বাংলাদেশে আম খোঁজা শুরু করুন মে মাসে, বিশেষ করে সাতক্ষীরার আগাম জাত দিয়ে। ২০২৬ সালের হিসাবে রাজশাহীতে মে মাসের শেষে হিমসাগর, জুনের মাঝামাঝি ল্যাংড়া ও আম্রপালি এবং জুলাইয়ে আশ্বিনা ও গৌড়মতি এসেছে। একই জাতের সময়ও জেলাভেদে বদলায়।</p>
<nav class="article-contents" aria-label="এই গাইডে"><strong>এই গাইডে</strong><ul><li><a href="#calendar">১৭ জাতের সংগ্রহ ক্যালেন্ডার</a></li><li><a href="#regions">রংপুর ও চাঁপাইনবাবগঞ্জ</a></li><li><a href="#planning">২০২৭-এর জন্য কেনার পরিকল্পনা</a></li></ul></nav>
<h2 id="calendar">আম সংগ্রহের ক্যালেন্ডার <span lang="en">(Harvest Calendar)</span></h2>
<p>এই টেবিলে ২০২৬ সালের জেলা প্রশাসনের ঘোষিত <strong>সংগ্রহ শুরুর তারিখ</strong> দেওয়া হয়েছে। দাগ (—) দিয়ে বোঝানো হয়েছে ওই জেলার জন্য ব্যবহৃত সূত্রে জাতটির তারিখ পাওয়া যায়নি।</p>
<div class="table-scroll" role="region" aria-labelledby="harvest-table-caption" tabindex="0"><table><caption id="harvest-table-caption">রাজশাহী, নওগাঁ ও সাতক্ষীরায় ১৭ জাত ও ধরনের আমের ২০২৬ সংগ্রহসূচি</caption><thead><tr><th scope="col">জাত / ধরন</th><th scope="col">রাজশাহী</th><th scope="col">নওগাঁ</th><th scope="col">সাতক্ষীরা</th></tr></thead>
<tbody>${calendarRows}</tbody></table></div>
<p class="sources">ক্যালেন্ডারের সূত্র <a href="${rajshahiSource}">রাজশাহী (বাসস)</a>, <a href="${naogaonSource}">নওগাঁ (বাসস)</a>, <a href="${naogaonCrossCheck}">নওগাঁর বাংলা প্রতিবেদন (প্রথম আলো)</a> ও <a href="${satkhiraSource}">সাতক্ষীরা (The Business Standard)</a>।</p>
<h2 id="regions">রংপুর ও চাঁপাইনবাবগঞ্জে আম কবে খুঁজবেন?</h2>
<p><strong>রংপুরের হাঁড়িভাঙা (Haribhanga)।</strong> ২০২৬ সালে রংপুরের মিঠাপুকুরে এই জাতের আনুষ্ঠানিক সংগ্রহ ও বাজারজাত শুরু হয় ১৫ জুন। টেবিলে নওগাঁর সূচিতে একই জাতের জন্য ১০ জুন দেওয়া আছে। জাতের নামের পাশাপাশি জেলা জানা থাকলে সময়ের এই পার্থক্যটি বোঝা যায়। <a href="${rangpurSource}">রংপুরের সংগ্রহ শুরুর প্রতিবেদন (বাসস)</a>।</p>
<p><strong>চাঁপাইনবাবগঞ্জে পরিপক্বতা দেখে সংগ্রহ।</strong> ২০২৬ সালে জেলা প্রশাসন জাতভিত্তিক নির্দিষ্ট দিন বেঁধে দেয়নি। চাঁপাইনবাবগঞ্জের ক্ষীরসাপাত বা ফজলি খুঁজলে বিক্রেতার কাছে ওই বাগানের বর্তমান ব্যাচ কবে পাড়া হয়েছে জেনে নিন। <a href="${chapaiSource}">চাঁপাইনবাবগঞ্জের সিদ্ধান্ত (বাসস)</a>।</p>
<h2 id="planning">২০২৭ সালে পছন্দের আম কিনতে এই তথ্য কীভাবে কাজে লাগাবেন?</h2>
<ol>
<li><strong>মাস ধরে জাত বাছুন।</strong> মে মাসে আগাম জাত চাইলে গোপালভোগ বা হিমসাগর দিয়ে শুরু করুন। জুনে ল্যাংড়া, আম্রপালি ও বানানা আমের সময় খেয়াল করুন। জুলাইয়ের জন্য বারি আম-৪, আশ্বিনা ও গৌড়মতি তালিকায় রাখতে পারেন।</li>
<li><strong>একই জাতের জন্য অন্তত দুটি জেলার খবর দেখুন।</strong> সাতক্ষীরা আর রাজশাহীতে ২০২৬ সালের হিমসাগর সংগ্রহের শুরুতে ১৫ দিনের ব্যবধান ছিল। বানানা আমের ক্ষেত্রেও রাজশাহী ও নওগাঁর সূচিতে ১৫ দিনের ব্যবধান ছিল।</li>
<li><strong>তিনটি দিন আলাদা করে জিজ্ঞেস করুন।</strong> গাছ থেকে আম পাড়ার দিন (harvest date), আপনার কাছে পৌঁছানোর দিন (delivery date) এবং খাওয়ার জন্য সম্ভাব্য পাকাভাব (ready to eat) জেনে নিন। ২০২৭ সালের স্থানীয় ঘোষণা ও দোকানের ব্যাচের তথ্য পেলে তারপর অর্ডারের সময় ঠিক করুন।</li>
</ol>
<h2>হিমসাগর আর ক্ষীরসাপাত কি একই নামে খুঁজব?</h2>
<p>রাজশাহী ও নওগাঁর ২০২৬ সালের ক্যালেন্ডারে হিমসাগর ও ক্ষীরসাপাত একই সংগ্রহ-তারিখের অধীনে এসেছে। বাজারে খুঁজতে বাংলা দুই বানানের পাশাপাশি <span lang="en">Himsagar</span> ও <span lang="en">Khirsapat</span> নামও কাজে লাগতে পারে।</p>
<h2>এই ক্যালেন্ডার কি মিষ্টি কাঁচা আমের জন্যও প্রযোজ্য?</h2>
<p>বিক্রেতা কাঁচা অবস্থায় খাওয়ার জন্য যে ব্যাচ আলাদা করেছেন, তার স্বাদ ও খাওয়ার সময় সরাসরি জেনে নিন। জেলা ক্যালেন্ডার ২০২৭ সালের Super Mango স্টক বা কাঁচা আমের ব্যাচের তারিখ নির্ধারণ করে না। <a href="/blog/mishti-kacha-am-o-paka-am">মিষ্টি কাঁচা, টক কাঁচা ও পাকা আম বাছাইয়ের গাইড</a> দেখুন।</p>`,
  },
  {
    slug: "mishti-kacha-am-o-paka-am",
    title: "মিষ্টি কাঁচা, টক কাঁচা নাকি পাকা আম? অনলাইনে কেনার গাইড",
    description: "Sweet green mango, sour green mango ও ripe mango বাছুন খাওয়ার দিন, স্বাদ ও ব্যবহার দেখে। পাকাভাব, ডেলিভারি ও নেট ওজন যাচাইয়ের চেকলিস্ট।",
    category: "আম কেনার গাইড",
    content: `<p class="intro">লবণ-মরিচ দিয়ে মচমচে খাওয়ার জন্য মিষ্টি কাঁচা আম, আচারের জন্য টক কাঁচা আম, আর সরাসরি কেটে খাওয়া বা জুসের জন্য পাকা আম বাছুন। অনলাইনে অর্ডারের আগে বিক্রেতাকে বলুন আমটি <strong>কীভাবে ও কবে খাবেন</strong>।</p>
<nav class="article-contents" aria-label="এই গাইডে"><strong>এই গাইডে</strong><ul><li><a href="#comparison">তিন ধরনের আমের তুলনা</a></li><li><a href="#checklist">অর্ডারের আগে ৫টি প্রশ্ন</a></li><li><a href="#ripeness">পাকাভাব ও ঘরে রাখার নিয়ম</a></li></ul></nav>
<h2 id="comparison">কোন ধরনের আম কোন কাজে ভালো?</h2>
<div class="table-scroll" role="region" aria-labelledby="buying-table-caption" tabindex="0"><table><caption id="buying-table-caption">স্বাদ, ব্যবহার ও অর্ডারের ভাষা</caption><thead><tr><th scope="col">ধরন</th><th scope="col">যেভাবে খাবেন</th><th scope="col">বিক্রেতাকে যা বলবেন</th></tr></thead><tbody>
<tr><th scope="row">মিষ্টি কাঁচা <small class="variety-name" lang="en">Sweet green mango</small></th><td>লবণ-মরিচ, সালাদ বা মচমচে স্ন্যাকস</td><td>“শক্ত অবস্থায় কাটব। এই ব্যাচের স্বাদ মিষ্টি নাকি টক-মিষ্টি?”</td></tr>
<tr><th scope="row">টক কাঁচা <small class="variety-name" lang="en">Sour green mango</small></th><td>আচার, টক ডাল, চাটনি</td><td>“আচারের জন্য টক ও শক্ত আম চাই।”</td></tr>
<tr><th scope="row">পাকা <small class="variety-name" lang="en">Ripe mango</small></th><td>স্লাইস, জুস বা ডেজার্ট</td><td>“পৌঁছানোর দিন কয়টি আম কেটে খাওয়া যাবে?”</td></tr></tbody></table></div>
<h2>পছন্দের জাত কীভাবে বাছবেন?</h2>
<p>প্রথম দিকের মৌসুমি প্যাকের জন্য গোপালভোগ ও হিমসাগর, জুনের প্যাকের জন্য ল্যাংড়া, হাঁড়িভাঙা, আম্রপালি ও বানানা আম, আর পরের দিকের জন্য ফজলি, বারি আম-৪ ও আশ্বিনা খুঁজে দেখতে পারেন। ফজলি আর নাক-ফজলি আলাদা নামে তালিকাভুক্ত। অর্ডারের সময় পুরো নাম ও উৎপাদনের জেলা চাইলে ভুল জাত বাছার ঝুঁকি কমে।</p>
<p>কাঁচা অবস্থায় স্বাদ জানতে চাইলে “এই জাত মিষ্টি কি?” প্রশ্নের সঙ্গে যোগ করুন “এই ব্যাচ কাঁচা অবস্থায় কেটে চেখেছেন কি?” একই জাতের পাকা ফলের স্বাদ আর ওই ব্যাচের কাঁচা ফলের স্বাদ আলাদা হতে পারে। <a href="/blog/bangladesh-mango-season">১৭ জাতের জেলা ও সংগ্রহসূচি দেখুন</a>।</p>
<h2 id="checklist">অনলাইনে আম অর্ডারের আগে যে ৫টি প্রশ্ন করবেন</h2>
<ol>
<li><strong>জাত ও জেলা কী?</strong> “রাজশাহীর আম” শুনলে জাতের নামও জেনে নিন। একই জেলা থেকে একাধিক জাত আসে।</li>
<li><strong>এটি কোন ব্যাচ?</strong> পাড়ার দিন জিজ্ঞেস করুন। বর্তমান ব্যাচের কয়েকটি ফল বা সদ্য কাটা ফলের ছবি চাইতে পারেন। ছবিতে শাঁসের অবস্থা দেখা যায়। স্বাদ বিক্রেতার কাছে আলাদা করে জেনে নিন।</li>
<li><strong>কবে খাওয়ার মতো হবে?</strong> অতিথি এলে পৌঁছানোর দিন খাওয়ার মতো আম চান। পরিবার কয়েক দিনে খেলে বিভিন্ন পাকাভাবের আম মেশানোর সুযোগ আছে কি না জিজ্ঞেস করুন।</li>
<li><strong>প্যাকের নেট ওজন (net weight) কত?</strong> ৫ কেজির প্যাক বললে শুধু আমের ওজন কত এবং প্যাকেটসহ মোট ওজন কত, দুটোই জেনে নিন।</li>
<li><strong>ডেলিভারি ও সমস্যার শর্ত কী?</strong> নির্দিষ্ট দিনে পৌঁছাবে কি না, মোট খরচ কত এবং ফল থেঁতলে গেলে কত সময়ের মধ্যে কীভাবে জানাবেন, আগে দেখুন।</li>
</ol>
<h2 id="ripeness">খোসা সবুজ থাকলে কীভাবে বুঝবেন আম পেকেছে?</h2>
<p>হালকা চাপ দিলে পাকা আম সাধারণত একটু নরম লাগে। ডাঁটার কাছে কখনো মিষ্টি ফলের ঘ্রাণও পাওয়া যায়। শুধু সবুজ বা লাল খোসা দেখে সিদ্ধান্ত নেবেন না। আম কাটার আগে অনুভূতি ও ঘ্রাণ মিলিয়ে দেখুন। <a href="${ripenessSource}">আমের পাকাভাব বোঝার সূত্র (National Mango Board)</a>।</p>
<h2>বাসায় পৌঁছানোর পর কোন আম কোথায় রাখবেন?</h2>
<p>যে শক্ত আম পাকিয়ে খাবেন, সেটি ঘরের তাপমাত্রায় রেখে প্রতিদিন পাকাভাব দেখুন। পাকা আম সঙ্গে সঙ্গে খেতে না চাইলে ফ্রিজে রাখলে পাকবার গতি কমে। অতিথি বা পরিবারের জন্য একাধিক আম এলে নরমগুলো আগে বেছে নিন। <a href="${storageSource}">আম পাকানো ও সংরক্ষণের সূত্র (National Mango Board)</a>।</p>`,
  },
];
