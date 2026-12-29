import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import handler from '../api/visitor-region.js';

const url = 'https://amrelharony.com/api/visitor-region';
const cairo = {
  'x-vercel-ip-country': 'EG', 'x-vercel-ip-city': 'Cairo',
  'x-vercel-ip-latitude': '30.0444', 'x-vercel-ip-longitude': '31.2357',
  'x-forwarded-for': '192.0.2.1'
};
const region = headers => handler(new Request(url, { headers }));

test('Visitor globe gets whole-degree bins, but the hint uses the original 25 km radius', async () => {
  const response = region(cairo);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.deepEqual(await response.json(), { city: 'Cairo', country: 'Egypt', lat: 30, lng: 31, nearby: true });
  for (const [latitude, nearby] of [['30.26', true], ['30.28', false]]) {
    const data = await region({ ...cairo, 'x-vercel-ip-latitude': latitude }).json();
    assert.equal(data.lat, 30);
    assert.equal(data.nearby, nearby);
  }
  const city = await region({ 'x-vercel-ip-city': 'S%C3%A3o%20Paulo' }).json();
  assert.equal(city.city, 'São Paulo');
});

test('Missing or malformed geo headers never default to a location', async () => {
  assert.deepEqual(await region({}).json(), { nearby: false });
  for (const value of ['', 'NaN', '0x1e', '91', '30.04x']) {
    const result = await region({ 'x-vercel-ip-latitude': value, 'x-vercel-ip-longitude': '31.23',
      'x-vercel-ip-country': 'bad', 'x-vercel-ip-city': '%zz' }).json();
    assert.deepEqual(result, { nearby: false });
  }
  assert.equal(handler(new Request(url, { method: 'POST' })).status, 405);
});

const source = readFileSync(new URL('../Js/site.js', import.meta.url), 'utf8');
test('Location lookup stays on this site and never forwards visitor headers', () => {
  assert.doesNotMatch(source, /ipapi\.co|navigator\.geolocation/);
  const api = readFileSync(new URL('../api/visitor-region.js', import.meta.url), 'utf8');
  assert.doesNotMatch(api, /\bfetch\s*\(|x-forwarded-for|x-real-ip|request\.body/i);
});
test('The page that uses the location data credits DB-IP beside the globe, not in the footer', () => {
  const html = readFileSync(new URL('../_index.html', import.meta.url), 'utf8');
  const credits = [...html.matchAll(/<a href="https:\/\/db-ip\.com\/"[^>]*>IP Geolocation by DB-IP<\/a>/g)];
  assert.equal(credits.length, 1, 'The licence of the free location data asks for this link');
  const doors = html.indexOf('class="live-doors"');
  assert.ok(doors > 0 && credits[0].index > doors && credits[0].index < html.indexOf('</div>', doors));
});
const tilt = source.slice(source.indexOf('let pageTilt='), source.indexOf('function oG('));
const contact = source.slice(source.indexOf('let contactRevealed='), source.indexOf('function flashSection'));
const settle = () => new Promise(resolve => setImmediate(resolve));

function page({ privacy = {}, mobile = true, query = '', lookup = () => region(cairo) } = {}) {
  const listeners = new Map(), calls = [], visits = [];
  function emit(type, event) { for (const listener of listeners.get(type) || []) listener(event); }
  const window = {
    DeviceMotionEvent: {},
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
    _sb: { from: () => ({ insert: async row => { visits.push(row); } }) }
  };
  const nodes = {};
  let time = 10000;
  runInNewContext(tilt + contact, {
    window, gy: {}, oG() {}, removeEventListener() {}, isMobile: mobile, params: new URLSearchParams(query),
    document: { referrer: 'https://example.org/?secret=never', getElementById: id => nodes[id] ??= { style: {}, classList: { add() {}, remove() {} },
      innerHTML: 'Shake twice', querySelectorAll: () => [] } },
    D: false, reducedMotion: true, navigator: privacy, screen: {}, location: new URL(url + '?token=private#sensitive'),
    sessionStorage: { getItem() {}, setItem() {} }, Date: { now: () => time += 150 }, setTimeout() {},
    _fetchT: async (...args) => { calls.push(args); return lookup(); }
  });
  return {
    window, nodes, visits, calls, listening: () => listeners.get('devicemotion')?.size || 0,
    allow: enabled => emit('amr:tilt', { detail: { enabled, available: true } }),
    shake: () => emit('devicemotion', { acceleration: { x: 30, y: 0, z: 0 } })
  };
}

test('Existing visit and guestbook use coarse data. Contact gestures respect opt-in and revocation', async () => {
  const p = page();
  await settle();
  assert.equal(p.calls.length, 1);
  assert.equal(p.calls[0][0], '/api/visitor-region');
  assert.equal(p.calls[0][1].credentials, 'omit');
  assert.deepEqual({ ...p.window._visitorLoc }, { lat: 30, lng: 31 });
  assert.equal(p.visits.length, 1);
  assert.doesNotMatch(JSON.stringify(p.visits[0]), /page_url|referrer|private|sensitive|secret|screen_/);
  const { lat, lng, city, country } = p.visits[0];
  assert.deepEqual({ lat, lng, city, country }, { lat: 30, lng: 31, city: 'Cairo', country: 'Egypt' });
  assert.equal(p.listening(), 0);
  p.allow(true);
  assert.equal(p.listening(), 1);
  p.shake();
  assert.equal(p.nodes.shakeFill.style.width, '50%');
  p.allow(false);
  assert.equal(p.listening(), 0);
  assert.equal(p.nodes.shakeHint.style.display, 'none');
  p.allow(true);
  p.shake();
  assert.equal(p.nodes.shakeFill.style.width, '50%');
  p.shake();
  assert.match(p.nodes.shakeHint.innerHTML, /UNLOCKED/);
  assert.equal(p.listening(), 0);
});

test('Failed lookup, late reply after opt-out, desktop and shared contact stay quiet', async () => {
  for (const lookup of [() => { throw Error('offline'); }, () => region({}), () => new Response('', { status: 503 })]) {
    const p = page({ lookup });
    p.allow(true);
    await settle();
    assert.equal(p.listening(), 0);
    assert.equal(p.visits[0].lat, null);
    assert.equal(p.window._visitorLoc, undefined);
  }
  const late = page(), desktop = page({ mobile: false }), shared = page({ query: 's=1' });
  late.allow(true);
  late.allow(false);
  desktop.allow(true);
  await settle();
  assert.equal(late.listening(), 0);
  assert.equal(desktop.listening(), 0);
  assert.equal(desktop.nodes.deskHint.style.display, 'block');
  assert.equal(shared.calls.length, 0);
});

test('Optional reporting respects privacy signals before lookup and again after a late response', async () => {
  for (const privacy of [{ globalPrivacyControl: true }, { doNotTrack: '1' }, { webdriver: true }]) {
    const p = page({ privacy });
    await settle();
    assert.deepEqual(p.calls, []);
    assert.deepEqual(p.visits, []);
    assert.equal(p.window._visitorLoc, undefined);
  }
  const late = page();
  late.window.doNotTrack = '1';
  await settle();
  assert.deepEqual(late.visits, []);
  assert.equal(late.window._visitorLoc, undefined);
});
