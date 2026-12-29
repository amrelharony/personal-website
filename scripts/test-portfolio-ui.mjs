// Optional integration test. Requires Playwright and Chromium. All resources
// are intercepted locally; no production services, signups or messages.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { basename, extname, join, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const { chromium } = createRequire(import.meta.url)(process.env.AE_PLAYWRIGHT || '@playwright/test');
const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://portfolio.test';
const output = process.env.AE_SCREENSHOTS;
if (output) mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.webp':'image/webp','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json','.woff2':'font/woff2'};
const fakeSDK = () => {
  window.calls = [];
  window.supabase = {createClient: () => ({
    auth: {
      onAuthStateChange() {},
      getSession: async () => ({data:{session:null}}),
      signInAnonymously: async () => {
        calls.push(['signup']);
        return {data:{session:{user:{id:'test-user'}}}};
      }
    },
    from(table) {
      return {
        select() { return this; }, order() { return this; }, eq() { return this; },
        limit: async () => ({data:[],error:null}),
        insert: async row => { calls.push(['insert',table,row]); return {}; },
        upsert: async rows => {
          calls.push(['upsert',table,rows]);
          return {error:window.failSave ? {message:'offline'} : null};
        }
      };
    }
  })};
};

async function open(path, width, reduced = false, js=true) {
  const mobile = width <= 600;
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 990 }, isMobile: mobile, hasTouch: mobile, javaScriptEnabled:js,
    reducedMotion: reduced ? 'reduce' : 'no-preference', serviceWorkers: 'block'
  });
  const errors = [], requests = [], scripts = new Map();
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    requests.push(url.pathname);
    if (!js && req.resourceType() === 'image') return route.abort();
    if (req.method() !== 'GET') return route.abort();
    if (url.pathname.endsWith('/supabase.min.js')) return route.fulfill({contentType:'text/javascript',body:'(' + fakeSDK.toString() + ')()'});
    if (url.origin !== origin || url.pathname.startsWith('/_ask-amr/')) return route.abort();
    const f = url.pathname === '/' ? '_index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = resolve(root, extname(f) ? f : f + '.html');
    if (!file.startsWith(resolve(root) + sep) || !existsSync(file)) return route.abort();
    const body = readFileSync(file);
    if (extname(file) === '.js') scripts.set(url.pathname, gzipSync(body).length);
    return route.fulfill({contentType:types[extname(file)] || 'application/octet-stream',body});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
  await page.addInitScript(() => {
    window.outcomes = [];
    document.addEventListener('ae:outcome',e => outcomes.push(e.detail));
    Object.defineProperty(navigator,'clipboard',{ value:{writeText:async t => {
      if (!window.allowCopy) throw new Error('clipboard denied');
      window.lastCopy = t;
    }}});
    if (location.pathname !== '/') return;
    const measure = () => {
      const anchor = document.querySelector('.author-hero a[href="/speaking#invite"]');
      if (anchor) {
        const {x, y, width, height} = anchor.getBoundingClientRect();
        if (width && height) {
          window.firstLayout ??= performance.now();
          if (anchor.contains(document.elementFromPoint(x + width/2, y + height/2))) {
            window.hitDelay = performance.now() - firstLayout;
            return;
          }
        }
      }
      requestAnimationFrame(measure);
    };
    requestAnimationFrame(measure);
  });
  await page.goto(origin+path,{waitUntil:'load'});
  await page.waitForTimeout(600);
  const shot = name => output ? page.screenshot({path:join(output,name+'-'+width+'.png')}) : null;
  async function close() {
    await context.close();
    assert.deepEqual(errors,[]);
  }
  return {page,requests,scripts,shot,close};
}

