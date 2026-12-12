import fs from "node:fs";

const file = "C:/Users/kot/AppData/Local/Programs/Cloudroom/resources/app/node_modules/room-runtime/server/dist/builtin-plugins/automations/dist/server.js";
const text = fs.readFileSync(file, "utf8");
const anchor = text.indexOf('name: "Side effects review"');
const start = text.lastIndexOf("= [", anchor);
const end = text.indexOf("\n];", anchor);
const array = text.slice(start, end);
const entries = array.split(/\n  \{\n/).slice(1);
for (const entry of entries) {
  const id = /id: "([^"]+)"/.exec(entry)?.[1];
  const name = /name: "([^"]+)"/.exec(entry)?.[1];
  const desc = /description: "([^"]+)"/.exec(entry)?.[1];
  const cat = /category: "([^"]+)"/.exec(entry)?.[1];
  if (name) console.log(`${id}\t${cat}\t${name}\t${desc}`);
}
