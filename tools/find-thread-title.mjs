import fs from "node:fs";
import path from "node:path";

const dir = "C:/Users/kot/AppData/Local/Programs/Cloudroom/resources/app/node_modules/room-runtime/app/dist/assets";
const needles = ["Thread ${", "`Thread ", "Thread '+", "\"Thread \""];
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".js"))) {
  const text = fs.readFileSync(path.join(dir, file), "utf8");
  for (const needle of needles) {
    let index = -1;
    let count = 0;
    while ((index = text.indexOf(needle, index + 1)) >= 0 && count < 3) {
      count += 1;
      console.log(`--- ${file} [${needle}]`);
      console.log(text.slice(Math.max(0, index - 140), index + 160).replace(/\n/g, " "));
    }
  }
}
