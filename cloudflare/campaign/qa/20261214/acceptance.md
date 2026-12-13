# Super Mango • ১৪ ডিসেম্বর ২০২৬ • NO-GO

## যাচাইকৃত প্রমাণ

QA Dataset 1118856801196346। QA Supabase fyxbwqpuybhblxdouyxo। qa-web v4, qa-crm v4 ও qa-meta-probe v3 অপরিবর্তিত। ব্যক্তিগত QA পেজে নতুন JWT-সুরক্ষিত qa-pair ব্যবহার করা হয়েছে। v5-এ সব POST বন্ধ। আলাদা QA সেশন তৈরির চার ঘণ্টা পর নিষ্ক্রিয় হয়। আগের probe-এর fixed ID পুনরায় পাঠানো হয়নি। মূল ওয়েবসাইট, CRM, Production database ও বিজ্ঞাপন অপরিবর্তিত।

receipts.json-এ ৬টি প্রচেষ্টা। প্রথম PageView-এ শুধু user agent ছিল। Browser Processed হলেও Graph HTTP 400। মূল provider error code সংরক্ষিত হয়নি। তাই নির্দিষ্ট কারণ অনিশ্চিত। সম্মতির পরে নিজের QA সাইটের আসল _fbp পাওয়া গেলে তা দেওয়া হয়েছে। ব্লগের আলাদা PageView, ViewContent, WhatsAppChannelClick ও SurveyComplete গ্রহণ করেছে। CompleteRegistration-এর জন্য আলাদা QA সদস্য রেকর্ডের হ্যাশ দেওয়া হয়েছে। আসল গ্রাহকের ফোন, নাম, IP, fbc, survey answers পাঠানো হয়নি। Browser Pixel চালালে স্বাভাবিক নেটওয়ার্ক তথ্য Meta পেতে পারে। সম্মতি ছাড়া এসব শনাক্তকারী ব্যবহার অনুমোদিত নয়। এই QA adapter-এর আচরণ অপরিবর্তিত production RC-তে ধরে নেওয়া যাবে না।

প্রতিটি সফল জোড়ায় HTTP 200, events_received 1, একই Event ID-তে Browser ও Server Processed। Survey-এর client queue স্বাধীনভাবে রেকর্ড হয়নি। তাই dashboard-এ ওই ঘর ফাঁকা। Meta receipt হাতে মিলিয়ে আলাদা কলামে রাখা হয়েছে। Meta Test Events-এ PageView উভয় উৎসেই Custom event দেখিয়েছে। Browser কোডে track প্রযোজ্য হয়েছে। Overview-তে এ মুহূর্তে activity, dedup ও EMQ প্রমাণ নেই। গণনার ফল অনির্ধারিত। Active diagnostics শূন্য।

নিবন্ধন অনুমতি আলাদা ও ঐচ্ছিক। Synthetic form, CAPTCHA simulation, ঢাকা জেলার BD3026, সাভার নির্বাচন, facebook, campaign QA। নিবন্ধন ১, একই form আবার দিলে conversion বাড়েনি। QA টেবিলে চালানো Admin list RPC অনুলিপিতে unverified ১, qualified ০, marketing false। কোনোটিই Live lead নয়। প্রকৃত CRM login, Customer 360 linkage, physical mobile, Facebook app, live Meta lead ingestion, provider inbound ও GA4 receipt পুনরায় যাচাই হয়নি। WhatsApp channel লিংকের external navigation বন্ধ ছিল। Follow নিশ্চিত নয়। QA survey ১০ ধাপ, শুধু synthetic submission ID রাখা হয়েছে। কোনো survey lead তৈরি হয়নি।

## পরীক্ষা

Website ভিত্তি fd109d2b487c8cdc8ddf6ad6f7360fb5b5b8ab1e। CRM ভিত্তি e034b3982116850ebf3c93e223126387fba29f26। QA শাখায় 6247c45a ও bc82ddc5 শুধু server redirect manual করেছে। মূল দুই RC-তে সরাসরি পরিবর্তন হয়নি। worker-redirect.patch একই পরিবর্তনের রেফারেন্স। দ্বিতীয়বার প্রয়োগ করবেন না।

