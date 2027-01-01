#!/usr/bin/env node
// Moves article images from public/assets/ to Cloudflare R2 (settings: lib/image-host.json).
//
//   npm run images:upload             list what would move, change nothing
//   npm run images:upload -- --write  upload, compare, change the MDX links, delete the local files
//   npm run images:check              every hosted article image, and the WebP copy of each cover, loads
//
// MDX links and local files change only after every upload has the same bytes as the local file.
// So a stopped run is safe to start again. A hosted file is never replaced, because browsers
// cache it for a year: give a changed image a new file name.
// --write needs `npx wrangler login`.

import { createHash } from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const { baseUrl, bucket, articlePrefix } = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib/image-host.json'), 'utf8'));
const HOSTED = `${baseUrl}/${articlePrefix}/`;
const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const PARALLEL = 6;
const FETCH_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 120_000;

const mode = process.argv.slice(2);
const unknown = mode.filter((a) => a !== '--write' && a !== '--check');
if (unknown.length || mode.length > 1) {
  console.error(`images: use one of --write or --check. Got: ${mode.join(' ')}`);
  process.exit(1);
}

const LOCAL_REF = /(?<=["'(\s])\/assets\/([\w./-]+\.(?:png|jpe?g|webp))(?=["')\s])/gi;
const COVER_LINE = /^coverImage:\s*["']?([^"'\r\n]+?)["']?\s*$/m;
const webpCopy = (name) => (/\.(?:png|jpe?g)$/i.test(name) ? name.replace(/\.[^.]+$/, '.cover.webp') : null);
const sha = (buffer) => createHash('sha256').update(buffer).digest('hex');

const articles = fs.readdirSync(path.join(ROOT, 'content'), { recursive: true })
  .filter((f) => f.endsWith('.mdx'))
  .map((f) => {
    const file = path.join(ROOT, 'content', f);
    return { file, text: fs.readFileSync(file, 'utf8') };
  });

async function inParallel(items, work) {
  const queue = [...items];
  const failures = [];
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
      try {
        await work(item);
      } catch (err) {
        failures.push(`${item}: ${err.stderr?.trim() || err.message}`);
      }
    }
  }));
  return failures;
}

function stopOn(failures, what) {
  if (!failures.length) return;
  console.error(`images: ${what} (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

/** Hosted bytes, or null when the file is not there. The query skips a cached 404. */
async function readHosted(name) {
  const res = await fetch(`${HOSTED}${name}?check=${Date.now()}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function check() {
  const names = new Set();
  for (const { text } of articles) {
    for (const part of text.split(HOSTED).slice(1)) names.add(part.match(/^[\w./-]+/)[0]);
    const cover = text.match(COVER_LINE)?.[1];
    if (cover?.startsWith(HOSTED)) names.add(webpCopy(cover.slice(HOSTED.length)) ?? cover.slice(HOSTED.length));
  }
  stopOn(await inParallel(names, async (name) => {
    const res = await fetch(HOSTED + name, { method: 'HEAD', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    const type = res.headers.get('content-type');
    if (!res.ok || !type?.startsWith('image/')) throw new Error(`HTTP ${res.status}, type ${type}`);
  }), 'hosted images do not load');
  console.log(`images: ${names.size} hosted files load`);
}

async function upload(write) {
  const originals = new Set();
  const copies = new Set();
  for (const { text } of articles) {
    for (const [, name] of text.matchAll(LOCAL_REF)) originals.add(name);
    const cover = text.match(COVER_LINE)?.[1];
    if (cover?.startsWith('/assets/') && webpCopy(cover)) copies.add(webpCopy(cover.slice('/assets/'.length)));
  }
  const local = (name) => path.join(PUBLIC, 'assets', name);
  stopOn([...originals].filter((n) => !local(n).startsWith(path.join(PUBLIC, 'assets') + path.sep) || !fs.existsSync(local(n))),
    'files are missing in public/assets');

  console.log(`images: ${originals.size} local images and ${copies.size} WebP copies to move to ${HOSTED}`);
  if (!originals.size) return;
  if (!write) {
    for (const name of [...originals].sort()) console.log(`  ${name}`);
    console.log('images: nothing changed. Add --write to move them.');
    return;
  }

  execFileSync(process.execPath, [path.join(ROOT, 'scripts/optimize-covers.mjs')], { cwd: ROOT, stdio: 'inherit' });

  let uploaded = 0;
  stopOn(await inParallel([...originals, ...copies], async (name) => {
    const bytes = fs.readFileSync(local(name));
    const before = await readHosted(name);
    if (before) {
      if (sha(before) === sha(bytes)) return;
      throw new Error('another image already has this name on R2. Rename the local file.');
    }
    await run(path.join(ROOT, 'node_modules/.bin/wrangler'), [
      'r2', 'object', 'put', `${bucket}/${articlePrefix}/${name}`, '--remote', '--file', local(name),
      '--content-type', TYPES[path.extname(name).toLowerCase()],
      '--cache-control', 'public, max-age=31536000, immutable',
    ], { cwd: ROOT, timeout: UPLOAD_TIMEOUT_MS });
    const after = await readHosted(name);
    if (!after || sha(after) !== sha(bytes)) throw new Error('the hosted file differs from the local file');
    uploaded++;
  }), 'upload failed, MDX links and local files are unchanged');
  console.log(`images: ${uploaded} uploaded, ${originals.size + copies.size - uploaded} already there, all match`);

  let changed = 0;
  for (const { file, text } of articles) {
    const next = text.replace(LOCAL_REF, (_, name) => HOSTED + name);
    if (next === text) continue;
    fs.writeFileSync(file, next);
    changed++;
  }
  for (const name of [...originals, ...copies]) fs.rmSync(local(name), { force: true });
  for (const dir of new Set([...originals].map((n) => path.dirname(local(n))))) {
    if (fs.existsSync(dir) && !fs.readdirSync(dir).length) fs.rmdirSync(dir);
  }
  console.log(`images: links changed in ${changed} articles, local files deleted`);
}

await (mode[0] === '--check' ? check() : upload(mode[0] === '--write'));
