#!/usr/bin/env node
// Draws the site's still 3D pictures and saves them in Assets: the medals and skill tiles, and
// the newsletter covers. Run it after changing a file in scripts/art. It needs Playwright:
//   npx playwright install chromium && node scripts/bake-art.mjs
import { createServer } from 'node:http';
import { createReadStream, existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const server = createServer((request, response) => {
  const file = join(root, normalize(new URL(request.url, 'http://x').pathname));
  if (request.url === '/') return response.setHeader('content-type', 'text/html').end('<!doctype html>');
  if (!file.endsWith('.js') || !existsSync(file)) return response.writeHead(404).end();
  response.setHeader('content-type', 'text/javascript');
  createReadStream(file).pipe(response);
}).listen(0, '127.0.0.1');
await new Promise(ready => server.once('listening', ready));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  for (const [name, ...size] of [['medals', 144], ['newsletters', 480, 300]]) {
    const data = await page.evaluate(async ([name, size]) => (await import(`/scripts/art/${name}.js`)).bake(...size).toDataURL('image/webp', .82), [name, size]);
    const picture = Buffer.from(data.split(',')[1], 'base64');
    writeFileSync(join(root, `Assets/${name}.webp`), picture);
    console.log(`Assets/${name}.webp, ${Math.round(picture.length / 1024)} KB`);
  }
} finally {
  await browser.close();
  server.close();
}
