#!/usr/bin/env node
// Draws the site's still 3D pictures and saves them in Assets: the medals and skill tiles,
// the newsletter covers, the sheet of event photos, the trophies, the covers of the games and the
// stills that stand in for the scene around the portrait on the homepage (hero).
// Run it after changing a file in scripts/art. Names after the command draw only those. It needs Playwright:
//   npx playwright install chromium && node scripts/bake-art.mjs trophies games
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const server = createServer((request, response) => {
  const file = join(root, normalize(new URL(request.url, 'http://x').pathname));
  if (request.url === '/') return response.setHeader('content-type', 'text/html').end('<!doctype html>');
  const type = { js: 'text/javascript', jpg: 'image/jpeg', webp: 'image/webp' }[file.split('.').pop()];
  if (!type || !existsSync(file)) return response.writeHead(404).end();
  response.setHeader('content-type', type);
  createReadStream(file).pipe(response);
}).listen(0, '127.0.0.1');
await new Promise(ready => server.once('listening', ready));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const photos = [...readFileSync(join(root, '_index.html'), 'utf8').matchAll(/data-conf-imgs="([^"|]+)/g)].map(([, src]) => src);
  await page.addScriptTag({ path: join(root, 'Js/gamification.js') });
  const trophies = await page.evaluate(() => window._game.MEDALS), wanted = process.argv.slice(2);
  for (const [name, ...options] of [['medals', 144], ['newsletters', 480, 300], ['events', photos, 480, 320], ['trophies', trophies, 136], ['games', 480, 300]]) {
    if (wanted.length && !wanted.includes(name)) continue;
    const data = await page.evaluate(async ([name, options]) => (await (await import(`/scripts/art/${name}.js`)).bake(...options)).toDataURL('image/webp', name === 'events' ? .68 : .82), [name, options]);
    const picture = Buffer.from(data.split(',')[1], 'base64');
    writeFileSync(join(root, `Assets/${name}.webp`), picture);
    console.log(`Assets/${name}.webp, ${Math.round(picture.length / 1024)} KB`);
  }
  // Css/editorial.css shows these four, and the share card in Js/site.js the first. Raise ?v= in both when
  // they change: Assets are cached for a year.
  for (const theme of ['light', 'dark']) for (const compact of [false, true]) {
    if (wanted.length && !wanted.includes('hero')) continue;
    const data = await page.evaluate(async ([theme, compact]) => {
      const canvas = document.createElement('canvas');
      const { createScene, SIZE, PAD } = await import('/Js/hero-scene-3d.js');
      const scene = await createScene(canvas, { compact, theme });
      scene.resize(SIZE + PAD.left + PAD.right, SIZE + PAD.top + PAD.bottom, compact ? 1 : 2);
      scene.render();
      return canvas.toDataURL('image/webp', .82);
    }, [theme, compact]);
    const file = `Assets/hero/still-${theme}${compact ? '-small' : ''}.webp`, picture = Buffer.from(data.split(',')[1], 'base64');
    writeFileSync(join(root, file), picture);
    console.log(`${file}, ${Math.round(picture.length / 1024)} KB`);
  }
} finally {
  await browser.close();
  server.close();
}
