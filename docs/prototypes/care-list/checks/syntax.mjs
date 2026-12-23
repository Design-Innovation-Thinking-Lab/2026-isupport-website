// 把 index.html 的 script 取出來，用 node --check 檢查語法
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { file } from "./lib.mjs";

import os from "node:os";
const SP = os.tmpdir() + "/";
const html = fs.readFileSync(file, "utf8");
const s = html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>"));
fs.writeFileSync(SP + "extracted.js", s, "utf8");
const r = spawnSync("node", ["--check", SP + "extracted.js"], { encoding: "utf8" });
console.log(r.status === 0 ? "node --check OK" : "node --check FAIL\n" + r.stderr);
process.exit(r.status);
