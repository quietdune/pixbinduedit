#!/usr/bin/env node
/* Stamp every HTML page with the build id and a cache-bust URL, and write
   assets/version.json — the one file assets/build-watch.js reads.

   The build id is <package version>-<7-character git SHA>; BUILD_COMMIT can
   override the SHA in CI. Run `npm run stamp` before a release commit. */
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
const version = String(pkg.version || '').trim();
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid package version: ' + version);

let commit = String(process.env.BUILD_COMMIT || '').trim();
if (!commit) {
  try {
    commit = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
  } catch (err) {
    commit = 'local';
  }
}
const build = version + '-' + commit;
const built = new Date().toISOString();
const excluded = new Set(['.git', 'node_modules']);

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (excluded.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else if (entry.isFile() && entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

/* <meta name="pbd-build" content="<build>"> in <head>, replacing an earlier stamp. */
function stampMeta(html) {
  const tag = '<meta name="pbd-build" content="' + build + '">';
  if (/<meta\b[^>]*\bname=["']pbd-build["'][^>]*>/i.test(html)) {
    return html.replace(/<meta\b[^>]*\bname=["']pbd-build["'][^>]*>/i, tag);
  }
  return html.replace(/<head[^>]*>/i, function (head) { return head + '\n' + tag; });
}

/* Every local .js / .css URL carries ?v=<build>, so the service worker's
   cache-first match misses on a new release and the fresh file is fetched. */
function stampAssets(html) {
  return html.replace(/(\b(?:src|href))="([^"]+\.(?:js|css))(?:\?[^"]*)?"/g, function (match, attr, url) {
    if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(url)) return match;
    return attr + '="' + url + '?v=' + build + '"';
  });
}

const files = (await walk(ROOT)).sort();
let changed = 0;
for (const file of files) {
  const before = await readFile(file, 'utf8');
  const after = stampAssets(stampMeta(before));
  if (after !== before) {
    await writeFile(file, after);
    changed++;
  }
}

/* The service worker cache name carries the same build id, so a release always
   installs a fresh cache and drops the old one. */
const swPath = join(ROOT, 'sw.js');
const sw = await readFile(swPath, 'utf8');
const swNext = sw
  .replace(/var CACHE_NAME = '[^']*';/, "var CACHE_NAME = 'pixbindu-shell-" + build + "';")
  // The precache list carries the same ?v=<build> stamp as the HTML, so a
  // stamped request matches its own build's cache entry (exact match only).
  .replace(/var APP_FILES = \[([\s\S]*?)\];/, function (whole, body) {
    return 'var APP_FILES = [' + body.replace(/'\.\/([^']+\.(?:js|css))'/g, "'./$1?v=" + build + "'") + '];';
  });
if (swNext !== sw) await writeFile(swPath, swNext);

await writeFile(join(ROOT, 'assets/version.json'),
  JSON.stringify({ version: version, commit: commit, build: build, built: built }, null, 2) + '\n');

console.log('Build ' + build + ': stamped ' + changed + ' HTML file(s), sw.js and assets/version.json.');
