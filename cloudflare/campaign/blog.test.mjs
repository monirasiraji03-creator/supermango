import assert from "node:assert/strict";
import { test } from "node:test";
import { access } from "node:fs/promises";
import { handle } from "./worker.mjs";
import { varieties } from "./priority-v3.mjs";
import { varietyGuides } from "./mango-variety-guides.mjs";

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

test("each named Priority Club variety has a distinct, linked, credited and indexable article", async () => {
  const expected = varieties.filter(([key]) => key !== "unsure").map(([, name]) => name);
  assert.deepEqual(varietyGuides.map(guide => guide.cultivar).sort(), expected.sort());
  assert.equal(new Set(varietyGuides.map(guide => guide.slug)).size, expected.length);
  assert.equal(new Set(varietyGuides.map(guide => guide.title)).size, expected.length);
  assert.equal(new Set(varietyGuides.map(guide => guide.description)).size, expected.length);
  const index = await (await request("/blog")).text();
  const calendar = await (await request("/blog/bangladesh-mango-season")).text();
  const sitemap = await (await request("/sitemap.xml")).text();
  for (const guide of varietyGuides) {
    const path = "/blog/" + guide.slug;
    const { image } = guide;
    await access(new URL("../.." + image.path, import.meta.url));
    assert.ok(index.includes('href="' + path + '"'));
    assert.ok(calendar.includes('href="' + path + '"'));
    assert.ok(sitemap.includes("<loc>" + origin + path + "</loc><image:image><image:loc>" + origin + image.path));
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-robots-tag"), null);
    const html = await response.text();
    assert.match(html, /lang="bn-BD"/);
    assert.equal((html.match(/<h1>/g) ?? []).length, 1);
    assert.ok(html.includes('alt="' + image.alt + '"'));
    assert.ok(html.includes(image.licenseUrl));
    assert.ok(html.includes(organicHref));
    const [article, breadcrumb] = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
      .map(match => JSON.parse(match[1]));
    assert.equal(article.mainEntityOfPage, origin + path);
    assert.equal(article.image.url, origin + image.path);
    assert.equal(article.about.name, guide.cultivar);
    assert.ok(article.citation.length >= 3);
    assert.equal(breadcrumb.itemListElement.at(-1).item, origin + path);
  }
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


test("five comparison guides have distinct canonical URLs, citations, index links and CTA", async () => {
  const slugs = ["sweetest-mango-in-bangladesh","mango-sweetness-nutrition-comparison","low-fiber-mango-varieties","bangladesh-mango-season-2027","best-mango-for-family"];
  const index = await (await request("/blog")).text();
  const sitemap = await (await request("/sitemap.xml")).text();
  const variety = await (await request("/blog/haribhanga-mango")).text();
  const calendar = await (await request("/blog/bangladesh-mango-season")).text();
  for (const slug of slugs) {
    const path = "/blog/"+slug;
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-robots-tag"), null);
    const html = await response.text();
    assert.ok(index.includes('href="'+path+'"'));
    assert.ok(variety.includes('href="'+path+'"'));
    assert.ok(calendar.includes('href="'+path+'"'));
    assert.ok(sitemap.includes("<loc>"+origin+path+"</loc>"));
    assert.equal((html.match(/<h1>/g) ?? []).length, 1);
    assert.ok(html.includes('rel="canonical" href="'+origin+path+'"'));
    assert.equal(html.split('href="'+organicHref+'"').length-1,2);
    const [article,breadcrumb] = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m=>JSON.parse(m[1]));
    assert.equal(article["@type"], "BlogPosting");
    assert.equal(article.mainEntityOfPage, origin+path);
    assert.equal(article.datePublished, "2026-12-11");
    assert.ok(article.citation.length>=3);
    assert.equal(breadcrumb.itemListElement.at(-1).item,origin+path);
    assert.ok(html.includes("/blog#varieties"));
  }
  const compare = await (await request("/blog/mango-sweetness-nutrition-comparison")).text();
  for (const guide of varietyGuides) assert.ok(compare.includes('/blog/'+guide.slug));
  const forecast = await (await request("/blog/bangladesh-mango-season-2027")).text();
  assert.ok(forecast.includes("২০২৭-এর ঘোষণা নয়"));
});
