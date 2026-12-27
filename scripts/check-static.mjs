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

import './check-analytics.mjs';
import './check-visitor-region.mjs';
import './check-mascot.mjs';
import './check-voip.mjs';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import './check-navigation.mjs';
import './check-review-plan.mjs';
import { canSkip } from './deployment.mjs';
import { BOOKS } from '../Js/book-pages.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const fail = (msg) => problems.push(msg);
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

// CI has the entire repository. Vercel only receives allowlisted build checks.
if (existsSync(join(ROOT, '.vercelignore'))) {
  const upload = new Set(read('.vercelignore').split(/\r?\n/));
  for (const [, file] of read('scripts/check-static.mjs').matchAll(/(?:from|import) '\.\/([^']+\.mjs)'/g)) {
    if (!upload.has('!scripts/' + file)) fail(file + ' missing from the Vercel upload');
  }
}

if (!canSkip(['README.md', 'Assets/mascot-hq/material.mtl', 'Assets/mascot.glb', '.github/workflows/static-checks.yml'])) {
  fail('Documentation and authoring-only changes should skip deployment');
}
if (canSkip([])) fail('Explicit redeploys must build');
for (const path of ['_index.html', 'Assets/amr-natural/core.webp', 'Js/amr-sprite.js', 'Assets/new.svg', 'Js/site.js',
                    'api/db-keepalive.js', 'vercel.json', 'scripts/stage-public.mjs', 'unknown']) {
  if (canSkip(['README.md', path])) fail('Cannot skip deployments touching ' + path);
}

// ── 1. JSON config files parse ────────────────────────────────────────────
for (const f of ['package.json', 'vercel.json']) {
  try { JSON.parse(read(f)); }
  catch (e) { fail(`${f}: invalid JSON — ${e.message}`); }
}

const html = read('_index.html');

