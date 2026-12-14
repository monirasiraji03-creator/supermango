# 14 December 2026 | NO-GO | review only

Website 5f0cd9072e6753fe6b1a0edd747dc77ea7cd68e5 from fd109d2b487c8cdc8ddf6ad6f7360fb5b5b8ab1e
CRM edb163880d1732652bd2d95f4451820320e49ef2 from e034b3982116850ebf3c93e223126387fba29f26
Prior QA 8140252b03b22e8adc70117faffe9146122408f6 (15 commits reviewed by comparison, not merged). See ../20261214/receipts.json.

## Scope and regression

- Website retained upstream f0984bfc67ac2341be938aa4f4b4025e5edb3e17 two-channel launcher exactly. The older foundation tests for #season and tel failed 2/91. Updated only their contract to check exact destinations and opener protection. Final Website foundation 91/91. Separate combined run 222/222 including CRM foundation, dashboard, lead, Website campaign and QA-only suites. Foundation cases overlap. Node with commerce-foundation/test-no-network.mjs, no production calls. Both builds passed, 14 website assets. External QA tests ran with SM_META_DATASET_PIN set equal to each fixture's SM_META_PIXEL_ID. Keep QA test tree outside shipping artifacts.
- Manual redirect policy, pinned destination, credentials protected. Consent recheck after bounded Pixel initialization, permitted actual _fbp or trusted edge address with UA only, suppress missing match, GPC and refusal. Withdrawal regression corrected and retested. Persist numeric errors only. No ambiguous retries. At most one retry on explicitly transient 429 without Retry-After or receipt. Real cookie timing still pending.
- QA DB scope qa. Rollback-only health test in adjacent SQL, six actions, queue 1, attempts 3, accepted 1, failed 1, uncertain 1, pending 1, suppressed 2 (missing config and missing match), receipts and dedup 0. Numeric 400/100 is a test case, not the historical error. Invalid worker key and non-admin/anonymous access rejected. Counts cover recorded claims only. Survey aggregate separate. No automatic provider attribution. Verify last success in authenticated UI before approval.
- QA Customer 360 isolated source integration and transactional tests for website registration, Meta lead provenance, unverified status, separate consent, conflicts, evidence-gated link, repeated link, unlink and timeline. Two audit rows and zero active links before rollback. CRM timeline limited to loaded groups. No automatic subscription or messaging.
- QA historical rows read again. Initial PageView 400, no server receipt, precise cause unknown. PageView, ViewContent, CompleteRegistration, WhatsAppChannelClick and SurveyComplete each HTTP 200 received 1 with both receipt times and prior paired IDs. All deduplication values unverified. EMQ and logical totals unavailable. No replay. No connected browser session for fresh Meta inspection.
- Restricted QA web and CRM v5 previews use isolation substitutions and deny network. They cannot certify the unmodified deployed bundle. Still require protected full deployment with QA-only secrets, destination allowlist and egress verification, authorized CAPTCHA, desktop, real mobile and Facebook webview, authenticated CRM, end-to-end registration, blog, survey, consent and tracking. No new production writes.

## After separate owner authorization only

1. Recheck deployments, free capacity, restore capability, running RPC definitions and grants. Stop on drift. Prior production pg_get_functiondef MD5 snapshot [{"nspname":"public","proname":"sm_aw02_entry_v1","hash":"98b23f2f329dbedf5aee5dfc8efbe8dd"},{"nspname":"public","proname":"sm_campaign_admin_v20","hash":"54c37f92fd21d0ed7d3a13fcb7934b4b"},{"nspname":"public","proname":"sm_campaign_capture_v20","hash":"53c53c9411bd960a955334ec22fb7a0a"}]. Review existing objects before applying anything.
2. Apply missing aw02-health.rc.sql then meta.rc.sql once, then meta-health-v2.sql with SET LOCAL sm.release_scope='production' inside its transaction. Verify scope, RLS, gateway and admin grants before rollout. Never apply QA schemas or fixtures.
3. Pin SM_META_DATASET_PIN independently to approved production SM_META_PIXEL_ID before deploying even with web tracking off. Verify allowed hosts, canonical origin, trusted edge and secret bindings. Preserve survey configuration. Keep SM_WEB_META_OPEN and SM_AW02_HEALTH false. Deploy CRM then Website from reviewed commits only after staging gates pass. Smoke read paths and inbound health. Enable health then web consent path separately with review. AW02 paused, outbound and automation disabled.
4. Immediate stop for consent leak, duplicate dispatch, credential exposure, wrong destination or access failure. Investigate two consecutive dispatch errors or oldest pending over five minutes. Disable new flags, restore previous Website ccbf1c38 then CRM 0e463c96 only after confirming still correct in deployment history. Preserve data, restore prior function definitions and grants if needed, no DROP or replay. Confirm inbound, SEO, forms and auth. Proposed retention 30 days for closed redacted telemetry then daily batched deletion after review, preserve unresolved evidence and consent records separately. No cleanup scheduled.

## Mission Control drafts only

Re-read IDs, revisions and status immediately before any authorized write. Append evidence only where current revision equals expected, require one affected row per update. On conflict re-read and reconcile. No inserts or completion.

- SM-04.02 rev 67 Pending — RC tests passed. Full staging and real device acceptance outstanding.
- SM-04.01 rev 288 Pending — CRM dashboard and isolated Customer 360 tested. Authenticated UI pending.
- SM-09.02 rev 57 In progress — five historical pairs. Explicit deduplication and EMQ unverified.
- SM-01.03 rev 36 Pending — release blocked. Production and campaigns untouched.
