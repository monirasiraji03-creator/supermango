import { mkdir, copyFile, cp, rm } from "node:fs/promises";

const out = new URL("./public/assets/", import.meta.url);
await rm(new URL("./public/", import.meta.url), { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of ["sm-hero-original-v15.webp", "sm-brand-emblem-v12.webp"]) {
  await copyFile(new URL("../../assets/" + name, import.meta.url), new URL(name, out));
}
await cp(new URL("../../assets/mango-varieties/", import.meta.url), new URL("mango-varieties/", out), { recursive: true });
