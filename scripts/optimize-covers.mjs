#!/usr/bin/env node
// Writes a lighter WebP copy next to each local article cover, for display on pages.
// Runs before `next build` (npm "prebuild"). Git ignores
// *.cover.webp only: the Notion sync can save an original .webp that must be committed. Pages pick them
// up through lib/cover-image.ts. An up-to-date copy is skipped, so reruns are fast.
// Exits 1 if a cover is missing or cannot be converted.

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, 'public');
const MAX_WIDTH = 1600; // the article page shows covers at 900 CSS px at most
const QUALITY = 78;
const PARALLEL = 4;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

const covers = new Set();
for (const file of walk(path.join(ROOT, 'content')).filter((f) => f.endsWith('.mdx'))) {
  const src = fs.readFileSync(file, 'utf8').match(/^coverImage:\s*["']?(\/[^"'\r\n]+?\.(?:png|jpe?g))["']?\s*$/im)?.[1];
  if (src) covers.add(src);
}

const failures = [];
let written = 0;
let before = 0;
let after = 0;

async function convert(src) {
  const input = path.join(PUBLIC, src);
  const output = input.replace(/\.[^.]+$/, '.cover.webp');
  if (!path.resolve(input).startsWith(PUBLIC + path.sep)) throw new Error('path is outside public/');
  const stat = fs.statSync(input);
  if (!fs.existsSync(output) || fs.statSync(output).mtimeMs < stat.mtimeMs) {
    // Write to a temporary name first, so a stopped run leaves no half-written copy.
    const tmp = `${output}.tmp`;
    await sharp(input).resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(tmp);
    fs.renameSync(tmp, output);
    written++;
  }
  before += stat.size;
  after += fs.statSync(output).size;
}

const queue = [...covers];
await Promise.all(Array.from({ length: PARALLEL }, async () => {
  for (let src = queue.shift(); src; src = queue.shift()) {
    try {
      await convert(src);
    } catch (err) {
      failures.push(`${src}: ${err.message}`);
    }
  }
}));

const mb = (n) => (n / 1024 / 1024).toFixed(1);
console.log(`covers: ${covers.size} found, ${written} converted, ${mb(before)} MB -> ${mb(after)} MB`);
if (failures.length) {
  console.error(`covers: FAILED (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
