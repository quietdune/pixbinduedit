'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const failures = [];
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}
function report(ok, message) {
  console.log((ok ? '✓ ' : '✗ ') + message);
  if (!ok) failures.push(message);
}

const files = walk(root);
const jsFiles = files.filter((file) => file.endsWith('.js'));
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    report(true, 'JavaScript syntax: ' + path.relative(root, file));
  } catch (error) {
    report(false, 'JavaScript syntax: ' + path.relative(root, file));
  }
}

const htmlFiles = files.filter((file) => file.endsWith('.html'));
for (const file of htmlFiles) {
  const source = fs.readFileSync(file, 'utf8');
  report(/<html\b[^>]*\blang=[\"'][^\"']+[\"']/i.test(source), 'HTML language declared: ' + path.relative(root, file));
  const ids = Array.from(source.matchAll(/\bid=["']([^"']+)["']/g), (match) => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  report(duplicates.length === 0, 'Unique HTML ids: ' + path.relative(root, file));

  const assets = Array.from(source.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css|webmanifest|png|svg|ico)(?:[?#][^"']*)?)["']/g), (match) => match[1]);
  for (const asset of assets) {
    const clean = asset.split(/[?#]/)[0];
    const resolved = path.resolve(path.dirname(file), clean);
    report(fs.existsSync(resolved), 'Local asset ' + asset + ' in ' + path.relative(root, file));
  }
  const runtimeTags = Array.from(source.matchAll(/<(?:script|img)\b[^>]*(?:src)=['\"]([^'\"]+)['\"][^>]*>|<link\b[^>]*rel=['\"](?:stylesheet|icon|manifest|apple-touch-icon)['\"][^>]*href=['\"]([^'\"]+)['\"][^>]*>/gi));
  for (const match of runtimeTags) {
    const uri = match[1] || match[2] || '';
    report(!/^https?:\/\//i.test(uri) && !uri.startsWith('//'), 'No external runtime asset: ' + uri + ' in ' + path.relative(root, file));
  }
}

try {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  report(true, 'Web app manifest is valid JSON');
  for (const icon of manifest.icons || []) {
    report(fs.existsSync(path.resolve(root, icon.src)), 'Manifest icon exists: ' + icon.src);
  }
} catch (error) {
  report(false, 'Web app manifest is valid JSON');
}

try {
  JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  report(true, 'Package metadata is valid JSON');
} catch (error) {
  report(false, 'Package metadata is valid JSON');
}

// Build stamp: version.json, the meta tag on every page and the watcher script.
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const versionInfo = JSON.parse(fs.readFileSync(path.join(root, 'assets/version.json'), 'utf8'));
  report(versionInfo.version === pkg.version, 'assets/version.json matches package.json (' + versionInfo.version + ')');
  report(typeof versionInfo.build === 'string' && versionInfo.build.indexOf(pkg.version + '-') === 0, 'assets/version.json carries a build id');
  report(fs.existsSync(path.join(root, 'assets/build-watch.js')), 'assets/build-watch.js exists');
  for (const file of htmlFiles) {
    const source = fs.readFileSync(file, 'utf8');
    report(/<meta\b[^>]*name=["']pbd-build["'][^>]*content=["'][^"']+["']/.test(source), 'Build stamp meta: ' + path.relative(root, file));
    report(/build-watch\.js(\?v=[^"']*)?["']/.test(source), 'Build watcher script: ' + path.relative(root, file));
  }
} catch (error) {
  report(false, 'Build stamp files are readable (' + error.message + ')');
}

const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const precache = Array.from(worker.matchAll(/'\.\/([^']+)'/g), (match) => match[1]);
for (const item of precache) {
  if (item.endsWith('/')) continue;
  // the precache list carries the same ?v=<build> stamp as the HTML
  const clean = item.split('?')[0];
  report(fs.existsSync(path.resolve(root, clean)), 'Offline asset exists: ' + item);
}

const headersPath = path.join(root, '_headers');
if (fs.existsSync(headersPath)) {
  const headers = fs.readFileSync(headersPath, 'utf8');
  report(headers.includes("default-src 'self'") && headers.includes("connect-src 'self'") && headers.includes("object-src 'none'"), 'Content Security Policy is self-hosted and blocks plugins');
} else report(false, 'Cloudflare Pages security headers are present');
report(fs.existsSync(path.join(root, 'robots.txt')), 'robots.txt exists');
report(fs.existsSync(path.join(root, 'sitemap.xml')), 'sitemap.xml exists');

if (failures.length) {
  console.error('\n' + failures.length + ' project check(s) failed.');
  process.exitCode = 1;
} else {
  console.log('\nAll project checks passed.');
}
