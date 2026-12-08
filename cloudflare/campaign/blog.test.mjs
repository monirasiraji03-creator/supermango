import assert from "node:assert/strict";
import { test } from "node:test";
import { handle } from "./worker.mjs";

const origin = "https://supermangobd.com";
const organicPath = "/?ref=SM-DEC-07&utm_source=chatgpt.com#priority";
const organicHref = origin + organicPath.replace("&", "&amp;");
const preview = "https://super-mango-campaign.minhazsiraji.workers.dev";
const env = {
  SM_CAMPAIGN_ALLOWED_HOSTS: new URL(origin).hostname + "," + new URL(preview).hostname,
  SM_CAMPAIGN_CANONICAL_ORIGIN: origin,
  CAMPAIGN_OPEN: "true",
  WORKER_KEY: "a".repeat(64),
  TURNSTILE_SECRET: "fixture-only-secret",
};
const request = (path, environment = env, method = "GET", host = origin) =>
  handle(new Request(host + path, { method }), environment, () => { throw Error("unexpected network"); });

test("blog and both articles are linked, server-rendered and canonically listed", async () => {
  const home = await (await request("/")).text();
  const sitemap = await (await request("/sitemap.xml")).text();
  const index = await (await request("/blog")).text();
  assert.match(home, /href="\/blog"/);
  assert.match(index, /lang="bn-BD"/);
  assert.ok(index.includes(organicHref));
  assert.ok(sitemap.includes("<loc>" + origin + "/blog</loc>"));
  for (const slug of ["bangladesh-mango-season", "mishti-kacha-am-o-paka-am"]) {
    const path = "/blog/" + slug;
    const response = await request(path + "?utm_source=test", env, "GET", preview);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<article>.*<h1>/);
    assert.ok(html.includes('rel="canonical" href="' + origin + path + '"'));
    assert.equal(html.split('href="' + organicHref + '"').length - 1, 2);
    assert.match(html, /<\/h1><a class="priority-cta priority-cta--intro"/);
    assert.match(html, /@media\(prefers-reduced-motion:no-preference\)/);
    assert.ok(sitemap.includes("<loc>" + origin + path + "</loc>"));
    assert.ok(index.includes('href="' + path + '"'));
    const structured = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
    assert.equal(structured["@type"], "BlogPosting");
    assert.equal(structured.mainEntityOfPage, origin + path);
  }
});

test("blog redirects known trailing slashes and preserves closed registration and genuine 404s", async () => {
  const alias = await request("/blog/?ref=example");
  assert.equal(alias.status, 308);
  assert.equal(alias.headers.get("Location"), origin + "/blog?ref=example");
  const closed = await request("/blog", { ...env, CAMPAIGN_OPEN: "false" });
  assert.doesNotMatch(await closed.text(), /utm_source=chatgpt\.com/);
  const head = await request("/blog", env, "HEAD");
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal((await request("/blog/missing/")).status, 404);
  assert.equal((await request("/blog", env, "POST")).status, 404);
});


test("organic tracking reaches the join RPC in its accepted source format", async () => {
  const landing = await (await request(organicPath)).text();
  assert.match(landing, /name="source" value="chatgpt"/);
  assert.match(landing, /name="campaign" value="SM-DEC-07"/);
  const body = new URLSearchParams({
    phone: "01700000000", pack_kg: "5", consent: "yes", source: "chatgpt.com",
    campaign: "SM-DEC-07", "cf-turnstile-response": "fixture",
  }).toString();
  const req = new Request(origin + "/join", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded",
      "Content-Length": String(body.length), "CF-Connecting-IP": "192.0.2.1" },
    body,
  });
  let payload;
  const result = await handle(req, env, async (url, options) => {
    if (String(url).includes("siteverify")) {
      return Response.json({ success: true, hostname: new URL(origin).hostname, action: "sm_waitlist" });
    }
    payload = JSON.parse(options.body).payload;
    return Response.json({ ok: true, new_registration: true });
  });
  assert.equal(result.status, 200);
  assert.equal(payload.source, "chatgpt");
  assert.equal(payload.campaign, "SM-DEC-07");
});
