import { execFileSync, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const campaign = fileURLToPath(new URL("./", import.meta.url));
const origin = "https://github.com/monirasiraji03-creator/supermango.git";
const branchRef = "refs/heads/sm12/mango-variety-guides";
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

const commit = git("rev-parse", "HEAD");
const approvedCommit = git("ls-remote", "--exit-code", origin, branchRef).split(/\s+/)[0];
if (commit !== approvedCommit || git("status", "--porcelain", "--untracked-files=all")) {
  throw new Error("Production requires a clean checkout of the current campaign branch tip.");
}

execFileSync(process.execPath, ["--test", "cloudflare/campaign/*.test.mjs", "commerce-foundation/*.test.mjs"], {
  cwd: root,
  stdio: "inherit",
});
execFileSync(process.execPath, ["build.mjs"], { cwd: campaign, stdio: "inherit" });

if (process.argv.includes("--check")) process.exit(0);

execSync(`npx wrangler deploy --message "Campaign production ${commit}"`, {
  cwd: campaign,
  stdio: "inherit",
});
