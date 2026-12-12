// Merges ru.add*.json into strings/ru.json (sorted). Keys that differ from an
// existing key only by case go to strings/ru.case.json: PowerShell's
// ConvertFrom-Json rejects such pairs, and the patch loads both files.
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve("strings");
const main = JSON.parse(fs.readFileSync(path.join(dir, "ru.json"), "utf8"));
const additions = fs.readdirSync(dir)
  .filter((f) => /^ru\.add\d+\.json$/.test(f))
  .sort()
  .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));

const extras = {};
const seen = new Map();
for (const key of Object.keys(main)) seen.set(key.toLowerCase(), key);

let conflicts = 0;
for (const add of additions) {
  for (const [key, value] of Object.entries(add)) {
    const lower = key.toLowerCase();
    if (key in main || key in extras) continue;
    const existing = seen.get(lower);
    if (existing !== undefined) {
      const current = main[existing] ?? extras[existing];
      if (current !== value) conflicts += 1;
      extras[key] = current;
      continue;
    }
    main[key] = value;
    seen.set(lower, key);
  }
}

const sorted = {};
for (const key of Object.keys(main).sort((a, b) => a.localeCompare(b, "en"))) sorted[key] = main[key];
const sortedExtras = {};
for (const key of Object.keys(extras).sort((a, b) => a.localeCompare(b, "en"))) sortedExtras[key] = extras[key];

fs.writeFileSync(path.join(dir, "ru.json"), JSON.stringify(sorted, null, 2) + "\n", "utf8");
fs.writeFileSync(path.join(dir, "ru.case.json"), JSON.stringify(sortedExtras, null, 2) + "\n", "utf8");
console.log(`keys: ${Object.keys(sorted).length} + case extras: ${Object.keys(sortedExtras).length}`);
console.log(`case variants: ${Object.keys(sortedExtras).join(", ") || "none"}`);
console.log(`value conflicts: ${conflicts}`);
