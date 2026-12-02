import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { renderPrelaunch } from "./prelaunch.mjs";
import { renderEnglishShop } from "./shop-english.mjs";

const root = new URL("../../", import.meta.url);
const output = new URL("./dist/", import.meta.url);
const prelaunch = renderPrelaunch();
const english = renderPrelaunch("en");

if (process.argv.includes("--prelaunch")) {
  await rm(output, { recursive: true, force: true });
  await mkdir(output);
  await Promise.all([
    writeFile(new URL("index.html", output), prelaunch),
    writeFile(new URL("en.html", output), english),
    cp(new URL("assets/", root), new URL("assets/", output), { recursive: true }),
  ]);
  process.exit(0);
}

const crmOrigin = new URL(process.env.SM_CRM_STAGING_ORIGIN);
if (crmOrigin.protocol !== "https:" || crmOrigin.href !== crmOrigin.origin + "/") {
  throw new Error("SM_CRM_STAGING_ORIGIN must be an HTTPS origin.");
}
const controlOrigin = new URL(process.env.SM_CONTROL_STAGING_ORIGIN);
if (controlOrigin.protocol !== "https:" || controlOrigin.href !== controlOrigin.origin + "/") {
  throw new Error("SM_CONTROL_STAGING_ORIGIN must be an HTTPS origin.");
}

const shop = await readFile(new URL("shop.html", root), "utf8");
const website = shop.replace('href="/">Mission Control', `href="${controlOrigin.origin}/">Mission Control`).replaceAll(
  /href="\/(commerce-crm|commerce-lab)\.html"/g,
  (_, page) => `href="${crmOrigin.origin}/${page}.html"`,
);

await rm(output, { recursive: true, force: true });
await mkdir(output);
await Promise.all([
  writeFile(new URL("index.html", output), prelaunch),
    writeFile(new URL("en.html", output), english),
  writeFile(new URL("shop.html", output), website),
  writeFile(new URL("shop-en.html", output), renderEnglishShop(website)),
  writeFile(new URL("prelaunch.html", output), prelaunch),
  cp(new URL("assets/", root), new URL("assets/", output), { recursive: true }),
]);
