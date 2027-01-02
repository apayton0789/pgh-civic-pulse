#!/usr/bin/env node
/**
 * Scan public static files for leaked agent working notes or internal markers.
 * Usage: node scripts/check-public-text.mjs client/public
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.argv[2] || "client/public");
const EXTENSIONS = new Set([".json", ".md", ".html", ".txt", ".csv"]);

const PATTERNS = [
  { name: "task instructions", regex: /task instructions/i },
  { name: "as an ai", regex: /as an ai\b/i },
  { name: "system prompt", regex: /system prompt/i },
  { name: "[OBS]", regex: /\[OBS\]/ },
  { name: "[INF]", regex: /\[INF\]/ },
  { name: "[REC]", regex: /\[REC\]/ },
  { name: "CONFIDENTIAL marker", regex: /\bCONFIDENTIAL\b/ },
];

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) {
    console.error(`Path not found: ${dir}`);
    process.exit(1);
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, files);
    } else if (EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(full);
    }
  }
  return files;
}

const hits = [];
for (const file of walk(ROOT)) {
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const pattern of PATTERNS) {
      if (pattern.regex.test(line)) {
        hits.push({
          file: path.relative(process.cwd(), file),
          line: index + 1,
          marker: pattern.name,
          excerpt: line.trim().slice(0, 160),
        });
      }
    }
  });
}

if (hits.length > 0) {
  console.error("Leaked agent notes or internal markers found:");
  for (const hit of hits) {
    console.error(`- ${hit.file}:${hit.line} [${hit.marker}] ${hit.excerpt}`);
  }
  process.exit(1);
}

console.log("clean");
