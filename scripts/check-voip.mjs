// Exercise calls with fake peers and tracks. No microphone, network or timers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const code = readFileSync(new URL('../Js/voip.js', import.meta.url), 'utf8');
const settled = () => new Promise(resolve => setImmediate(resolve));

function setup() {
  const window = new EventTarget();
  const document = new EventTarget();
  const timers = new Map();
  const attached = [], messages = [], plays = [], toasts = [];
  class Element extends EventTarget {
    style = {};
    children = [];
    classList = { add() {}, remove() {} };
    setAttribute() {}
    appendChild(child) { child.parentNode = this; this.children.push(child); }
    remove() { this.parentNode.children = this.parentNode.children.filter(e => e !== this); }
    querySelector() { return new Element(); }
    click() { this.dispatchEvent(new Event('click')); }
    play() { plays.push(this.srcObject); return Promise.resolve(); }
    pause() {}
  }
  document.body = new Element();
  document.createElement = () => new Element();
  let receive, incoming, requests = 0;
  const mic = Object.assign(new EventTarget(), { readyState:'live', stop() { this.readyState='ended'; } });
  const input = { getTracks: () => [mic], getAudioTracks: () => [mic] };
  const navigator = { mediaDevices: { getUserMedia: async () => { requests++; return input; } } };
  window._mesh = {
    addMessageInterceptor(fn) { receive = fn; },
    onTrack(fn) { incoming = fn; },
    isConnected() { return true; },
    addTrack(id) { attached.push(id); return {}; },
    removeTrack() {},
    getPeers() { return new Map(); },
    sendTo(id, msg) { messages.push([id, msg.type]); }
  };
  window.UniToast = text => toasts.push(text);
  runInNewContext(code, {
    window, document, navigator, console: {log() {}, warn: assert.fail},
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); }, setInterval() {}, clearInterval() {}
  });
  return {
    window, document, navigator, input, mic, attached, messages, plays, toasts, timers,
    voip: window._voip, receive,
    remote(id) { incoming(id, id, Object.assign(new EventTarget(), {kind:'audio'})); },
    ring(id) { receive(id, {type:'voip_ring'}); },
    button(text) { return document.body.children.flatMap(el => el.children).find(el => el.textContent === text); },
    requests: () => requests
  };
}

test('Navigation, ordinary touches, unsolicited tracks and rings do not start audio', async () => {
  const app = setup();
  let contexts = 0;
  app.window.AudioContext = class { constructor() { contexts++; } };
  app.document.dispatchEvent(new Event('touchstart'));
  app.document.dispatchEvent(new Event('click'));
  app.remote('p');
  app.ring('p');
  app.ring('p');
  assert.equal(app.document.body.children.length, 1);
  app.button('Decline').click();
  await settled();
  assert.equal(contexts, 0);
  assert.equal(app.requests(), 0);
  assert.equal(app.voip.isCalling('p'), false);
  assert.deepEqual(app.plays, []);
  assert.deepEqual(app.messages, [['p', 'voip_hangup']]);
  assert.equal(app.timers.size, 0);
});

test('Presence fallback only connects the accepted peer and handles an early track without Web Audio', async () => {
  const app = setup();
  app.voip.autoAnswer('one');
  app.remote('one');
  app.remote('two');
  await settled();
  assert.equal(app.requests(), 0);
  app.button('Answer with mic').click();
  await settled();
  assert.deepEqual(app.plays, ['one']);
  assert.deepEqual(app.attached, ['one']);
  assert.deepEqual(app.messages, [['one', 'voip_answer']]);
  app.ring('two');
  app.button('Decline').click();
  assert.equal(app.voip.isCalling('one'), true);
  app.voip.hangupAll();
  assert.equal(app.mic.readyState, 'ended');
  assert.equal(app.timers.size, 0);
});

test('Remote hangup and timeout invalidate old answers and cancel outstanding microphone attempts', async () => {
  const app = setup();
  app.ring('p');
  const oldAnswer = app.button('Answer with mic');
  app.receive('p', {type:'voip_hangup'});
  oldAnswer.click();
  app.ring('p');
  [...app.timers.keys()][0]();
  await settled();
  assert.equal(app.requests(), 0);
  assert.equal(app.button('Answer with mic'), undefined);
  let grant;
  app.navigator.mediaDevices.getUserMedia = () => new Promise(resolve => { grant = resolve; });
  app.ring('p');
  app.button('Answer with mic').click();
  await settled();
  app.receive('p', {type:'voip_hangup'});
  grant(app.input);
  await settled();
  assert.equal(app.mic.readyState, 'ended');
  assert.deepEqual(app.attached, []);
});

test('Denied and unavailable microphones do not prompt repeatedly', async () => {
  const app = setup();
  let count = 0;
  app.navigator.mediaDevices.getUserMedia = () => {
    count++;
    throw Object.assign(new Error('Denied'), { name: 'NotAllowedError' });
  };
  app.ring('p');
  app.button('Answer with mic').click();
  await settled();
  assert.equal(count, 1);
  assert.equal(app.timers.size, 0);
  assert.match(app.toasts.at(-1), /denied/i);
  delete app.navigator.mediaDevices;
  app.voip.call('p');
  await settled();
  assert.match(app.toasts.at(-1), /unavailable/i);
  assert.equal(app.timers.size, 0);
  assert.deepEqual(app.attached, []);
});

test('An explicit outgoing call still plays and mutes when the prefixed AudioContext throws', async () => {
  const app = setup();
  app.window.webkitAudioContext = class { constructor() { throw new Error('No Web Audio'); } };
  app.voip.call('p');
  await settled();
  app.remote('p');
  assert.equal(app.requests(), 1);
  assert.deepEqual(app.messages, [['p','voip_ring']]);
  assert.deepEqual(app.plays, ['p']);
  app.voip.setMuted(true);
  assert.equal(app.mic.enabled, false);
  app.voip.hangup('p');
  assert.equal(app.mic.readyState, 'ended');
});
