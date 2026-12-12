// Lists renderer string literals that are not in strings/ru.json yet.
// Usage: node tools/extract-missing.mjs [--all] [--json out.json]
import fs from "node:fs";
import path from "node:path";

const appDir = process.env.CLOUDROOM_APP ?? path.join(process.env.LOCALAPPDATA ?? "", "Programs", "Cloudroom");
const assets = path.join(appDir, "resources", "app", "node_modules", "room-runtime", "app", "dist", "assets");
const dictPath = path.resolve("strings/ru.json");
const dict = JSON.parse(fs.readFileSync(dictPath, "utf8"));
const known = new Set(Object.keys(dict));

const args = process.argv.slice(2);
const includeSingleWords = args.includes("--all");
const jsonOut = args.indexOf("--json") >= 0 ? args[args.indexOf("--json") + 1] : null;

const literal = /(["'`])((?:\\[\s\S]|(?!\1)[^\\]){2,160}?)\1/g;
const skip = [
  /:\/\//, /\\n/, /\\t/, /=>/, /[{}<>]/, /;\s*$/, /^\s*$/, /\$\{/, /^[a-z0-9-]+$/,
  /\.(js|ts|tsx|jsx|json|css|html|svg|png|md|mjs|cjs)$/, /^(https?|data|file|blob):/,
  /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/, /\b(px|rem|vh|vw|rgba?|hsla?)\(/,
  /^[-_a-zA-Z0-9]+$/, /^[A-Z_0-9]{2,}$/, /^[a-z]+[A-Z][a-zA-Z]+$/, /^[a-z]+_[a-z_]+$/,
  /^\.?[a-z-]+(\s+[a-z-]+)*$/, // css class lists and lowercase code
  /\b(className|aria-|data-|on[A-Z])/,
];

const counts = new Map();
for (const file of fs.readdirSync(assets).filter((f) => f.endsWith(".js"))) {
  const text = fs.readFileSync(path.join(assets, file), "utf8");
  for (const match of text.matchAll(literal)) {
    let value = match[2];
    if (skip.some((re) => re.test(value))) continue;
    if (!/[A-Za-z]/.test(value)) continue;
    if (!includeSingleWords && !/\s/.test(value.trim())) continue;
    if (!/^[A-Za-z0-9 ,.!?%:;'"’…()\-–—/&+*]+$/.test(value)) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
}

const missing = [...counts.entries()]
  .filter(([value]) => !known.has(value))
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(missing, null, 2), "utf8");
console.log(`assets: ${fs.readdirSync(assets).filter((f) => f.endsWith(".js")).length} files`);
console.log(`dictionary keys: ${known.size}`);
console.log(`missing phrases: ${missing.length}`);
for (const [value, count] of missing.slice(0, 400)) console.log(`${String(count).padStart(4)}  ${value}`);
