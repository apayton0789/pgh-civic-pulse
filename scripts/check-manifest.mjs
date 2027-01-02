#!/usr/bin/env node
/**
 * Validate web app manifest fields when a manifest is present.
 * Passes when no manifest exists.
 */
import fs from "node:fs";
import path from "node:path";

const CANDIDATES = [
  "client/public/manifest.webmanifest",
  "client/public/manifest.json",
  "client/public/site.webmanifest",
  "manifest.webmanifest",
  "manifest.json",
];

const REQUIRED_FIELDS = ["name", "short_name", "start_url", "display", "icons"];

function findManifest() {
  for (const candidate of CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }

  const publicDir = path.resolve("client/public");
  if (!fs.existsSync(publicDir)) return null;
  const stack = [publicDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (/\.(webmanifest|json)$/i.test(entry.name) && /manifest/i.test(entry.name)) {
        return full;
      }
    }
  }
  return null;
}

const manifestPath = findManifest();
if (!manifestPath) {
  console.log("no manifest");
  process.exit(0);
}

let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
} catch (error) {
  console.error(`Invalid JSON in ${manifestPath}: ${error.message}`);
  process.exit(1);
}

const missing = REQUIRED_FIELDS.filter((field) => manifest[field] == null || manifest[field] === "");
if (missing.length > 0) {
  console.error(`Manifest ${manifestPath} is missing: ${missing.join(", ")}`);
  process.exit(1);
}

if (!Array.isArray(manifest.icons) || manifest.icons.length === 0) {
  console.error(`Manifest ${manifestPath} must declare at least one icon`);
  process.exit(1);
}

for (const [index, icon] of manifest.icons.entries()) {
  if (!icon || typeof icon !== "object" || !icon.src) {
    console.error(`Manifest ${manifestPath} icon ${index} is missing src`);
    process.exit(1);
  }
}

console.log(`manifest ok: ${manifestPath}`);
