import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { getEventListeners } from "node:events";
import { createContext, runInContext, runInNewContext } from "node:vm";

const file = (path) => new URL("../" + path, import.meta.url);
const read = (path) => readFileSync(file(path), "utf8");
const script = read("Js/amr-sprite.js");
const parts = JSON.parse(read("Assets/amr-natural/parts.json"));
// Any method can be called on this, and nothing happens.
const standIn = (own = {}) => new Proxy(own, { get: (it, name) => name in it ? it[name] : /^[A-Z_]+$/.test(String(name)) ? name : () => 1, set: () => true });

// A browser with touch but zero reported touch points, as on mobile WebKit.
// Amr himself is a stand-in that only writes down how far he leans.
function mount(granted = true, reduced = false) {
  const leans = [];
  const amr = { shown: Promise.resolve(), playing: "", play: async () => true, lean: (x, y) => leans.push([x, y]), rest() {}, hold() {}, look() {}, destroy() {} };
  const win = Object.assign(new EventTarget(), {
    isSecureContext: true, orientation: 0, scrollY: 0, requestIdleCallback: (action) => action(),
    DeviceOrientationEvent: { requestPermission: async () => granted ? "granted" : "denied" },
    DeviceMotionEvent: { requestPermission: async () => "granted" },
    AmrParts: { load: async () => true, has: () => true, ready: () => true, mount: () => amr },
  });
  const element = () => Object.assign(new EventTarget(), {
    style: {}, isConnected: true, setAttribute() {}, removeAttribute() {}, remove() {}, append() {}, contains: () => false,
  });
  const connection = new EventTarget();
  const doc = Object.assign(new EventTarget(), {
    baseURI: "https://example.test/", readyState: "complete", hidden: false, createElement: element, querySelectorAll: () => [],
  });
  runInNewContext(script, {
    window: win, document: doc, navigator: { maxTouchPoints: 0, connection }, location: { pathname: "/" },
    matchMedia: (query) => ({ matches: query.includes("coarse") || reduced }), requestIdleCallback: win.requestIdleCallback,
    screen: { width: 384, height: 816, orientation: { type: "portrait-primary", angle: 90 } },
    AbortController, CustomEvent, Event, performance, clearTimeout, setTimeout,
  });
  const actor = win.AmrSprite.mount(element(), { site: "test" });
  const tilt = (gamma) => win.dispatchEvent(Object.assign(new Event("deviceorientation"), { beta: 45, alpha: 0, gamma }));
  const listeners = () => ["devicemotion", "deviceorientation"].map(type => getEventListeners(win, type).length);
  return { actor, tilt, listeners, connection, leans, replyPose: win.AmrSprite.replyPose };
}

test("chat matches the question and reserves playful greetings for direct messages", () => {
  const { actor, replyPose } = mount();
  const answer = (question) => Object.values(replyPose(question)).join(" ");
  try {
    assert.equal(answer("  شكرا!  "), "thanks true");
    assert.equal(answer("It's my birthday!"), "celebrate true");
    assert.equal(answer("Can I get a book for a birthday?"), "read false");
    assert.equal(answer("I'm worried about my budget"), "comfort true");
    assert.equal(answer("Tell me a joke"), "joke true");
    assert.equal(answer("قول لي نكتة"), "joke true");
    assert.equal(answer("Who is Amr?"), "me true");
    assert.equal(answer("Compare these books"), "count false");
    assert.equal(answer("كيف أبحث عن كتاب؟"), "read false");
    assert.equal(answer("How do I prepare for mentoring?"), "count false");
    assert.equal(replyPose("What is Fintech Bilinguals?"), null);
  } finally { actor.destroy(); }
});