// One photo per session. A repeat appearance at the same event belongs in its existing gallery.
{
  const archive = read('speaking.html');
  const groups = [...html.matchAll(/data-conf-imgs="([^"]+)"(?:\s+data-conf-labels="([^"]+)")?/g)];
  const paths = new Set();
  for (const [, urls, captions] of groups) {
    const photos = urls.split('|');
    if (!captions || photos.length !== captions.split('|').length) fail('Missing caption in ' + urls);
    for (const path of photos) {
      if (!existsSync(join(ROOT, path)) || paths.has(path)) fail('Missing or duplicate speaking photo ' + path);
      paths.add(path);
    }
  }
  const totals = paths.size + ' sessions across ' + groups.length + ' event series';
  if (!html.includes('id="impNum3">' + paths.size + '<') ||
      !html.includes(totals.replace(' sessions', ' speaking sessions')) ||
      !archive.includes(totals) || !read('Assets/amr-elharony-speaker-bio.txt').includes(totals)) {
    fail('Speaking totals out of date. Expected ' + totals);
  }
  const cards = [...archive.matchAll(/<article data-kind="(talk|panel|conversation)"[^>]*>([\s\S]*?)<\/article>/g)];
  const remaining = new Set(paths);
  const formats = { all: cards.length, panel: 0, talk: 0, conversation: 0 };
  let previous = '9999';
  for (const [, kind, card] of cards) {
    // The card links to the full photo and may show a smaller copy with the same name.
    const photo = card.match(/class="session-photo" href="\/([^"]+)"/)?.[1];
    const shown = card.match(/<img src="\/([^"]+)"/)?.[1];
    const copy = photo?.replace(/Confs\/(.+)\.\w+$/, 'Confs/small/$1.webp');
    if (!remaining.delete(photo) || ![photo, copy].includes(shown) || !existsSync(join(ROOT, shown))) fail('Incorrect session photo ' + photo);
    const date = card.match(/<time datetime="(\d{4}-(?:0[1-9]|1[012]))"/)?.[1];
    const title = card.match(/<h3 itemprop="name">([^<]+)<\/h3>/)?.[1];
    if (!date || date > previous || !title || !html.includes(title)) fail('Missing or unordered session metadata ' + photo);
    previous = date;
    formats[kind]++;
  }
  if (remaining.size || cards.length < 25) fail('Missing sessions in the speaking archive');
  for (const [kind, count] of Object.entries(formats)) {
    const line = archive.split('\n').find(line => line.includes('data-filter="' + kind + '"'));
    if (!line?.includes('<span>' + count + '</span>')) fail('Incorrect speaking filter count for ' + kind);
  }
}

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
  const ref = decodeURIComponent(m[1].replace(/^\//, ''));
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
  const rss = vercel.redirects?.find(r => r.source === '/feed.xml');
  if (!rss?.permanent || rss.destination !== 'https://fintechbilinguals.amrelharony.com/feed.xml' ||
      !read('_index.html').includes('href="' + rss.destination + '"')) {
    fail('The original RSS URL must redirect permanently to the feed advertised by the homepage');
  }
  for (const rw of vercel.rewrites || []) {
    const dest = (rw.destination || '').replace(/^\//, '');
    // only check rewrites to a static html file in the repo
    if (/\.html$/.test(dest) && !existsSync(join(ROOT, dest))) {
      fail(`vercel.json: rewrite destination "${rw.destination}" does not exist`);
    }
  }
} catch { /* JSON error already reported above */ }


// The 3D books. Every leaf that turns has two pages, and the last page lies on the block.
for (const [id, book] of Object.entries(BOOKS)) {
  for (const file of [book.front, book.small, book.spine, book.back, book.peek, ...book.pages.map(page => page.image)]) {
    if (file && !existsSync(join(ROOT, 'Assets', file))) fail('3D book ' + id + ' is missing Assets/' + file);
  }
  if (book.pages.length % 2 === 0) fail('3D book ' + id + ' needs an odd number of pages');
  book.pages.forEach((page, i) => {
    if (page.image && (!page.about || page.number % 2 === i % 2)) fail('3D book ' + id + ': sample page ' + page.number + ' has no description or lies on the wrong side');
  });
}

// Author, books and primary destinations are available without script execution.
const site = 'https://amrelharony.com/';
const library = 'https://bilingualexecutive.amrelharony.com/';
const personId = site + '#person';
const links = [library+'the-bilingual-executive/', library+'human-ai/'];
const urls = new Set();
const titles = new Set();
const descriptions = new Set();
const vercelRoutes = JSON.parse(read('vercel.json')).rewrites;
const tabs = ['books', 'speaking', 'mentoring'];
const pages = ['', ...tabs, 'ar', 'agentic-banking', 'speaker-kit', 'agile-at-work-vol-2'];
for (const path of pages) {
  const address = site + path;
  urls.add(address);
  const file = (path || '_index')+'.html';
  if (!existsSync(join(ROOT,file))) { fail(file+' missing'); continue; }
  const source = read(file);
  const head = source.split('</head>')[0];
  // The standalone pages use the same 2D companion as the homepage. Keep
  // startup order deterministic even when the terminal and 3D tools are absent.
  const entrypoints = ['Css/ask-amr.css', 'Js/portfolio-context.js',
    'Js/amr-sprite.js', 'Js/amr-answers.js', 'Js/mascot-assistant.js'];
  let previous = -1;
  for (const asset of entrypoints) {
    const index = source.indexOf(asset);
    if (index <= previous || index !== source.lastIndexOf(asset) || !existsSync(join(ROOT, asset))) {
      fail(file + ': missing, duplicated or out of order ' + asset);
    }
    previous = index;
  }
  function exactlyOne(re) {
    const all = [...head.matchAll(re)];
    if (all.length !== 1) fail(file+' expected one '+re);
    return all[0]?.[1] || '';
  }
  if (!vercelRoutes.some(r=>r.source==='/'+path && r.destination==='/'+file)) fail(file+' missing public route');
  const title = exactlyOne(/<title>([^<]+)<\/title>/g);
  const desc = exactlyOne(/<meta name="description" content="([^"]+)"/g);
  const byline = path === 'ar' ? 'عمرو الحاروني' : 'Amr Elharony';
  if (!title.includes(byline) || !desc.includes(byline)) fail(file+' missing byline in metadata');
  titles.add(title);
  descriptions.add(desc);
  if (exactlyOne(/<link rel="canonical" href="([^"]+)"/g) !== address ||
      exactlyOne(/<meta property="og:url" content="([^"]+)"/g) !== address ||
      /noindex/i.test(head)) fail(file+' canonical or robots mismatch');
  if (exactlyOne(/<meta property="og:title" content="([^"]+)"/g) !== title ||
      exactlyOne(/<meta name="twitter:title" content="([^"]+)"/g) !== title ||
      exactlyOne(/<meta property="og:description" content="([^"]+)"/g) !== desc ||
      exactlyOne(/<meta name="twitter:description" content="([^"]+)"/g) !== desc) fail(file+' sharing text mismatch');
  const image = exactlyOne(/<meta property="og:image" content="([^"]+)"/g);
  if (!image.startsWith(site+'Assets/') || !existsSync(join(ROOT,image.slice(site.length))) ||
      image !== exactlyOne(/<meta name="twitter:image" content="([^"]+)"/g)) fail(file+' invalid preview');
  if ((source.match(/<h1\b/g)||[]).length !== 1 || !source.includes('<main ') || !source.includes('<h2')) fail(file+' heading structure');
  if (/linkedin\.com\/in\/amrmelharony/i.test(source)) fail(file+' obsolete LinkedIn');
  for (const tab of tabs) {
    if (!source.includes('href="/'+tab+'"')) fail(file+' missing navigation to '+tab);
  }
  for (const [,link] of source.matchAll(localRe)) {
    if (!existsSync(join(ROOT,decodeURIComponent(link.replace(/^\//,''))))) fail(file+' missing asset '+link);
  }
  for (const [,fragment] of source.matchAll(/href="#([^"]+)"/g)) {
    if (!source.includes('id="'+fragment+'"')) fail(file+' missing section '+fragment);
  }
  const graph = [...head.matchAll(ldRe)].flatMap(([,json])=>JSON.parse(json)['@graph']||[]);
  if (!graph.some(g=>g['@id']===personId && g.name==='Amr Elharony')) fail(file+' person ID mismatch');
  if (!graph.some(g => g['@id'] === personId && g.alternateName === 'عمرو الحاروني')) fail(file+' missing Arabic name');
  if (!path || path === 'ar') {
    for (const [lang, href] of [['en',site],['ar',site+'ar'],['x-default',site]]) {
      if (!head.includes('rel="alternate" hreflang="'+lang+'" href="'+href+'"')) fail(file+' missing alternate '+lang);
    }
    if (!source.includes(path ? '<html lang="ar" dir="rtl">' : 'href="/ar" hreflang="ar"')) fail(file+' profile language');
  }
  for (const [,page,fragment] of source.matchAll(/href="\/([a-z-]+)(?:#([^"]+))?"/g)) {
    if (!pages.includes(page)) fail(file+' unknown internal page '+page);
    else if (fragment && !read(page+'.html').includes('id="'+fragment+'"')) fail(file+' broken link to '+page+'#'+fragment);
  }
  if (path==='speaker-kit') {
    for (const lang of ['en','ar']) {
      const snippet = source.match(new RegExp('<p id="intro-'+lang+'">(.+?)</p>'))?.[1].replace(/<[^>]+>/g,'');
      if (snippet !== read('Assets/amr-elharony-intro-'+lang+'.txt').trim()) fail('Speaker introduction out of sync '+lang);
    }
    const handout = read('Assets/amr-elharony-attendee-resources.txt');
    const sessions = [...source.matchAll(/<article class="kit-session"[^>]*>([\s\S]*?)<\/article>/g)];
    if (sessions.length !== 3) fail('Speaker kit missing a session');
    for (const [, session] of sessions) {
      for (const [, href] of session.matchAll(/href="([^"]+)"/g)) {
        if (!handout.includes(new URL(href, site).href)) fail('Missing handout link '+href);
      }
    }
  }
  if (path==='agentic-banking' && !graph.some(g=>g['@type']==='Article' && g.author?.['@id']===personId && g.url===address)) {
    fail('Missing banking guide author or page URL');
  }
  if (path!=='agentic-banking' && !source.includes('href="/agentic-banking')) fail(file+' missing guide link');
  if (!path) {
    const person = graph.find(g=>g['@id']===personId);
    if (person?.jobTitle!=='Scrum Master' || person?.worksFor?.name!=='Banque Misr' ||
        !person?.sameAs?.includes('https://www.linkedin.com/in/amrelharony/') ||
        !person?.sameAs?.includes(library+'amr-elharony/') ||
        !graph.some(g=>g['@type']==='ProfilePage' && g.mainEntity?.['@id']===personId)) fail('Profile identity changed. Check résumé and book bylines.');
  }
  if (!path || path==='books' || path==='agile-at-work-vol-2') {
    const volumeTwo = graph.find(g=>g['@id']===site+'books#agile-volume-2');
    const amazon = 'https://www.amazon.com/dp/B0HXZ32QM4';
    const card = Array.from(source.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g), match => match[0])
      .find(html=>html.includes('data-book-art="agile-2"'));
    if (volumeTwo?.sameAs !== amazon || !card?.includes('href="'+amazon+'"') || card.includes('B0HWR9FNDK')) {
      fail(file+' missing or mismatched Amazon edition for Agile at Work, Volume 2');
    }
  }
  if (!path || path==='books') {
    const company = 'https://eg.linkedin.com/company/fintech-bilinguals';
    const community = graph.find(g=>g['@id']==='https://fintechbilinguals.amrelharony.com/#community');
    if (!community?.sameAs?.includes(company) || community?.founder?.['@id']!==personId ||
        (!path && !source.includes('href="'+company+'"'))) fail(file+' missing company LinkedIn or founder');
    const agile = site+'books#agile-at-work';
    const cards = Array.from(source.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g), match => match[0]);
    for (const [bookId, title, asin] of [
      ['https://agile.amrelharony.com/book#book','https://agile.amrelharony.com/book', 'B0HWR9FNDK'],
      [library+'the-bilingual-executive/#book','The Bilingual Executive', 'B0GKWZKFXC'],
      [library+'human-ai/#book','Leading Human–AI Teams', 'B0HX13K5TC'],
    ]) {
      const amazon = 'https://www.amazon.com/dp/'+asin;
      if (graph.find(g=>g['@id']===bookId)?.sameAs !== amazon ||
          !cards.some(card=>card.includes(title) && card.includes('href="'+amazon+'"'))) {
        fail(file+' missing or mismatched Amazon edition for '+title);
      }
    }
    if (!source.includes('src="/Js/book-shelf.js"')) fail(file+' missing the 3D books');
    for (const [id, href] of [['bilingual', library+'the-bilingual-executive/'], ['human-ai', library+'human-ai/'],
      ['agile-1', 'https://agile.amrelharony.com/book'], ['agile-2', '#team-exercise']]) {
      if (!cards.some(card=>card.includes('data-book-art="'+id+'"') && card.includes('data-book-open="'+id+'"') &&
          card.includes(href+'"'))) fail(file+' missing or mismatched 3D book '+id);
    }
    for (const id of ['https://agile.amrelharony.com/book#book',site+'books#agile-volume-2']) {
      const work = graph.find(g=>g['@id']===id);
      if (work?.author?.['@id']!==personId || work?.isPartOf?.['@id']!==agile) fail(file+' missing Agile at Work author or series');
    }
    if (!source.includes('href="https://agile.amrelharony.com/book"') ||
        !source.includes('href="https://open.spotify.com/show/08ztyXxTyUnh7HOIytwTRg"') ||
        !source.includes('href="https://www.youtube.com/@amrmelharony/streams"') ||
        !graph.some(g=>g['@type']==='PodcastSeries' && g.creator?.['@id']===personId)) fail(file+' series and interview links');
    for (const url of links) {
      const work = graph.find(g=>g['@id']===url+'#book');
      if (work?.url !== url || work?.author?.['@id']!==personId ||
          work?.isPartOf?.['@id']!==library+'#series' ||
          !source.includes('href="'+url+'"')) fail(file+' missing book or author link '+url);
    }
  }
}
if (titles.size!==pages.length || descriptions.size!==pages.length) fail('Duplicate page title or description');
if (existsSync(join(ROOT,'sitemap.xml'))) {
  const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  const archive = read('speaking.html');
  const photos = [...archive.matchAll(/class="session-photo" href="\/([^"]+)"/g)].map(m=>site+m[1]);
  const block = read('sitemap.xml').split('<loc>'+site+'speaking</loc>')[1]?.split('</url>')[0] || '';
  const listed = [...block.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map(m=>m[1]);
  const ids = [...archive.matchAll(/<article data-kind="[^"]+" id="([^"]+)"/g)].map(m=>m[1]);
  if (photos.length!==listed.length || photos.some(url=>!listed.includes(url))) fail('Speaking image sitemap out of sync');
  if (new Set(ids).size!==photos.length || ids.some(id=>!archive.includes('href="#'+id+'"'))) fail('Invalid session links');
  if (locs.length!==urls.size || [...urls].some(url=>!locs.includes(url))) fail('Public pages and sitemap differ');
}
for (const js of readdirSync(join(ROOT,'Js')).filter(f=>f.endsWith('.js'))) {
  if (/linkedin\.com\/in\/amrmelharony/i.test(read('Js/'+js))) fail(js+' obsolete LinkedIn');
}

// ── Report ────────────────────────────────────────────────────────────────
if (problems.length) {
  console.error(`\n✗ static checks failed (${problems.length} problem${problems.length > 1 ? 's' : ''}):\n`);
  for (const p of problems) console.error('  • ' + p);
  console.error('');
  process.exit(1);
}
console.log(`✓ static checks passed (JSON, ${ldCount} JSON-LD blocks, local refs, sitemap, robots, rewrites)`);
