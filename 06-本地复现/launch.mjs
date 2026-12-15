// Small wrapper for npm start, npm test and npm run build at the repository root.
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../01-工程源码/", import.meta.url));
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error("请安装 Node.js 22.13 或更高版本，推荐 Node.js 24。");
  process.exit(1);
}
const npm = process.env.npm_execpath;
if (!npm) {
  console.error("请在仓库根目录运行 npm start 或 npm test。");
  process.exit(1);
}
function runNpm(...args) {
  const result = spawnSync(process.execPath, [npm, ...args], {
    cwd: project,
    stdio: "inherit",
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", WRANGLER_SEND_METRICS: "false" }
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
if (!["miniflare", "esbuild", "vinext"].every(name =>
    existsSync(join(project, "node_modules", name, "package.json")))) {
  console.log("首次运行，按 01-工程源码/package-lock.json 联网安装依赖。");
  runNpm("ci", "--include=dev", "--include=optional", "--prefer-offline", "--no-audit", "--no-fund");
}
if (process.argv[2] === "--build") runNpm("run", "build");
else await import("./preview-local.mjs");
