import { mkdir, readFile, rm, writeFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
const output = new URL("./dist/", import.meta.url);
const websiteOrigin = new URL(process.env.SM_WEBSITE_STAGING_ORIGIN);
if (websiteOrigin.protocol !== "https:" || websiteOrigin.href !== websiteOrigin.origin + "/") {
  throw new Error("SM_WEBSITE_STAGING_ORIGIN must be an HTTPS origin.");
}
const controlOrigin = new URL(process.env.SM_CONTROL_STAGING_ORIGIN);
if (controlOrigin.protocol !== "https:" || controlOrigin.href !== controlOrigin.origin + "/") {
  throw new Error("SM_CONTROL_STAGING_ORIGIN must be an HTTPS origin.");
}

const pages = ["commerce-crm.html", "commerce-lab.html", "integration-lab.html"];
await rm(output, { recursive: true, force: true });
await mkdir(output);
await Promise.all(pages.map(async (name) => {
  const source = await readFile(new URL(name, root), "utf8");
  const page = source.replace('href="/">Mission Control', `href="${controlOrigin.origin}/">Mission Control`).replaceAll('href="/shop.html"', `href="${websiteOrigin.origin}/shop.html"`);
  await writeFile(new URL(name, output), page);
  if (name === "commerce-crm.html") {
    await writeFile(new URL("index.html", output), page);
  }
}));