একত্রে ২০৬ পাস। Campaign ৯৪, QA transport ৯, অতিরিক্ত QA ৫, CRM health ৪, CRM commerce-foundation ৯১, lead fixture ৩। Website শাখার একই ধরনের ৯১টি commerce-foundation পরীক্ষাও পৃথক রান পাস। দুবার যোগ করা হয়নি। CRM checkout থেকে no-network preload ব্যবহার করুন। CRM_RC_ROOT-এ CRM checkout দিন। QA branch-এর cloudflare/campaign/*.test.mjs, qa/qa.test.mjs ও qa/20261214/*.test.mjs এবং CRM-এর health.test.cjs ও commerce-foundation/*.test.mjs চালান। Worker asset build ও CRM build পাস। নতুন QA UI স্বাস্থ্য রিপোর্ট উৎপাদনের সম্পূর্ণ CRM নয়। QA fixture-এ suppression, failed, pending, accepted, unconfirmed, authorization, replay, expired ticket ও rollback পাস। QA-তে ৭ দিন পর event ও test lead মুছবে। QA cleanup job আলাদা। কোনো production cleanup অনুমোদিত নয়।

## রিলিজের ক্রম

১. মালিকের চূড়ান্ত অনুমোদনের আগে কোনো production write নয়। আগে আলাদা staging build-এ আসল target bundle দিয়ে পরীক্ষা শেষ করুন। QA-র site origin, synthetic form, test code, credentials, dataset, fixture ও QA transport বাদ রাখুন। একই ব্যক্তির অন্যান্য কাজের সঙ্গে নিবন্ধনের পরিচয় জোড়া দেবেন না। প্রযোজ্য marketing consent ও privacy review নিশ্চিত করুন। নতুন profile-এ কুকিহীন প্রথম ভিজিটের HTTP 400, browser opt-out, duplicate, real CAPTCHA, customer linkage, device ও Meta dedup যাচাই প্রয়োজন।

২. বর্তমান production Website ccbf1c38 / fa7ffd1cbcfe938612b800b2130381d1dabf8a77 এবং CRM 0e463c96 / 29a1d8ae2e763fba75d4f4d916f306dd69c2d487, দুটিই ১০০%। প্রকাশের ঠিক আগে আবার মেলান। বদলে গেলে থামুন, নতুন ভিত্তিতে rebase ও regression করুন। সম্পূর্ণ Worker version, flags, RLS, RPC grants এবং schema snapshot নিরাপদে নিন। এই নিরীক্ষায় sm_aw02_entry_v1-এর pg_get_functiondef MD5 98b23f2f329dbedf5aee5dfc8efbe8dd। gateway 8a92a5158155cdc951985de077f3c071, leads d6eb3dd5fce2bab0d80a0541c97a7a62, aw02_entry_counts fdb9714321363a3e56d342db49093997 (ordinal অনুযায়ী column_name ও data_type সংযুক্ত করে comma-separated MD5)। rollback-aw02.sql কেবল reference।

৩. SM_WEB_META_OPEN ও SM_AW02_HEALTH বন্ধ। বর্তমান survey flag অপরিবর্তিত। transaction-এ aw02-health.rc.sql এবং পরে একবার meta.rc.sql। আগে schema collision ও নির্ভরতা যাচাই। admin/anon, gateway, revoked session, GPC ও পুনরাবৃত্তি পরীক্ষা ব্যর্থ হলে rollback। production event history পরিবর্তন নয়।

৪. প্রথমে CRM, পরে Website। দুই পর্যায়ে auth, CRM, বাংলা/ইংরেজি home, blog, canonical, sitemap, Priority Club, survey, GA4, channel links ও webhook পরীক্ষা। প্রথমে SM_AW02_HEALTH, পরে SM_WEB_META_OPEN। প্রতিটি ধাপে প্রকৃত সম্মতিসহ প্রথম ইভেন্টের ID, HTTP, Meta receipt, dedup, EMQ ও dashboard মিলিয়ে দেখুন। synthetic live conversion নয়।

৫. প্রস্তাবিত stop conditions — যেকোনো privacy leak, unauthorized response, destination mismatch, duplicate conversion, signup/auth ব্যর্থতা বা credential rejection-এ সঙ্গে সঙ্গে flag বন্ধ। pending ৫ মিনিট পার হলে তদন্ত। পরপর দুই dispatch ব্যর্থ বা অনিশ্চিত হলে activation থামান। Meta ৩০ মিনিটেও receipt না দেখালে manual reconciliation করুন। অনিশ্চিত ফল পুনরায় পাঠাবেন না।

৬. সর্বশেষ যাচাইকৃত Website তারপর CRM সংস্করণে ফেরান। পুরোনো flags ও grants পুনঃস্থাপন করুন। schema change committed হলে প্রয়োজন অনুযায়ী নতুন RPC execution সীমিত করে অনুমোদিত snapshot থেকে পূর্বের AW02 RPC ফিরিয়ে দিন। কোনো history drop নয়। rollback শেষে smoke tests পুনরাবৃত্তি করুন।

## Mission Control-এ লেখার অনুমতি পেলে

প্রতিটি ID ও প্রত্যাশিত revision মিলিয়ে আগের details অক্ষত রেখে append করুন। ভিন্ন revision হলে আগে পুনরায় পড়ে সমন্বয় করুন। আপাতত কোনো write হয়নি।

- SM-04.02 r67 — পাঁচটি Browser/Server receipt জোড়া, প্রথম PageView 400, dedup/EMQ অমীমাংসিত।
- SM-04.01 r288 — QA dashboard ও Admin RPC পরীক্ষা হয়েছে। full CRM, Customer 360 ও live integrations বাকি।
- SM-09.02 r57 — একটি QA registration, duplicate বন্ধ। marketing false। প্রকৃত consented production acceptance বাকি।
- SM-01.03 r36 — SurveyComplete pair Processed। Survey queue অজানা। AW02 বন্ধ।