test("gyro distinguishes all axes, rejects noise, ignores the return and remaps landscape", () => {
  const create = runInNewContext(between("function createGyro()", "// How the phone is held") + "\ncreateGyro");
  const sweep = (alpha, beta, gamma, angle=0) => {
    const detector=create(), seen=[];
    for (let i=0; i<52; i++) {
      const sign=i<22?1:i<30?0:-1;
      const result=detector.sample({alpha:sign*alpha,beta:sign*beta,gamma:sign*gamma},i*17,angle);
      if (result) seen.push(result);
    }
    detector.reset();
    assert.equal(detector.active(900),false);
    assert.equal(detector.vector.x,0);
    return seen;
  };
  assert.deepEqual(sweep(8,5,14),[]);
  assert.deepEqual(sweep(80,0,0),[]);
  assert.deepEqual(sweep(145,0,0),["turn-left"]);
  assert.deepEqual(sweep(-145,0,0),["turn-right"]);
  assert.deepEqual(sweep(0,144,0),["pitch-forward"]);
  assert.deepEqual(sweep(0,-140,0),["pitch-back"]);
  assert.deepEqual(sweep(0,0,140),["sweep-right"]);
  assert.deepEqual(sweep(0,0,-140),["sweep-left"]);
  assert.deepEqual(sweep(0,140,0,90),["sweep-right"]);
  assert.deepEqual(sweep(235,0,0),["twist"]);
  const g=create();
  for (let i=0;i<25;i++) assert.equal(g.sample({alpha:-45,beta:56,gamma:-54},i*16),null);
  assert(g.pose.x<-.5 && g.pose.y>.5 && g.pose.z>.45);
  for (let i=25;i<100;i++) g.sample({alpha:0,beta:0,gamma:0},i*16,0,{x:-18,y:21,z:13});
  assert(g.active(1600) && g.pose.x<-.5 && g.pose.y>.6 && g.pose.z>.35);
  for (let i=100;i<170;i++) g.sample({alpha:0,beta:0,gamma:0},i*16,0,{x:0,y:0,z:0});
  assert(!g.active(2720));
  assert(Math.hypot(g.pose.x,g.pose.y,g.pose.z)<1e-6);
  g.sample({alpha:0,beta:0,gamma:0},2800,90);
  assert.equal(g.pose.y,0);
  const d=create();
  for (let i=0; i<80; i++) assert.equal(d.sample({alpha:i%2?120:-120},i*16),null);
  assert.equal(d.sample(null,1400),null);
});

test("tilt waits for consent, survives bandwidth changes and detaches when hidden or disabled", async () => {
  const { actor, tilt, listeners, connection, leans } = mount();
  try {
    assert.deepEqual(listeners(), [0,0]);
    assert.equal(actor.motionStatus().offer, true);
    assert.equal(await actor.enableMotion(), true);
    assert.deepEqual(listeners(), [1,1]);
    await new Promise(setImmediate);                // he has woken up by now
    tilt(0);
    tilt(24);
    assert(leans.at(-1)[0] > .1);
    connection.dispatchEvent(new Event("change"));
    tilt(-24);
    assert(leans.at(-1)[0] < -.1);
    actor.setOpen(true);
    assert.deepEqual(listeners(), [0,0]);
    assert.deepEqual(leans.at(-1), [0,0]);
    actor.setOpen(false);
    assert.deepEqual(listeners(), [1,1]);
    actor.disableMotion();
    assert.deepEqual(listeners(), [0,0]);
    assert.equal(actor.motionStatus().offer, false);
  } finally { actor.destroy(); }
});

test("declined, cancelled and reduced-motion visits never subscribe", async () => {
  for (const [granted, reduced] of [[false,false],[true,false],[true,true]]) {
    const { actor, listeners } = mount(granted,reduced);
    try {
      if (reduced) assert.equal(actor.motionStatus().offer, false);
      const pending = actor.enableMotion();
      if (granted && !reduced) actor.disableMotion();
      assert.equal(await pending, false);
      assert.deepEqual(listeners(), [0,0]);
      assert.equal(actor.motionStatus().offer, false);
    } finally { actor.destroy(); }
  }
});

