// Lists UI literals from props and JSX children arrays that are missing from ru.json.
// Usage: node tools/extract-ui2.mjs [--json out.json]
import fs from "node:fs";
import path from "node:path";

const appDir = process.env.CLOUDROOM_APP ?? path.join(process.env.LOCALAPPDATA ?? "", "Programs", "Cloudroom");
const assets = path.join(appDir, "resources", "app", "node_modules", "room-runtime", "app", "dist", "assets");
const dict = JSON.parse(fs.readFileSync(path.resolve("strings/ru.json"), "utf8"));
const known = new Set(Object.keys(dict));
const args = process.argv.slice(2);
const jsonOut = args.indexOf("--json") >= 0 ? args[args.indexOf("--json") + 1] : null;

const props = "children|label|placeholder|title|description|subtitle|heading|emptyText|emptyMessage|successMessage|errorMessage|tooltip|confirmLabel|cancelLabel|actionLabel|aria-label|text|message";
const patterns = [
  new RegExp(`(?:${props})\\s*[:=]\\s*(["'\`])((?:\\\\.|(?!\\1).){1,160}?)\\1`, "g"),
  /children:\s*\[[^\]]{0,300}?`([^`]{2,120})`/g,
  /,\s*`([A-Z][^`]{1,100})`\s*\]/g,
  /\bjsx\)\([^,]+,\{children:`([^`]{2,120})`/g,
];

const clean = /^[A-Za-z0-9 ,.!?%:;'"’…()\-–—/&+*]+$/;
const skip = [/:\/\//, /\$\{/, /\\n/, /=>/, /\.(js|ts|tsx|json|css|md|png|svg)$/, /^(GET|POST|PUT|DELETE|PATCH)$/, /^(Color|color|rgb|hsl)/, /^[A-Z][a-z]+[A-Z]/];

const counts = new Map();
for (const file of fs.readdirSync(assets).filter((f) => f.endsWith(".js"))) {
  const text = fs.readFileSync(path.join(assets, file), "utf8");
  for (const re of patterns) {
    for (const match of text.matchAll(re)) {
      const value = (match[2] ?? match[1]).replace(/\\(["'`])/g, "$1");
      if (value.length < 2 || !clean.test(value)) continue;
      if (skip.some((s) => s.test(value))) continue;
      if (!/[A-Za-z]/.test(value)) continue;
      if (!/\s/.test(value) && value.length > 24) continue;
      if (!/^[A-Z0-9(«"']/.test(value)) continue;
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
}

const missing = [...counts.entries()]
  .filter(([value]) => !known.has(value))
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(missing, null, 2), "utf8");
console.log(`candidates: ${missing.length}`);
for (const [value, count] of missing) console.log(`${String(count).padStart(3)}  ${value}`);
