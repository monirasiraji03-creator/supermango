import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
const output = new URL("./dist/", import.meta.url);
const crmOrigin = new URL(process.env.SM_CRM_STAGING_ORIGIN);
if (crmOrigin.protocol !== "https:" || crmOrigin.href !== crmOrigin.origin + "/") {
  throw new Error("SM_CRM_STAGING_ORIGIN must be an HTTPS origin.");
}

const shop = await readFile(new URL("shop.html", root), "utf8");
const website = shop.replaceAll(
  /href="\/(commerce-crm|commerce-lab)\.html"/g,
  (_, page) => `href="${crmOrigin.origin}/${page}.html"`,
);

await rm(output, { recursive: true, force: true });
await mkdir(output);
await Promise.all([
  writeFile(new URL("index.html", output), website),
  writeFile(new URL("shop.html", output), website),
  cp(new URL("assets/", root), new URL("assets/", output), { recursive: true }),
]);