test("his pictures are complete, fit their sheets and stay light", () => {
  const { sheets, legs, bodies, arms, head, faces, eyes, mouths, speech } = parts, names = Object.keys(sheets);
  const weigh = (list) => list.reduce((sum, name) => sum + statSync(file("Assets/amr-natural/" + name)).size, 0);
  const large = names.map(name => name + ".webp"), small = names.map(name => name + "-small.webp"), other = ["amr.webp", "paper.webp", "parts.json"];
  assert.deepEqual(readdirSync(file("Assets/amr-natural/")).sort(), [...large, ...small, ...other].sort(), "A file is missing or not used");
  assert(weigh(large) < 1000000, "The pictures for the chat exceed 1 MB");
  assert(weigh(small) < 400000, "The pictures for the corner of the page exceed 400 kB");
  assert(weigh(["amr.webp"]) < 12000, "The first picture on every page exceeds 12 kB");

  const pictures = { legs, head, ...faces, ...Object.fromEntries(Object.entries(arms).flatMap(([name, arm]) => [[name, arm], [name + ", upper arm", arm.upper || arm]])),
    ...Object.fromEntries(Object.entries(bodies).map(([name, { top, whole }]) => [name + ", body", top || whole])) };
  // He is drawn on 1024 x 1536 and shown a little wider, so that no hand is cut off when he swings it. His soles are at 1406.
  const place = ([x, y]) => x >= 0 && x <= 1026 && y >= 0 && y < 1420;
  for (const [name, { sheet, at: [x, y, width, height], from: [left, top], scale }] of Object.entries(pictures)) {
    assert(sheets[sheet] && x >= 0 && y >= 0 && x + width <= sheets[sheet][0] && y + height <= sheets[sheet][1], name + " lies outside its sheet");
    assert(place([left, top]) && place([left + width / scale, top + height / scale]), name + " would be cut off");
  }
  for (const [name, { joints }] of Object.entries(arms)) assert(joints.length === 4 && joints.every(place), name + " needs a shoulder, an elbow, a wrist and a fingertip");
  for (const [name, { joints }] of Object.entries(bodies)) {
    for (const [limb, count] of [["spine", 2], ["armL", 4], ["armR", 4], ["legL", 4], ["legR", 4]]) assert(joints[limb]?.length === count && joints[limb].every(place), `${name} needs ${count} joints for ${limb}`);
  }
  for (const [name, face] of Object.entries(eyes)) assert(faces[face], `The eyes "${name}" need the face ${face}`);
  for (const [name, [face, much]] of Object.entries(mouths)) assert(faces[face] && much > 0 && much <= 1, `The mouth "${name}" needs the face ${face}`);
  for (const mouth of Object.keys(speech)) assert(mouths[mouth] || ["teeth", "pause"].includes(mouth), "He can't speak without the mouth " + mouth);
});

