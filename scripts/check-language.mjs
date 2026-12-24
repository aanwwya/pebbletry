import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = process.cwd();
const targets = ["app/src", "app/app", "engine/app"];
const extensions = new Set([".ts", ".tsx", ".py"]);
const banned = [
  ["flashcard", /\bflash\s*cards?\b/i],
  ["quiz", /\bquiz(zes)?\b/i],
  ["Yap Room", /\byap\s*room\b/i],
  ["spaced repetition", /\bspaced\s*repetition\b/i],
  ["mascot", /\bmascot\b/i],
  ["cat sticker", /\bcat\s*stickers?\b/i],
  ["meme", /\bmemes?\b/i],
  ["yapping", /\byapping\b/i],
  ["progress", /\bprogress\b/i],
  ["streak", /\bstreaks?\b/i],
  ["mastery", /\bmastery\b/i],
  ["due card", /\bdue\s+cards?\b/i],
  ["review", /\breview(s|ed|ing)?\b/i],
  ["SRS", /\b(fsrs|srs)\b/i],
  ["podcast", /\bpodcasts?\b/i],
  ["audio lesson", /\baudio\s+lessons?\b/i],
  ["student", /\bstudents?\b/i],
  ["customer", /\bcustomers?\b/i],
  ["north star", /\bnorth\s*star\b/i],
  ["KPI", /\bkpis?\b/i],
  ["analytics", /\banalytics\b/i]
];

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...walk(full));
    } else if (extensions.has(entry.slice(entry.lastIndexOf(".")))) {
      out.push(full);
    }
  }
  return out;
}

const failures = [];
for (const target of targets) {
  let files = [];
  try {
    files = walk(join(root, target));
  } catch {
    continue;
  }
  for (const file of files) {
    const rel = relative(root, file).split(sep).join("/");
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, index) => {
      for (const [label, pattern] of banned) {
        if (pattern.test(line)) {
          failures.push(`${rel}:${index + 1} uses "${label}"`);
        }
      }
    });
  }
}

if (failures.length > 0) {
  console.error("Language check failed:\n" + failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}

console.log("Language check passed.");
