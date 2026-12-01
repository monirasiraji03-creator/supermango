import { copyFile, mkdir, rm } from "node:fs/promises";

const output = new URL("./dist/", import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(output);
await copyFile(new URL("../../index.html", import.meta.url), new URL("index.html", output));