async function home(run, width, reduced) {
  const {page,requests,scripts,shot,close} = await open('/?private=test-secret#',width,reduced);
  if (run === 1 || width !== 390) await shot('home');
  const results = await page.evaluate(() => ({
    hitDelay:window.hitDelay, top: document.querySelector('.author-hero a[href="/speaking#invite"]').getBoundingClientRect().top,
    scroll:document.documentElement.scrollWidth, calls:window.calls
  }));
  console.log('Home',run,width,JSON.stringify(results),'local gzip', [...scripts.values()].reduce((a,b)=>a+b,0));
  assert.ok(results.hitDelay <= 500, 'The invitation must be clickable within 500 ms of layout');
  assert.ok(results.scroll <= width);
  assert.deepEqual(results.calls, []);
  for (const name of ['intro-3d.js','intro-cairo.js','three.min.js','arcade.js','spatial-audio.js','sonification.js','visitor-region','presence-engine.js','outcomes']) {
    assert.ok(!requests.some(url => basename(url) === name), 'Unexpected initial request for '+name);
  }
  for (const link of ['/speaking#invite','/agentic-banking','/mentoring','https://bilingualexecutive.amrelharony.com/human-ai/']) {
    assert.ok(await page.locator('.author-hero a[href="'+link+'"]').first().isVisible(), link);
  }
  if (width === 1440) {
    const hint = await page.locator('#deskHint').evaluate(el => {
      const s=getComputedStyle(el);
      return [s.fontSize,s.opacity,s.color,s.getPropertyValue('--bg')];
    });
    const luminance = rgb => rgb.reduce((sum,value,i) => {
      const v = value/255;
      return sum + [0.2126,0.7152,0.0722][i] * (v<=0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
    },0);
    const fg = luminance(hint[2].match(/\d+/g).map(Number));
    const bg = luminance(hint[3].match(/[\da-f]{2}/gi).map(x=>parseInt(x,16)));
    const contrast = (Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05);
    console.log('Keyboard hint',hint,'contrast',contrast.toFixed(2));
    assert.ok(contrast >= 4.5);
    assert.ok(parseFloat(hint[0]) >= 13 && hint[1] === '1');
    await page.locator('#playIntro').focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('#introOverlay.active .intro-skip');
    await page.waitForFunction(() => document.activeElement.classList.contains('intro-skip'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement.id === 'playIntro' && !document.querySelector('#introOverlay.active'));
    await page.locator('#playIntro').click();
    await page.locator('.intro-skip').click();
    await page.waitForFunction(() => document.activeElement.id === 'playIntro' && !document.querySelector('#introOverlay.active'));
    assert.ok(requests.some(u => u.endsWith('/intro-3d.js')));
    await page.evaluate(() => window.openGame());
    await page.waitForSelector('#gameOverlay.show');
    await page.evaluate(() => window.closeGame());
    page.once('dialog', d => d.dismiss());
    await page.evaluate(() => {
      localStorage.setItem('arcade_player_name','Tester');
      window.recordScore('trader',42);
    });
    await page.waitForTimeout(80);
    assert.deepEqual(await page.evaluate(() => window.calls),[]);
    await page.keyboard.press('s');
    await page.waitForFunction(() => window._sono && window._spatialAudio?.isEnabled());
    await page.keyboard.press('s');
    assert.equal(await page.evaluate(() => window._spatialAudio.isEnabled()),false);
    await page.evaluate(async () => {
      await window._nft.lazyMint(window._game.ACHIEVEMENTS[0].id);
      window._game.openCase('nfts');
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.deepEqual(await page.evaluate(() => calls), []);
    await page.evaluate(() => window.failSave = true);
    await page.locator('#nftSaveBadges').click();
    await page.waitForFunction(() => document.getElementById('nftSaveStatus').textContent.includes('Could not save'));
    await page.evaluate(() => window.failSave = false);
    await page.locator('#nftSaveBadges').click();
    await page.waitForFunction(() => document.getElementById('nftSaveStatus').textContent === 'Badges saved online.');
    const calls = await page.evaluate(() => window.calls);
    assert.deepEqual(calls.map(c=>c.slice(0,2)),[['signup'],['upsert','nft_lazy_mints'],['upsert','nft_lazy_mints']]);
    assert.equal(calls[1][2][0].user_id,'test-user');
    assert.doesNotMatch(JSON.stringify(calls),/test-secret/);
    await page.evaluate(() => window._game.closeCase());
    page.once('dialog', d => d.accept());
    await page.evaluate(() => window.recordScore('trader',43));
    await page.waitForFunction(() => window.calls.length === 5);
    assert.deepEqual(await page.evaluate(() => window.calls.slice(-2).map(c=>c[1])),['arcade_scores','gamification_profiles']);
  }
  await close();
}

async function speaking(width) {
  const {page,shot,close} = await open('/speaking#invite',width,true);
  const search = page.locator('#session-search');
  await search.fill('DevOpsDays');
  assert.ok(await page.locator('#sessions [data-kind]:visible').count() >= 2);
  await search.fill('unmatched-query');
  assert.equal(await page.locator('#sessions [data-kind]:visible').count(),0);
  await page.locator('#topic-banking a[href="#the-agentic-bank"]').click();
  await page.locator('#the-agentic-bank').waitFor({state:'visible'});
  assert.equal(await search.inputValue(),'');
  await page.locator('#topics').evaluate(el=>el.scrollIntoView());
  await shot('topics');
  await page.locator('[data-topic="banking"]').click();
  assert.equal(await page.locator('[data-topic-choice]').inputValue(),'banking');
  await page.locator('#event0').fill('PRIVATE-DETAILS');
  await page.locator('#event3').fill('EDITED-OUTCOME');
  await page.locator('[data-compose]').click();
  const draft=page.locator('[data-invitation] textarea');
  assert.match(await draft.inputValue(), /Who reviews AI replies in banking/);
  await draft.fill('DRAFT-EDIT');
  await page.locator('[data-topic="engineering"]').click();
  assert.equal(await draft.inputValue(),'DRAFT-EDIT');
  assert.equal(await page.locator('#event3').inputValue(),'EDITED-OUTCOME');
  page.once('dialog',d=>d.dismiss());
  await page.locator('[data-compose]').click();
  assert.equal(await draft.inputValue(),'DRAFT-EDIT');
  page.once('dialog',d=>d.accept());
  await page.locator('[data-compose]').click();
  assert.match(await draft.inputValue(),/AI in daily team meetings/);
  assert.match(await draft.inputValue(),/PRIVATE-DETAILS/);
  await checkCopy(page,draft,false);
  await page.locator('[data-topic="careers"]').click();
  assert.equal(await page.locator('[data-language]').getAttribute('href'),'/ar?topic=careers#invite');
  page.once('dialog',d=>d.dismiss());
  await page.locator('[data-language]').click();
  assert.match(page.url(),/\/speaking/);
  page.once('dialog',d=>d.accept());
  await page.locator('[data-language]').click();
  await page.waitForURL('**/ar?topic=careers#invite');
  await page.waitForFunction(()=>document.querySelector('[data-topic-choice]')?.value==='careers');
  await page.locator('[data-topic-choice]').selectOption('engineering');
  assert.match(page.url(),/topic=engineering#invite/);
  await page.locator('[data-topic-choice]').selectOption('careers');
  assert.equal(await page.locator('#event0').inputValue(),'');
  await page.locator('[data-compose]').click();
  assert.match(await draft.inputValue(),/مقابلة عمل/);
  await shot('arabic');
  await checkCopy(page,draft,true);
  await draft.fill('تعديل خاص');
  await page.locator('[data-topic-choice]').selectOption('banking');
  page.once('dialog',d => d.dismiss());
  await page.locator('[data-compose]').click();
  assert.equal(await draft.inputValue(),'تعديل خاص');
  await close();
}

async function checkCopy(page,draft,ar) {
  const text = await draft.inputValue();
  const mail = new URL(await page.locator('[data-open-email]').getAttribute('href'));
  assert.equal(mail.protocol,'mailto:');
  assert.equal(mail.searchParams.get('body'),text);
  await page.locator('[data-copy]').click();
  assert.equal(await draft.evaluate(el=>el.selectionEnd - el.selectionStart),text.length);
  assert.match(await page.locator('[data-invitation] [role=status]').innerText(), ar ? /انسخ/ : /selected/);
  await page.evaluate(()=>window.allowCopy=true);
  await page.locator('[data-copy]').click();
  assert.equal(await page.evaluate(()=>window.lastCopy),text);
  const events=await page.evaluate(()=>window.outcomes);
  for (const action of ['drafted','copied']) assert.ok(events.some(e=>e.action===action && e.content==='speaker-email'));
  if (!ar) for (const key of ['banking','engineering']) assert.ok(events.some(e=>e.action==='selected' && e.content==='topic-'+key));
  assert.doesNotMatch(JSON.stringify(events),/PRIVATE|EDITED|DRAFT-EDIT/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}

async function resources(width) {
  const {page,shot,close}=await open('/speaker-kit#banking-brief',width,true);
  const abstract = await page.locator('#banking-abstract').innerText();
  assert.equal(abstract.trim().split(/\s+/).length,50);
  await page.locator('[data-kit-copy="banking-abstract"]').click();
  assert.equal(await page.locator('#banking-brief .kit-manual').inputValue(),abstract);
  await page.locator('#banking-brief a[href="/speaking?topic=banking#invite"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-topic-choice]')?.value==='banking');
  await page.goto(origin+'/mentoring');
  const panels = page.locator('.decision-cards article');
  for (const [index,host,exercise] of [[0,'adplist.org','#fintech-careers'],[1,'calendly.com','/agentic-banking#review-time']]) {
    const card = panels.nth(index);
    assert.equal(new URL(await card.locator(':scope > a').getAttribute('href')).hostname,host);
    assert.equal(await card.locator('a[href="'+exercise+'"]').count(),1);
  }
  await panels.first().evaluate(el=>el.scrollIntoView());
  await shot('mentoring');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await close();
}
try {
  for (const [i,width] of [390,390,390,320,1440].entries()) await home(i+1,width,i===3);
  for (const width of [320,390,1440]) {
    await speaking(width);
    await resources(width);
    console.log('Invitation, Arabic, speaker kit and mentoring passed',width);
  }
  {
    const {page,close}=await open('/speaking?topic=unknown#invite',390,true);
    assert.equal(await page.locator('[data-topic-choice]').inputValue(),'');
    assert.equal(await page.locator('[data-invitation]').evaluate(e=>e.open),false);
    assert.equal(await page.locator('#invite [href="#topics"]').count(),1);
    await page.locator('#invite [href="#topics"]').click();
    assert.match(page.url(),/#topics$/);
    await page.locator('#session-search').fill('DevOpsDays');
    await page.locator('.session-filters select').selectOption('2025');
    assert.equal(await page.locator('[data-kind]:visible').count(),1);
    await page.locator('.session-photo:visible').first().click();
    await page.locator('#session-viewer[open]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#session-viewer[open]').waitFor({state:'hidden'});
    await close();
    console.log('Unknown topic, return route, year+search and full-size session image passed');
  }
  for (const path of ['/speaking#invite','/ar#invite']) {
    const {page,close}=await open(path,320,true,false);
    assert.equal(await page.locator('#invite [href^="mailto:"]:visible').count(),1);
    assert.ok(!await page.locator('[data-invitation]').isVisible());
    await close();
    console.log('No JS direct email fallback passed',path);
  }
  {
    const {page,close,requests}=await open('/#podcast',390,true);
    assert.equal(await page.locator('#introOverlay.active').count(),0);
    assert.ok(!requests.some(url=>url.includes('intro-3d')));
    assert.equal(await page.locator('#podcast').count(),1);
    await close();
    console.log('Deep link retains destination and skips film');
  }
  {
    const {page,close,requests}=await open('/',390,true);
    await page.evaluate(()=>document.querySelector('#playIntro').click());
    await page.waitForFunction(()=>document.activeElement.matches('.author-hero a[href="/speaking#invite"]') && !document.querySelector('#introOverlay.active'),null,{timeout:30000});
    assert.ok(requests.some(url=>url.includes('intro-3d')));
    assert.equal(await page.evaluate(()=>document.activeElement.getBoundingClientRect().top>0 && document.activeElement.getBoundingClientRect().bottom<innerHeight),true);
    await close();
    console.log('Reduced motion completed film and moved focus to invitation');
  }
} finally {
  await browser.close();
}