test("every reaction is complete and runs from beginning to end", async () => {
  // His data and all his movements are real. The pictures are stand-ins, and WebGL only looks at the numbers it gets.
  const bound = {};
  let start = 0;
  const gl = standIn({
    canvas: standIn({ width: 0, height: 0 }), createBuffer: () => ({}), getParameter: () => bound.ELEMENT_ARRAY_BUFFER,
    bindBuffer: (kind, buffer) => { bound[kind] = buffer; }, bufferData: (kind, values) => { bound[kind].values = values; },
    vertexAttribPointer: (_, size, type, whole, stride, offset) => { if (size === 4) start = offset / 4; },
    drawElements: (_, count, type, offset) => {
      const order = bound.ELEMENT_ARRAY_BUFFER.values, knots = bound.ARRAY_BUFFER.values;
      assert(offset / 2 + count <= order.length, "draws more than there is");
      for (const knot of order.subarray(offset / 2, offset / 2 + count)) assert(Math.abs(knots[start + knot * 5]) + Math.abs(knots[start + knot * 5 + 1]) < 5000, "loses a part of him");
    },
  });
  const win = {}, context = standIn();
  const world = createContext({
    window: win, document: { baseURI: "https://example.test/", createElement: () => ({ getContext: () => gl }) }, navigator: {}, matchMedia: () => ({}), performance, URL,
    fetch: async () => ({ ok: true, json: async () => parts }), Image: class { width = 2048; height = 2048; async decode() {} }, Path2D: class {},
  });
  runInContext("let seed = 7; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;", world);
  runInContext(read("Js/amr-parts.js"), world);
  const { load, ready, read: next, figure, VIEW, REST, EXTRAS } = win.AmrParts;
  assert.equal(await load(), true);
  await new Promise(setImmediate);

  assert.equal(Object.keys(parts.reactions).length, 67);
  for (const [name, { steps, still = 0, end, loop }] of Object.entries(parts.reactions)) {
    assert(ready(name), name + " waits for a picture that never comes");
    assert(steps[still] && end > steps.at(-1)[0] && (loop == null || steps[loop]), name + " has no still picture, no end or no loop");
    let state = REST;
    for (const [i, [time, words]] of steps.entries()) {
      const said = `${name}: "${words}" `, [then, moves] = next(state, words);
      assert(i ? time > steps[i - 1][0] : time === 0, said + "comes at the wrong time");
      assert.deepEqual(Object.keys(then), Object.keys(REST), said + "has an unknown word");
      for (const [key, value] of Object.entries(then)) if (typeof REST[key] === "number") assert(Number.isFinite(value), said + "needs a number for " + key);
      const lists = { body: parts.bodies, left: parts.arms, right: { pocket: 1, ...parts.arms }, eyes: parts.eyes, mouth: parts.mouths, fx: Object.fromEntries(EXTRAS.map(extra => [extra, 1])) };
      for (const [key, list] of Object.entries(lists)) assert(!then[key] || list[then[key]], said + "asks for the unknown " + then[key]);
      for (const [move, much] of moves) assert(/^(?:nod|shake|hop|leap|clap|sip)$/.test(move) ? much > 0 : /^(?:wave|beat)$/.test(move) && /^(?:left|right|both)$/.test(much), said + "has the unknown movement " + move);
      state = then;
    }

    const amr = figure();
    amr.aim(state = REST);
    for (let time = -400, i = 0; time < Math.min(end, 9000) + 900; time += 8) {
      while (steps[i]?.[0] <= time) {
        const [then, moves] = next(state, steps[i++][1]);
        amr.aim(state = then);
        for (const [move, much] of moves) amr.move(move, much);
      }
      if (time === end) amr.aim(REST);
      amr.step(8);
      if (time % 80) continue;
      try { amr.draw(context, VIEW, 120, 144, false); } catch (error) { assert.fail(`${name} ${error.message} after ${time} ms`); }
    }
  }
});

test("the site only asks for reactions he knows", () => {
  const asked = new Set(runInNewContext(between("const TOUCHES", "function replyPose") + between("const MOVED", "function mount(host") +
    "[...Object.values(TOUCHES).flat(), ...Object.keys(SAID), ...Object.keys(ABOUT), ...Object.values(MOVED), ...INVITES, ...LINKS.map(([, name]) => name)]"));
  for (const source of [script.slice(script.indexOf("function mount(host")), read("Js/mascot-assistant.js")]) {
    for (const [, words] of source.matchAll(/\b(?:cue|act|play|react)\(([^()]*)/g)) for (const [, name] of words.matchAll(/'([a-z-]+)'/g)) asked.add(name);
  }
  for (const [, name] of between("function welcome()", "function activity()").matchAll(/(?:\? |: |\d, )'([a-z-]+)'/g)) asked.add(name);
  assert(asked.size > 50);
  for (const name of asked) assert(parts.reactions[name], "The site asks for the unknown reaction " + name);
});

function between(from, to) {
  const start = script.indexOf(from), end = script.indexOf(to, start);
  assert(start >= 0 && end > start, `"${from}" or "${to}" is no longer in Js/amr-sprite.js`);
  return script.slice(start, end);
}
