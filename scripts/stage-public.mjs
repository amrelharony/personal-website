// Vercel builds /api separately. Publish only browser files, never the
// validation scripts, database migrations, configuration or source notes.
import { copyFileSync, lstatSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
    if (lstatSync(join(root, relative)).isFile()) files.add(relative);
  }
}

mkdirSync(out, { recursive: true });
// A previous local build may contain renamed files. Never ship or silently
// delete unexpected output, even if it predates this build.
for (const file of readdirSync(out, { recursive: true })) {
  const stat = lstatSync(join(out, file));
  if (!stat.isDirectory() && (!stat.isFile() || !files.has(file))) {
    throw new Error('Unexpected file in dist, use a clean output directory: ' + file);
  }
}
for (const file of files) {
  const target = join(out, file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(root, file), target);
}
console.log('Staged ' + files.size + ' public portfolio files.');
