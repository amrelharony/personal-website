// Vercel builds /api separately. Publish only browser files, never the
// validation scripts, database migrations, configuration or source notes.
import { copyFileSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { notes } from './ask-amr-notes.mjs';
import { sourceAsset } from './deployment.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const out = join(root, 'dist');
const files = new Set(['robots.txt', 'sitemap.xml']);

for (const { destination } of config.rewrites) {
  if (/^\/[\w-]+\.html$/.test(destination)) files.add(destination.slice(1));
}
for (const name of readdirSync(root)) {
  if (/^google[0-9a-f]+\.html$/i.test(name)) files.add(name);
}
for (const dir of ['Assets', 'Css', 'Js']) {
  for (const file of readdirSync(join(root, dir), { recursive: true })) {
    if (/(^|[\\/])\.|\.(?:sql|bak)$/i.test(file)) continue;
    const relative = join(dir, file);
    if (sourceAsset.test(relative.replaceAll(sep, '/'))) continue;
    if (lstatSync(join(root, relative)).isFile()) files.add(relative);
  }
}

// A file can exist on disk but be excluded from dist. Check literal runtime
// references against the actual deployment, including images loaded from JS.
for (const file of files) {
  if (!/\.(?:html|css|js)$/.test(file)) continue;
  const text = readFileSync(join(root, file), 'utf8');
  const local = /(?:^|["'\s(|])(?:https:\/\/amrelharony\.com\/|\/|(?:\.{1,2}\/)+)?(Assets\/[\w ./%-]+?\.[a-z0-9]{2,5}\b)/gi;
  for (const [, url] of text.matchAll(local)) {
    if (!files.has(decodeURIComponent(url).replaceAll('/', sep))) {
      throw new Error(file + ' references an unstaged asset: ' + url);
    }
  }
}

mkdirSync(out, { recursive: true });
// A previous local build may contain renamed files. Never ship or silently
// delete unexpected output, even if it predates this build.
for (const file of readdirSync(out, { recursive: true })) {
  const stat = lstatSync(join(out, file));
  if (!stat.isDirectory() && (!stat.isFile() || !files.has(file) && file !== 'ask-amr.txt')) {
    throw new Error('Unexpected file in dist, use a clean output directory: ' + file);
  }
}
let bytes = 0;
for (const file of files) {
  const target = join(out, file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(root, file), target);
  bytes += lstatSync(target).size;
}
writeFileSync(join(out, 'ask-amr.txt'), notes());          // what the AI in Ask Amr knows
console.log('Staged ' + files.size + ' public portfolio files (' + bytes + ' bytes).');
