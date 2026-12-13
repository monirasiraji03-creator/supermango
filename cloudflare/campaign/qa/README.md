# Super Mango · ১৩ ডিসেম্বর ২০২৬ · প্রকাশ স্থগিত

Website fd109d2b487c8cdc8ddf6ad6f7360fb5b5b8ab1e এবং CRM e034b3982116850ebf3c93e223126387fba29f26 ভিত্তি। এই শাখার পরীক্ষার উপকরণ কোনো লাইভ বান্ডলে যোগ করবেন না।

## প্রমাণ

- শূন্য অতিরিক্ত মাসিক খরচের পৃথক Supabase প্রকল্প super-mango-capi-qa। qa-web ও qa-crm v1 ACTIVE, JWT বাধ্যতামূলক। এগুলো শুধু সীমিত GET পরীক্ষার জন্য। CSP দিয়ে script, form ও বাইরের সংযোগ বন্ধ। Cloudflare production-equivalent staging নয়। স্থানীয় HTTP-তে homepage, blog, survey এবং CRM 200।
- ফাঁকা schema ও নির্ভরতার ন্যূনতম কাঠামোতে aw02-health.rc.sql তারপর meta.rc.sql প্রয়োগ হয়েছে। db-test.sql শুধু QA-তে চালাতে হবে। anon, non-admin, ভুল key, replay, terminal state পরিবর্তন প্রত্যাখ্যান হয়েছে। পাঁচটি claim থেকে accepted, permission failure, pending, unconfirmed ও config_missing একটি করে। Survey suppression আলাদা counter-এ ১। এই ফল fixture দিয়ে তৈরি।
- পরীক্ষার Worker ফর্ম payload, ডেটা ছাড়া capture ও admin RPC সংজ্ঞা এবং অস্থায়ী টেবিলে নিবন্ধন, duplicate, CRM list, source ও withdrawal পাস। CAPTCHA ও ব্রাউজার আলাদাভাবে সিমুলেটেড। শেষে rollback। কোনো customer data নেই।
- ওয়েব ৮৯, CRM ৪, আলাদা transport ৯ পাস। node --test cloudflare/campaign/*.test.mjs cloudflare/campaign/qa/*.test.mjs এবং CRM শাখায় node --test health.test.cjs। সব Meta response simulated। https://developers.facebook.com/docs/marketing-api/conversions-api/using-the-api/ অনুসারে test_event_code বিজ্ঞাপনের পরিমাপ থেকে বাদ দেয় না। মালিকের নির্দেশে লাইভ পাঠানো বন্ধ। আলাদা QA ডেটাসেট ও অনুমোদিত নিজস্ব সংযোগ ছাড়া adapter ব্যবহার করবেন না। কোনো গোপন মান repository-তে রাখবেন না।
- QA retention প্রতিদিন ঢাকা ০০:১১। সাত দিনের বেশি পুরোনো dispatch বাদ। দৈনিক aggregate-এ আজ ও আগের ৩০ দিন। আট দিনের fixture বাদ ও নতুন fixture রাখা যাচাই হয়েছে। উৎপাদন ডেটায় এই job চালানো নিষেধ।
- বাস্তব desktop/mobile/Facebook in-app, বাস্তব Meta receipt/EMQ/dedup, consent প্রত্যাহারের পরে browser traffic, GA4, Messenger, WhatsApp ও Lead Ads live regression বাকি। পেজের নিচে সম্মতি নির্দেশ দৃশ্যমানতা ও navigation-এ Pixel queue পরীক্ষা বাকি। ব্যবসায়িক action-এর আগের suppression ওয়েব রিপোর্টে অনুপস্থিত। প্রকৃত গ্রাহক হিসেবে কোনো fixture পাঠানো হয়নি।

## অনুমোদন সাপেক্ষে প্রকাশ ও প্রত্যাবর্তন

১. প্রথমে আলাদা QA Dataset, সীমিত credential এবং পূর্ণাঙ্গ authenticated staging-এ পাঁচটি ইভেন্টের সম্মতি, প্রত্যাখ্যান, GPC, refresh, browser/server receipt, একই ID, Meta dedup ও EMQ যাচাই করুন। staging test code production থেকে বাদ নিশ্চিত করুন। সব বাধা মিটলে চূড়ান্ত অনুমোদন নিন।

২. Cloudflare-এর সর্বশেষ শতভাগ সক্রিয় সংস্করণ ও Git commit পুনরায় মিলিয়ে সংরক্ষণ করুন। আগের রেফারেন্স ccbf1c38 এবং 0e463c96। schema, grants ও sm_aw02_entry_v1 সংজ্ঞার snapshot নিন। SM_AW02_HEALTH ও SM_WEB_META_OPEN বন্ধ রাখুন। বর্তমান নির্ভরতা মিলিয়ে transaction-এ aw02-health.rc.sql তারপর একবার meta.rc.sql। পরিবর্তন থাকলে থামুন। admin ও anon পরীক্ষা করুন।

৩. CRM তারপর Website প্রকাশ করুন। রুট, SEO, ফর্ম ও পুরোনো প্রবাহ যাচাই করে প্রথমে SM_AW02_HEALTH, তারপর SM_WEB_META_OPEN পৃথকভাবে চালু করুন। নতুন অনুমতি, খরচ বা AW02 চালু করা অন্তর্ভুক্ত নয়। প্রতিটি ধাপে consent, error ও pending মেলান। বাস্তব রিপোর্টে প্রথম বৈধ কাজ মিলিয়ে নিন।

৪. consent সমস্যা, অননুমোদিত access, duplicate, login বা signup ব্যর্থ হলে নতুন flag বন্ধ করে Website তারপর CRM আগের যাচাইকৃত সংস্করণে ফেরান। transaction অসম্পূর্ণ থাকলে rollback। commit হয়ে গেলে প্রয়োজন অনুযায়ী আগের RPC সংজ্ঞা ফিরিয়ে নতুন RPC-র execute grant সীমিত রাখুন। event history মুছবেন না। ambiguous event পুনরায় পাঠাবেন না। staging-এ পুরোনো AW02 RPC পুনঃস্থাপন ও rollback পরীক্ষা পাস।

## Mission Control-এর জন্য প্রস্তুত নোট

লাইভ DB পরিবর্তন নিষিদ্ধ থাকায় লেখা হয়নি। লেখার আগে revision পুনরায় পড়তে হবে।

- SM-04.02 r67 — staging SQL ও transport পাস। বাস্তব Meta ও device acceptance বাকি।
- SM-04.01 r288 — admin authorization ও fixture state counts পাস। পূর্ণাঙ্গ dashboard যাচাই বাকি।
- SM-09.02 r57 — নিবন্ধন, duplicate, admin list ও withdrawal পাস। সম্পূর্ণ browser journey বাকি।
- SM-01.03 r36 — AW02 বন্ধ। suppression পরীক্ষায় গণনা হয়েছে। live SurveyComplete পাঠানো হয়নি।

## ১৩ ডিসেম্বর ২০২৬ — QA Server PageView receipt

মালিকের সরবরাহ করা function response এবং Meta Test Events screenshot মিলেছে: QA Dataset 1118856801196346, event PageView, event ID sm-qa-20261213-transport-pageview-01, HTTP 200, events_received 1, API accepted true, Meta Processed, Received From Server, displayed receipt 11:52:51 PM. এটি একটি fixture; API response-এর ID ও Meta receipt-এর ID মিলেছে, Browser–Server matching বা deduplication এখনও যাচাই হয়নি। QA project fyxbwqpuybhblxdouyxo-এ qa-meta-probe v2, JWT এবং পৃথক QA probe authentication সক্রিয়। Owner status response-এ token present, dataset matches এবং production destination blocked। Secret values সংরক্ষণ করা হয়নি। Production event পাঠানো হয়নি। পরবর্তী ধাপ: বাস্তব browser QA harness এবং নতুন shared event ID-তে Browser–Server pair; explicit dedup evidence এবং বাস্তব end-to-end staging acceptance বাকি। Production database/branch অপরিবর্তিত, Mission Control update deferred per owner staging restriction.
