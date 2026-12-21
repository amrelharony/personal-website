// Simulate leaving the homepage before a tab elects the storage owner.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../Js/datalake.js',import.meta.url),'utf8');
for (const stage of ['during election', 'after election', 'secondary tab']) {
  const pending = [];
  const timers = new Set();
  let channel;
  const window = new EventTarget();
  class Channel extends EventTarget {
    constructor() { super(); channel = this; }
    postMessage() {}
    close() { this.closed = true; }
  }
  runInNewContext(source, {
    window,
    BroadcastChannel: Channel,
    navigator: { storage: { getDirectory() {} } },
    Worker: class {},
    setTimeout: fn => pending.push(fn),
    setInterval: fn => { timers.add(fn); return fn; },
    clearInterval: fn => timers.delete(fn),
    EventTarget
  });
  const lake = window._lake;
  assert.equal(pending.length, 1);
  if (stage === 'during election') lake.destroy();
  if (stage === 'secondary tab') channel.dispatchEvent(new MessageEvent('message', {data:{t:'lake:heartbeat'}}));
  pending.shift()();
  if (stage === 'after election') lake.destroy();
  await lake.waitReady();
  if (stage === 'secondary tab') {
    assert.equal(lake.mode, 'proxy');
    assert.equal(lake.isReady, true);
    assert.equal(timers.size, 1);
    lake.destroy();
  }
  assert.equal(channel.closed, true);
  assert.equal(lake.isMaster, false);
  assert.equal(lake.isReady, false);
  assert.equal(timers.size, 0);
}
console.log('Navigation during startup and secondary tab cleanup passed.');

// A failed OPFS capability probe must release the tab's ownership. Other
// tabs can then read and write directly, even if one had a request in flight.
for (const role of ['owner', 'secondary', 'private']) {
  const window = new EventTarget();
  const storage = new Map();
  let channel;
  class Channel extends EventTarget {
    constructor() { super(); channel = this; }
    postMessage({t}) {
      if (role === 'secondary' && t === 'lake:elect') this.receive('lake:heartbeat');
    }
    receive(t) { this.dispatchEvent(new MessageEvent('message', {data: {t}})); }
    close() { this.closed = true; }
  }
  let workerStarted = false;
  class UnsupportedWorker {
    constructor() { workerStarted = true; }
    postMessage({id}) { this.onmessage({data: {id, result: {ok: false}}}); }
    terminate() {}
  }
  runInNewContext(source, {
    window, Worker: UnsupportedWorker, BroadcastChannel: Channel,
    navigator: {storage: {
      async getDirectory() {
        if (role === 'private') throw new DOMException('Storage unavailable', 'SecurityError');
      },
      persist: async () => false
    }},
    localStorage: {getItem: key => storage.get(key), setItem: (key, val) => storage.set(key, val)},
    setTimeout: (fn, ms) => { if (ms === 200) queueMicrotask(fn); },
    clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}
  });
  const lake = window._lake;
  await lake.waitReady();
  if (role === 'secondary') {
    assert.equal(lake.mode, 'proxy');
    const pendingWrite = lake.putImmediate('prefs', 'test', 'pending');
    channel.receive('lake:local');
    await pendingWrite;
    assert.equal(await lake.get('prefs', 'test'), 'pending');
  }
  assert.equal(lake.mode, 'fallback');
  assert.equal(workerStarted, role === 'owner');
  assert.equal(lake.isMaster, false);
  assert.equal(channel.closed, true);
  lake.put('prefs', 'test', 'saved');
  assert.equal(await lake.get('prefs', 'test'), 'saved');
  lake.destroy();
}

// WebKit applies worker-src to module imports. A CDN URL in this graph
// will break the worker before it can run the storage capability check.
const entry = new URL('../Js/datalake-worker.js', import.meta.url);
const worker = readFileSync(entry, 'utf8');
const imports = Array.from(worker.matchAll(/^import .* from ['"]([^'"]+)['"]/gm), m => m[1]);
assert.equal(imports.length, 3);
for (const specifier of imports) {
  assert.ok(specifier.startsWith('./vendor/wa-sqlite-'));
  await import(new URL(specifier, entry).href);
}
const runtime = new URL(imports.find(path => path.endsWith('wa-sqlite.mjs')), entry);
assert.ok(WebAssembly.validate(readFileSync(new URL('wa-sqlite.wasm', runtime))));
assert.match(readFileSync(new URL('LICENSE', runtime), 'utf8'), /MIT License/);
console.log('Storage fallback, tab ownership and local SQLite assets passed.');
