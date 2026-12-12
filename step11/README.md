# WhatsApp owner QA

Run `node step11/test.mjs && node step11/it.mjs` with Node 24. All calls are mocked. These tests do not prove live Meta access or actual delivery.

The existing sm-whatsapp-reply index.ts uses handler.mjs with JWT verification on. For sm-live-message-inbox keep its existing index.ts and leadgen.mjs and use in.mjs as handler.mjs. Keep HMAC verification. The migration has already been applied. Never deploy this directory as static assets. Publish only the existing CRM build with the reviewed composer. The Graph debug read uses a form POST with method override to avoid putting tokens in URLs. Verify Graph support using authenticated check before enabling any sends. No fallback to query-string tokens.
