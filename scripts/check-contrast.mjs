#!/usr/bin/env node
/**
 * Check declared opaque sRGB/HSL token pairs against WCAG contrast minimums.
 * Reads client/src/index.css :root and .dark blocks.
 */
import fs from "node:fs";
import path from "node:path";

const CSS_PATH = path.resolve("client/src/index.css");
const AA_NORMAL = 4.5;

const TEXT_PAIRS = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["accent-foreground", "accent"],
  ["destructive-foreground", "destructive"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-primary-foreground", "sidebar-primary"],
  ["sidebar-accent-foreground", "sidebar-accent"],
];

function parseBlock(css, selector) {
  const escaped = selector.replace(".", "\\.");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`));
  if (!match) return {};
  const tokens = {};
  for (const line of match[1].split("\n")) {
    const token = line.match(/--([a-z0-9-]+):\s*([^;]+);/i);
    if (!token) continue;
    tokens[token[1]] = token[2].trim();
  }
  return tokens;
}

function parseHsl(value) {
  const parts = value.split(/\s+/).map((part) => Number.parseFloat(part));
  if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) return null;
  return { h: parts[0], s: parts[1], l: parts[2] };
}

function hslToRgb({ h, s, l }) {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
  };
  return [f(0), f(8), f(4)].map((channel) => Math.round(channel * 255));
}

function relativeLuminance([r, g, b]) {
  const toLinear = (channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(rgbA, rgbB) {
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

function checkTheme(name, tokens) {
  const failures = [];
  for (const [fgName, bgName] of TEXT_PAIRS) {
    const fg = parseHsl(tokens[fgName] || "");
    const bg = parseHsl(tokens[bgName] || "");
    if (!fg || !bg) {
      failures.push(`${name}: missing opaque HSL tokens --${fgName} / --${bgName}`);
      continue;
    }
    const ratio = contrastRatio(hslToRgb(fg), hslToRgb(bg));
    const label = `${name}: --${fgName} on --${bgName} = ${ratio.toFixed(2)}:1`;
    if (ratio + 1e-6 < AA_NORMAL) {
      failures.push(`${label} (needs ${AA_NORMAL}:1)`);
    } else {
      console.log(`ok  ${label}`);
    }
  }
  return failures;
}

if (!fs.existsSync(CSS_PATH)) {
  console.error(`Missing ${CSS_PATH}`);
  process.exit(1);
}

const css = fs.readFileSync(CSS_PATH, "utf8");
const failures = [
  ...checkTheme("light", parseBlock(css, ":root")),
  ...checkTheme("dark", parseBlock(css, ".dark")),
];

if (failures.length > 0) {
  console.error("Contrast check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("contrast ok");
