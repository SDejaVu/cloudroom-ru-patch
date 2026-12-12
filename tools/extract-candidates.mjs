// Lists UI-looking string literals missing from strings/ru.json (props and JSX text).
// Usage: node tools/extract-candidates.mjs [--json out.json]
import fs from "node:fs";
import path from "node:path";

const appDir = process.env.CLOUDROOM_APP ?? path.join(process.env.LOCALAPPDATA ?? "", "Programs", "Cloudroom");
const assets = path.join(appDir, "resources", "app", "node_modules", "room-runtime", "app", "dist", "assets");
const dict = JSON.parse(fs.readFileSync(path.resolve("strings/ru.json"), "utf8"));
const known = new Set(Object.keys(dict));
const args = process.argv.slice(2);
const jsonOut = args.indexOf("--json") >= 0 ? args[args.indexOf("--json") + 1] : null;

const literal = /(["'`])((?:\\[\s\S]|(?!\1)[^\\]){2,180}?)\1/g;
const charset = /^[A-Za-z0-9 ,.!?%:;'"’…()\-–—/&+*]+$/;
const cssWord = /^(flex|grid|size|min|max|text|bg|border|rounded|inline|items|justify|gap|p|m|w|h|font|leading|tracking|overflow|truncate|shrink|grow|animate|absolute|relative|fixed|sticky|z|top|bottom|left|right|opacity|shadow|ring|space|divide|col|row|self|place|order|aspect|object|select|cursor|pointer|transition|duration|ease|delay|transform|translate|rotate|scale|skew|origin|fill|stroke|sr|prose|dark|hover|focus|active|disabled|group|peer|container|mx|my|px|py|pt|pb|pl|pr|mt|mb|ml|mr|inset|basis|content|table|caption|break|whitespace|indent|align|list|decoration|underline|uppercase|lowercase|capitalize|italic|antialiased|backdrop|blur|drop|filter|isolation|mix|brightness|contrast|grayscale|invert|sepia|saturate|hue|w|h|relative|duration|ease|font|mono|sans|serif|none|auto|full|screen|hidden|block|contents|flow|visible|invisible|collapse|static|inherit|initial|unset)$/;
const knownScope = /\.(cpp|c|js|ts|css|html|php|rb|go|rs|py|java|kt|swift|sh|bash|json|yaml|yml|md|sql|xml|vue|svelte)\b|^(comment|string|keyword|storage|support|entity|punctuation|meta|markup|variable|constant|source|text|keyword)\b/;

const counts = new Map();
for (const file of fs.readdirSync(assets).filter((f) => f.endsWith(".js"))) {
  const text = fs.readFileSync(path.join(assets, file), "utf8");
  for (const match of text.matchAll(literal)) {
    const value = match[2];
    if (value.length < 2 || value.length > 160) continue;
    if (!charset.test(value)) continue;
    if (!/^[A-Z0-9«"']/.test(value)) continue;
    if (!/[a-z]/.test(value)) continue;
    if (!/[A-Za-z]/.test(value)) continue;
    if (!/\s/.test(value) && value.length > 22) continue;
    if (/:$/.test(value) && value.length < 4) continue;
    if (knownScope.test(value)) continue;
    const words = value.toLowerCase().replace(/[^a-z ]/g, " ").trim().split(/\s+/);
    if (words.length >= 2 && words.every((w) => cssWord.test(w))) continue;
    if (words.some((w) => w.length > 24)) continue;
    if (/^(color|rgba?|hsla?|var)\(/i.test(value)) continue;
    if (/\b(px|rem|em|vh|vw|fr)\b|%\)/.test(value)) continue;
    if (/^[A-Z][a-z]+[A-Z]/.test(value)) continue;
    if (/^(Open|New|Add|Edit|View|Close|Show|Hide|Set|Get|Load|Save|Copy|Move|Delete|Remove|Run|Stop|Start|Send|Retry|Reload|Back|Next|Previous|Search|Pick|Choose|Select|Cancel|Confirm|Create|Update|Install|Enable|Disable|Toggle|Switch|Sign|Use|Try|Read|Write|Go|Jump|Skip|Reset|Clear|Apply|Dismiss|Archive|Pin|Unpin|Rename|Fork|Merge|Rebase|Squash|Mark|Accept|Turn|Let|Keep|Take|Bring|Make|Call|Tell|Find|Watch|Check)\b/.test(value)) { /* keep, UI verb */ }
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
}

const missing = [...counts.entries()]
  .filter(([value]) => !known.has(value))
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(missing, null, 2), "utf8");
console.log(`candidates: ${missing.length}`);
for (const [value, count] of missing) console.log(`${String(count).padStart(3)}  ${value}`);
