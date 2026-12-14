import fs from "node:fs";

const file = "C:/Users/kot/.gui-cloudroom/pi-bridge-sessions/pi_6073bab1-beca-4886-a869-afcadd1a6601.jsonl";
const lines = fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean);
const out = [];
for (const line of lines) {
  let entry;
  try { entry = JSON.parse(line); } catch { continue; }
  const message = entry.message;
  if (!message || message.role !== "user") continue;
  const text = Array.isArray(message.content)
    ? message.content.map((part) => part.text ?? "").join("")
    : String(message.content ?? "");
  if (text.trim()) out.push(text.trim());
  if (out.length >= 3) break;
}
fs.writeFileSync("C:/Users/kot/AppData/Local/Temp/opencode/thread-first-messages.txt", out.join("\n\n---\n\n"), "utf8");
console.log(`messages: ${out.length}, chars: ${out.join("").length}`);
