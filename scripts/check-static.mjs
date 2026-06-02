#!/usr/bin/env node
// check-static.mjs — zero-dependency guardrails for the static site.
//
// Catches the classes of regression fixed in the "favicon 404 / SEO sitemap"
// pass: broken local asset/script/style references, malformed JSON / JSON-LD,
// a missing or malformed sitemap, and a robots.txt that points at a sitemap
// which isn't actually served. Run by .github/workflows/static-checks.yml and
// locally via `npm run check`.
//
// Usage: node scripts/check-static.mjs

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const fail = (msg) => problems.push(msg);
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

// ── 1. JSON config files parse ────────────────────────────────────────────
for (const f of ['package.json', 'vercel.json']) {
  try { JSON.parse(read(f)); }
  catch (e) { fail(`${f}: invalid JSON — ${e.message}`); }
}

const html = read('_index.html');

// ── 2. JSON-LD <script> blocks parse ──────────────────────────────────────
const ldRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
let ld, ldCount = 0;
while ((ld = ldRe.exec(html))) {
  ldCount++;
  try { JSON.parse(ld[1].trim()); }
  catch (e) { fail(`_index.html: JSON-LD block #${ldCount} is invalid JSON — ${e.message}`); }
}

// ── 3. Local asset / script / style references in _index.html exist ───────
// Only check references that resolve to a file tracked in this repo
// (Assets/, Js/, Css/), relative or root-relative. External URLs and
// Vercel-injected paths (/_vercel/...) are skipped.
const localRe = /\b(?:href|src)=["'](\/?(?:Assets|Js|Css)\/[^"'?#]+)["']/gi;
const seen = new Set();
let m;
while ((m = localRe.exec(html))) {
  const ref = m[1].replace(/^\//, '');
  if (seen.has(ref)) continue;
  seen.add(ref);
  if (!existsSync(join(ROOT, ref))) fail(`_index.html: references missing file "${ref}"`);
}

// ── 4. CSS url(...) references to local Assets exist ──────────────────────
import { readdirSync } from 'node:fs';
for (const css of readdirSync(join(ROOT, 'Css')).filter((f) => f.endsWith('.css'))) {
  const text = read(join('Css', css));
  const urlRe = /url\(\s*['"]?((?:\.\.\/)?Assets\/[^)'"?#]+)/gi;
  let u;
  while ((u = urlRe.exec(text))) {
    const ref = u[1].replace(/^\.\.\//, '');
    if (!existsSync(join(ROOT, ref))) fail(`Css/${css}: url() references missing file "${ref}"`);
  }
}

// ── 5. Sitemap is well-formed and lists absolute https URLs ───────────────
if (!existsSync(join(ROOT, 'sitemap.xml'))) {
  fail('sitemap.xml is missing (robots.txt advertises it)');
} else {
  const sm = read('sitemap.xml');
  if (!sm.includes('<?xml') || !/<urlset[\s>]/.test(sm) || !sm.includes('</urlset>')) {
    fail('sitemap.xml: not a well-formed urlset document');
  }
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1].trim());
  if (!locs.length) fail('sitemap.xml: contains no <loc> entries');
  for (const loc of locs) {
    if (!/^https:\/\//.test(loc)) fail(`sitemap.xml: <loc> is not an absolute https URL — "${loc}"`);
  }
}

// ── 6. robots.txt advertises a sitemap ────────────────────────────────────
const robots = read('robots.txt');
if (!/^\s*Sitemap:\s*https?:\/\/\S+/im.test(robots)) {
  fail('robots.txt: missing a "Sitemap:" directive');
}

// ── 7. vercel.json "/" rewrite target exists ──────────────────────────────
try {
  const vercel = JSON.parse(read('vercel.json'));
  for (const rw of vercel.rewrites || []) {
    const dest = (rw.destination || '').replace(/^\//, '');
    // only check rewrites to a static html file in the repo
    if (/\.html$/.test(dest) && !existsSync(join(ROOT, dest))) {
      fail(`vercel.json: rewrite destination "${rw.destination}" does not exist`);
    }
  }
} catch { /* JSON error already reported above */ }

// ── Report ────────────────────────────────────────────────────────────────
if (problems.length) {
  console.error(`\n✗ static checks failed (${problems.length} problem${problems.length > 1 ? 's' : ''}):\n`);
  for (const p of problems) console.error('  • ' + p);
  console.error('');
  process.exit(1);
}
console.log(`✓ static checks passed (JSON, ${ldCount} JSON-LD blocks, local refs, sitemap, robots, rewrites)`);
