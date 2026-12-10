import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { handle } from "../supabase/functions/sm-live-message-inbox/handler.mjs";

const config = {
  SM_LIVE_MESSENGER_APP_SECRET: "test-key-for-lead-signature",
  SM_LIVE_MESSENGER_ACCOUNT_REF: "100",
  SM_LIVE_MESSENGER_VERIFY_TOKEN: "v".repeat(32),
  SM_LIVE_MESSENGER_ENABLED: "true",
  SM_LIVE_LEADGEN_ENABLED: "true",
  SM_LIVE_LEADGEN_PAGE_ACCESS_TOKEN: "test-page-token",
  SM_LIVE_LEADGEN_GRAPH_VERSION: "v27.0",
  SM_LIVE_LEADGEN_FORM_ID: "200",
  SUPABASE_URL: "https://database.invalid",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role",
};
const env = key => config[key];
const origin = "https://database.invalid/functions/v1/sm-live-message-inbox";
const date = Date.parse("2026-12-10T11:00:00Z");
const change = (leadgen_id, form_id = "200") => ({ field: "leadgen", value: { page_id: "100", form_id, leadgen_id } });
function event(changes, signed = true, messaging = []) {
  const body = JSON.stringify({ object: "page", entry: [{ id: "100", changes, messaging }] });
  const signature = createHmac("sha256", config.SM_LIVE_MESSENGER_APP_SECRET).update(body).digest("hex");
  return new Request(origin + "/messenger", { method: "POST", body, headers: {
    "Content-Type": "application/json", "X-Hub-Signature-256": "sha256=" + (signed ? signature : "f".repeat(64)),
  } });
}
function fixture() {
  const rows = new Map();
  const calls = [];
  async function fetcher(url, init) {
    url = new URL(url);
    if (url.hostname === "graph.facebook.com") {
      calls.push("graph");
      assert.equal(init.headers.Authorization, "Bearer test-page-token");
      const id = url.pathname.split("/").at(-1);
      const is_organic = id === "900";
      return Response.json({
        id, form_id: "200", is_organic, ad_id: is_organic ? null : "300",
        created_time: new Date(date).toISOString(),
        field_data: [{name:"full_name",values:["Fixture Name"]},{name:"phone_number",values:["01000000000"]}],
      });
    }
    const payload = JSON.parse(init.body);
    if (url.pathname.endsWith("/sm_live_inbox_ingest_v22")) {
      calls.push("inbox");
      return Response.json({ accepted: payload.p_rows.length, duplicates: 0 });
    }
    assert.ok(url.pathname.endsWith("/sm_meta_leads_ingest_v1"));
    calls.push("database");
    let accepted = 0;
    for (const row of payload.p_rows) {
      if (rows.has(row.id)) continue;
      rows.set(row.id,row);
      accepted++;
    }
    return Response.json({ accepted, duplicates: payload.p_rows.length - accepted });
  }
  return {rows, calls, fetcher};
}

test("a signed batch preserves Messenger and stores only genuine configured paid leads idempotently", async () => {
  const {rows, calls, fetcher} = fixture();
  const changes = [change("800"),change("900"),change("700","999")];
  const messaging = [{sender:{id:"400"},recipient:{id:"100"},timestamp:date,message:{mid:"fixture",text:"hi"}}];
  const first = await handle(event(changes,true,messaging), env, fetcher, () => date);
  assert.deepEqual(await first.json(), {accepted:1,duplicates:0,leads:{accepted:1,duplicates:0,skipped:2}});
  const repeat = await handle(event(changes), env, fetcher, () => date);
  assert.equal((await repeat.json()).leads.duplicates,1);
  assert.deepEqual([...rows.keys()],["800"]);
  assert.equal(calls.filter(call=>call==="graph").length,4);
});

test("unsigned, disabled and failed Graph stages do not report a stored lead", async () => {
  const noFetch = () => {throw Error("unexpected network");};
  assert.equal((await handle(event([change("800")],false),env,noFetch)).status,401);
  const disabled = key => key==="SM_LIVE_LEADGEN_ENABLED" ? "false" : env(key);
  assert.equal((await handle(event([change("800")]),disabled,noFetch)).status,503);
  assert.equal((await handle(event([change("800")]),env,async()=>new Response(null,{status:403}))).status,503);
});

test("backfill is service-only and excludes Meta testing-tool leads", async () => {
  const {rows, fetcher} = fixture();
  const request = token => new Request(origin + "/leadgen-backfill", {
    method:"POST", headers:{Authorization:"Bearer "+token}, body:JSON.stringify({lead_ids:["800","900"]}),
  });
  assert.equal((await handle(request("wrong"),env,fetcher)).status,401);
  assert.deepEqual(await (await handle(request("test-service-role"),env,fetcher)).json(),{accepted:1,duplicates:0,skipped:1});
  assert.deepEqual([...rows.keys()],["800"]);
});
