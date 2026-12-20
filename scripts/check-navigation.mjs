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
