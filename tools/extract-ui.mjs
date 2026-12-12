// Lists UI-copy literals (children/label/title/placeholder/message props) missing from strings/ru.json.
// Usage: node tools/extract-ui.mjs [--json out.json] [--all]
import fs from "node:fs";
import path from "node:path";

const appDir = process.env.CLOUDROOM_APP ?? path.join(process.env.LOCALAPPDATA ?? "", "Programs", "Cloudroom");
const assets = path.join(appDir, "resources", "app", "node_modules", "room-runtime", "app", "dist", "assets");
const dict = JSON.parse(fs.readFileSync(path.resolve("strings/ru.json"), "utf8"));
const known = new Set(Object.keys(dict));

const args = process.argv.slice(2);
const includeSingle = args.includes("--all");
const jsonOut = args.indexOf("--json") >= 0 ? args[args.indexOf("--json") + 1] : null;

const props = "children|label|placeholder|title|description|subtitle|heading|emptyText|emptyMessage|successMessage|errorMessage|tooltip|confirmLabel|cancelLabel|actionLabel|aria-label";
const re = new RegExp(`(?:${props})\\s*:\\s*(["'\`])((?:\\\\.|(?!\\1).){1,160}?)\\1`, "g");
const props2 = new RegExp(`(?:${props})\\s*=\\s*(["'\`])((?:\\\\.|(?!\\1).){1,160}?)\\1`, "g");

const clean = /^[A-Za-z0-9 ,.!?%:;'"’…()\-–—/&+*]+$/;
const skip = [/:\/\//, /\$\{/, /\\n/, /=>/, /\.(js|ts|tsx|json|css|md|png|svg)$/, /^(GET|POST|PUT|DELETE|PATCH)$/];

const counts = new Map();
for (const file of fs.readdirSync(assets).filter((f) => f.endsWith(".js"))) {
  const text = fs.readFileSync(path.join(assets, file), "utf8");
  for (const re2 of [re, props2]) {
    for (const match of text.matchAll(re2)) {
      const value = match[2].replace(/\\(["'`])/g, "$1");
      if (value.length < 2 || !clean.test(value)) continue;
      if (skip.some((s) => s.test(value))) continue;
      if (!/[A-Za-z]/.test(value)) continue;
      if (!includeSingle && !/\s/.test(value.trim())) continue;
      if (!/^[A-Z0-9(«"']/.test(value.trim()) && !/\s/.test(value.trim())) continue;
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
}

const missing = [...counts.entries()]
  .filter(([value]) => !known.has(value))
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(missing, null, 2), "utf8");
console.log(`dictionary keys: ${known.size}`);
console.log(`missing UI phrases: ${missing.length}`);
for (const [value, count] of missing) console.log(`${String(count).padStart(4)}  ${value}`);
