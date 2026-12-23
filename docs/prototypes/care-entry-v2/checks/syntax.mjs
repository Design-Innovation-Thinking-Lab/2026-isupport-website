// index.html 內嵌的程式語法檢查（node --check）。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { html } from "./lib.mjs";

const m = html.match(/<script>([\s\S]*)<\/script>/);
const f = path.join(os.tmpdir(), "care-entry-v2-inline.js");
fs.writeFileSync(f, m[1], "utf8");
const r = spawnSync(process.execPath, ["--check", f], { encoding: "utf8" });
console.log(r.status === 0 ? "PASS node --check OK" : "FAIL " + r.stderr);
console.log(r.status === 0 ? "ALL PASS" : "FAILS 1");
process.exit(r.status === 0 ? 0 : 1);
