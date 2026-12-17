/** Fails on literal colours in packages/ui source (ESLint covers apps/web). Run from the repo root. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pattern } from "../eslint.colors.mjs";

const root = "packages/ui/src";
const skip = /\.(stories|test)\.tsx?$/;
const regex = new RegExp(pattern);

function* sources(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sources(path);
    else if (/\.tsx?$/.test(entry.name) && !skip.test(entry.name)) yield path;
  }
}

const hits = [];
for (const file of sources(root)) {
  readFileSync(file, "utf8").split("\n").forEach((line, index) => {
    if (regex.test(line)) hits.push(`${file}:${index + 1}: ${line.trim()}`);
  });
}
if (hits.length) {
  console.error(`Literal colours found. Use design tokens.\n${hits.join("\n")}`);
  process.exit(1);
}
console.log("No literal colours in packages/ui.");
