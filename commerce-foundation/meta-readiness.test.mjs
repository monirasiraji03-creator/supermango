import assert from "node:assert/strict";
import test from "node:test";
import { handle } from "../supabase/functions/sm-meta-readiness/handler.mjs";

const vars = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "publishable",
  SM_META_CRM_ORIGIN: "https://crm.example.com",
  SM_LIVE_MESSENGER_APP_SECRET: "private-app-secret",
  META_DATASET_ID: "1820219725917949",
  META_CAPI_ACCESS_TOKEN: "private-capi-token",
  SM_META_ADS_READ_TOKEN: "private-ads-token",
  SM_META_AD_ACCOUNT_ID: "act_123",
  SM_META_GRAPH_VERSION: "v27.0"
};
const env = key => vars[key];
const request = path => new Request("https://example.supabase.co/functions/v1/sm-meta-readiness" + path, {
  headers: { Authorization: "Bearer admin-session", Origin: vars.SM_META_CRM_ORIGIN }
});

test("reports only whether expected configuration exists", async () => {
  const response = await handle(request(""), env, async () => new Response("{}"));
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.equal(JSON.parse(body).channels[0].present.APP_SECRET, true);
  assert.equal(JSON.parse(body).channels[1].present.VERIFY_TOKEN, false);
  assert.equal(JSON.parse(body).datasetMatches, true);
  assert.doesNotMatch(body, /private-|1820219725917949/);
});

test("denied admin session cannot query Meta", async () => {
  let calls = 0;
  const response = await handle(request("?op=insights"), env, async () => {
    calls++;
    return new Response("", { status: 403 });
  });
  assert.equal(response.status, 403);
  assert.equal(calls, 1);
});

test("uses the configured Meta account with GET only and strips next URLs", async () => {
  const response = await handle(request("?op=insights&period=last_14d&account=act_999"), env, async (url, options) => {
    if (typeof url === "string") return new Response("{}");
    assert.equal(url.origin + url.pathname, "https://graph.facebook.com/v27.0/act_123/insights");
    assert.equal(url.searchParams.get("date_preset"), "last_14d");
    assert.equal(url.searchParams.has("access_token"), false);
    assert.equal(options.method, "GET");
    return Response.json({
      data: [{ campaign_id: "1", unknown: "private" }],
      paging: { next: "https://graph.facebook.com/?access_token=private", cursors: { after: "next" } }
    });
  });
  assert.deepEqual(await response.json(), { period: "last_14d", rows: [{ campaign_id: "1" }], after: "next" });
});
