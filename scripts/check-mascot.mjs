import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { getEventListeners } from "node:events";
import { createContext, runInContext, runInNewContext } from "node:vm";
import { gzipSync } from "node:zlib";

const file = (path) => new URL("../" + path, import.meta.url);
const read = (path) => readFileSync(file(path), "utf8");
const script = read("Js/amr-sprite.js"), mind = read("Js/amr-mind.js");
// What most pages need, and beside it the packs: the pictures of a sheet that comes later. Here they are all together.
// written is parts.json as it is, and in parts every film is unrolled into its rows and reactions, as the site does it.
const natural = (name) => JSON.parse(read("Assets/amr-natural/" + name)), written = natural("parts.json");
const parts = structuredClone(engine().unroll(natural("parts.json"))), packs = Object.fromEntries(Object.keys(parts.packs).map(name => [name, natural(name + ".json").bodies]));
Object.assign(parts.bodies, ...Object.values(packs));
// "this>that*2" is this and then twice that, see run() in Js/amr-mind.js. Here are the names in it.
const partsOf = (chain) => chain.split(">").map(part => part.replace(/\*\d*$/, ""));
// The page itself, as far as he needs it.
function root() { return Object.assign(new EventTarget(), {
  dataset: {}, scrollHeight: 9000,
  classList: { on: new Set(), contains(name) { return this.on.has(name); }, add(...names) { for (const name of names) this.on.add(name); }, remove(...names) { for (const name of names) this.on.delete(name); }, toggle(name, on) { this.on[on ? "add" : "delete"](name); } },
}); }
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
    AmrParts: { load: async () => true, bring: async () => [], has: () => true, ready: () => true, drawn: () => 0, room: () => null, things: () => undefined, mount: () => amr },
    AmrMind: { watch: () => ({ welcome() {}, answer: () => true, busy: () => false, tips: () => false, stop() {} }) },
  });
  const element = () => Object.assign(new EventTarget(), {
    style: {}, classList: root().classList, isConnected: true, setAttribute() {}, removeAttribute() {}, remove() {}, append() {}, contains: () => false,
  });
  const connection = new EventTarget();
  const doc = Object.assign(new EventTarget(), {
    baseURI: "https://example.test/", readyState: "complete", hidden: false, createElement: element, documentElement: root(),
  });
  runInNewContext(script, {
    window: win, document: doc, navigator: { maxTouchPoints: 0, connection }, location: { pathname: "/" },
    matchMedia: (query) => ({ matches: query.includes("coarse") || reduced }), requestIdleCallback: win.requestIdleCallback,
    screen: { width: 384, height: 816, orientation: { type: "portrait-primary", angle: 90 } },
    AbortController, CustomEvent, Event, performance, clearTimeout, setTimeout,
  });
  const actor = win.AmrSprite.mount(element());
  const tilt = (gamma) => win.dispatchEvent(Object.assign(new Event("deviceorientation"), { beta: 45, alpha: 0, gamma }));
  const listeners = () => ["devicemotion", "deviceorientation"].map(type => getEventListeners(win, type).length);
  return { actor, tilt, listeners, connection, leans, sprite: win.AmrSprite };
}

// What he does with the things of the page, see Js/amr-props.js.
function propsOf() { const window = {}; runInNewContext(read("Js/amr-props.js"), { window }); return window.AmrProps; }

// What he answers in the chat, see Js/amr-answers.js.
test("every answer in the chat has a button, a reaction and links that work", () => {
  const win = {}, open = () => {}, document = { querySelector: () => null };
  const files = Object.fromEntries(["/", "/books", "/agile-at-work-vol-2", "/speaking", "/mentoring", "/agentic-banking", "/speaker-kit", "/ar"].map(path => [path, read((path.slice(1) || "_index") + ".html")]));
  runInNewContext(read("Js/portfolio-context.js") + read("Js/amr-answers.js"), { window: win, document, open });
  const { questions, topics, pages, liked } = win.AmrAnswers, site = Object.values(files).join("\n"), chat = read("Js/mascot-assistant.js");
  const listed = new Set(topics.flatMap(topic => topic.questions));
  assert.deepEqual([...listed].sort(), Object.keys(questions).sort(), "Every question belongs to a topic");
  assert.equal(new Set(topics.map(topic => topic.questions[0])).size, topics.length, "Every topic starts with a question of its own");
  for (const { icon } of topics) assert(chat.includes("    " + icon + ": 'M"), "There is no picture for " + icon);
  for (const [path, [, first]] of Object.entries(pages)) {
    assert(files[path || "/"], "No page " + path);
    assert.equal(first.length, 3);
  }
  assert.deepEqual(Object.keys(liked).sort(), Object.keys(visitor().mind.TOPICS).sort(), "Every section of the site leads to a question");
  for (const name of [...Object.values(pages).flatMap(([, first]) => first), ...Object.values(liked).flat()]) assert(questions[name], "There is no question " + name);
  for (const [name, { ask, answer, links, pose }] of Object.entries(questions)) {
    assert(/[?]$/.test(ask) && ask.length < 60, "Not a short question: " + ask);
    // He takes the first one whose pictures are there, so the last one has to be among those that every chat loads.
    const poses = [pose].flat();
    for (const part of poses.flatMap(partsOf)) assert(parts.reactions[part], name + " asks for the unknown reaction " + part);
    assert(poses.length < 3 && !parts.reactions[partsOf(poses.at(-1))[0]].drawn, name + " needs a reaction that is always there");
    assert(answer.split("**").length % 2 === 1 && !/[<>\[\]]/.test(answer), name + " has marks that visitors would see");
    assert(links.length > 0 && links.length < 4, name + " needs one to three links");
    for (const [words, address] of links) {
      const [path, id] = address.split("#");
      if (address.startsWith("/Assets/")) assert(statSync(file(address.slice(1))).size, "Missing " + address);
      else if (address.startsWith("/")) assert(files[path] && (!id || files[path].includes(`id="${id}"`)), name + " leads to a place that doesn't exist: " + address);
      else assert(address.startsWith("https://") && site.includes(`href="${address}"`), name + " leads to an address that is nowhere else on the site: " + address);
      assert(words.length < 30, "Too long for a button: " + words);
    }
  }
  const total = files["/speaking"].match(/\d+ sessions across \d+ event series/)[0], dates = files["/speaking"].match(/<time datetime="2026-/g).length;
  assert(questions.sessions.answer.includes(total), "He has spoken in " + total);
  assert(questions.recent.answer.includes(dates + " sessions in 2026"), "There were " + dates + " sessions in 2026");
});

test("he talks as calmly as people do", () => {
  const source = read("Js/amr-parts.js"), from = source.indexOf("  const SLOWLY"), letters = Object.entries(parts.speech).flatMap(([mouth, { of, ms }]) => of.split(" ").map(l => [l, mouth, ms])).sort((a, b) => b[0].length - a[0].length);
  const mouths = runInNewContext(source.slice(from, source.indexOf("  const mounted")) + "\nmouths", { letters });
  const said = "I’m Amr Elharony, a fintech author, speaker and mentor in Cairo. I work between the technical teams and the business.", list = mouths(said);
  const seconds = list.reduce((sum, [, ms]) => sum + ms, 0) / 1000, words = said.split(" ").length / seconds * 60;
  assert(words > 110 && words < 165, "He speaks " + Math.round(words) + " words in a minute");
  assert(list.length / seconds < 7, "His mouth moves " + (list.length / seconds).toFixed(1) + " times in a second");
});

test("nothing in the chat is generated or sent anywhere", () => {
  for (const name of ["Js/mascot-assistant.js", "Js/amr-answers.js", "Js/amr-games.js", "Js/amr-props.js"]) assert.doesNotMatch(read(name), /\bfetch\(|\bimport\(|XMLHttpRequest|\/api\/|getUserMedia|SpeechRecognition|<(?:textarea|input|form)\b/, name);
  assert.deepEqual(readdirSync(file("api")), ["db-keepalive.js", "outcomes.js", "visitor-region.js"]);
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

test("the visitor can keep him still", async () => {
  const { actor, sprite, tilt, listeners, leans } = mount();
  try {
    await actor.enableMotion();
    await new Promise(setImmediate);
    sprite.keepStill(true);
    assert.equal(sprite.still, true);
    assert.deepEqual(listeners(), [0,0]);
    assert.equal(actor.motionStatus().available, false);
    const before = leans.length;
    tilt(24);
    assert.equal(leans.length, before);
    sprite.keepStill(false);
    assert.equal(sprite.still, false);
    assert.deepEqual(listeners(), [1,1]);
  } finally { actor.destroy(); }
});

test("his pictures are complete, fit their sheets and stay light", () => {
  const { sheets, legs, bodies, arms, head, faces, eyes, mouths, speech } = parts, names = Object.keys(written.sheets);
  const weigh = (list) => list.reduce((sum, name) => sum + statSync(file("Assets/amr-natural/" + name)).size, 0);
  // What moves him over the page comes in one size only: the side he goes to, his run when he needs it, the rest when somebody touches him.
  const one = written.one.map(name => name + ".webp"), two = names.filter(name => !written.one.includes(name)), films = Object.values(written.films).map(([sheet]) => "amr-" + sheet);
  const large = two.map(name => name + ".webp"), small = two.map(name => name + "-small.webp"), other = ["amr.webp", "paper.webp", "parts.json", ...films.map(name => name + ".webp"), ...Object.keys(packs).map(name => name + ".json")];
  assert.deepEqual(readdirSync(file("Assets/amr-natural/")).sort(), [...large, ...small, ...one, ...other].sort(), "A file is missing or not used");
  const early = ["core", "heads"], visit = ["core", "ways", "more", "whole-1", "whole-2", "heads", "quick", "looks", "things", "calm"], chat = ["core", "ways", "more", "quick", "heads", "things"];
  for (const side of ["left", "right"]) assert(weigh([...early.map(name => name + "-small.webp"), "steps-" + side + ".webp"]) < 195000, "What he needs for his first steps exceeds 195 kB");
  assert(weigh(visit.map(name => name + "-small.webp")) < 670000, "What comes when somebody moves the pointer exceeds 670 kB");
  assert(weigh(small) < 900000, "The pictures for the corner of the page exceed 900 kB");
  for (const name of small) assert(weigh([name]) < 112000, name + " exceeds 112 kB");
  assert(weigh(chat.map(name => name + ".webp")) < 810000, "The pictures for the chat on a phone exceed 810 kB");
  for (const name of large) assert(weigh([name]) < 280000, name + " exceeds 280 kB");
  assert.deepEqual(one, ["carry.webp", "steps-left.webp", "steps-right.webp", "runs.webp", "carry-2.webp"]);
  assert(weigh(["carry.webp", "carry-2.webp"]) < 520000, "The pictures for carrying him exceed 520 kB");
  assert(weigh(["steps-left.webp", "steps-right.webp", "runs.webp"]) < 360000, "The pictures for walking and running exceed 360 kB");
  // A film is loaded when he is about to need it, and mostly only one or two of them in a visit to a page. The large ones are for the chat.
  for (const [name, [sheet]] of Object.entries(written.films)) assert(weigh([`amr-${sheet}.webp`]) < (packs[`amr-${sheet}`][`${sheet}-1`].whole.scale > .3 ? 165000 : 95000), `The film "${name}" is too heavy`);
  assert(weigh(["amr.webp"]) < 12000, "The first picture on every page exceeds 12 kB");
  // Every page reads the first file, so the pictures of a new row belong in a pack of their own.
  assert(gzipSync(read("Assets/amr-natural/parts.json")).length < 98000, "What every page reads about his pictures exceeds 98 kB");
  for (const [name, list] of Object.entries(parts.packs)) {
    assert(sheets[name], "There is no sheet for the pack " + name);
    assert.deepEqual(Object.keys(packs[name]), list, `The pack ${name} has other pictures than parts.json says`);
    for (const body of list) assert.equal((bodies[body].whole || bodies[body].top).sheet, name, body + " lies in another sheet than its pack");
  }

  const pictures = { legs, head, ...faces, ...Object.fromEntries(Object.entries(arms).flatMap(([name, arm]) => [[name, arm], [name + ", upper arm", arm.upper || arm]])),
    ...Object.fromEntries(Object.entries(bodies).map(([name, { top, whole }]) => [name + ", body", top || whole])),
    ...Object.fromEntries(Object.entries({ ...parts.turns, ...parts.wear }).map(([name, picture]) => [name + ", head", picture])),
    ...Object.fromEntries(Object.entries(parts.blinks).map(([name, picture]) => [name + ", closed eyes", picture])) };
  // He is drawn on 1024 x 1536 and shown a little wider, so that no hand is cut off when he swings it. His soles are at 1406.
  const place = ([x, y]) => x >= 0 && x <= 1026 && y >= 0 && y < 1420;
  for (const [name, { sheet, at: [x, y, width, height], from: [left, top], scale }] of Object.entries(pictures)) {
    assert(sheets[sheet] && x >= 0 && y >= 0 && x + width <= sheets[sheet][0] && y + height <= sheets[sheet][1], name + " lies outside its sheet");
    // What carries him needs more room. It only comes in the corner of the page, where there is some over his head.
    const [, above, aside] = script.match(/above: (\d+), aside: (\d+)/).map(Number), film = sheet.startsWith("amr-"), right = left + width / scale, bottom = top + height / scale;
    // Around a drawing of a film there is an empty edge of up to 130 pixels. The ropes and the door are meant to go on beyond the picture.
    // Only when he jumps down with the arrow he falls below his floor, and the picture grows for it.
    assert(film ? left > -90 - aside - 130 && right < 1116 + aside + 130 && top > -12 - above - 130 && bottom < (sheet === "amr-461" ? 2000 : 1600) : ["air", "wind"].includes(sheet) ? left > -80 && right < 1100 && top > -above && bottom < 1420 : parts.one.includes(sheet) ? left > -80 && right < 1105 && top > 0 && bottom < (sheet === "carry" ? 1434 : 1500) : place([left, top]) && place([right, bottom]), name + " would be cut off");
  }
  for (const [name, { joints }] of Object.entries(arms)) assert(joints.length === 4 && joints.every(place), name + " needs a shoulder, an elbow, a wrist and a fingertip");
  for (const [name, { joints, whole, air }] of Object.entries(bodies)) {
    const film = whole?.sheet.startsWith("amr-"), wide = whole?.sheet === "wind" || air, place = ([x, y]) => x > (film ? -260 : wide ? -80 : 0) && x < (film ? 1260 : wide ? 1100 : 1026) && y > (film || whole?.sheet === "wind" ? -200 : 0) && y < (whole?.sheet === "amr-461" ? 1830 : film ? 1480 : 1420);
    for (const [limb, count] of [["spine", 2], ["armL", 4], ["armR", 4], ["legL", 4], ["legR", 4]]) assert(joints[limb]?.length === count && joints[limb].every(place), `${name} needs ${count} joints for ${limb}`);
  }
  for (const [name, face] of Object.entries(eyes)) assert(faces[face], `The eyes "${name}" need the face ${face}`);
  for (const [name, [face, much]] of Object.entries(mouths)) assert(faces[face] && much > 0 && much <= 1, `The mouth "${name}" needs the face ${face}`);
  for (const [name, row] of Object.entries(parts.reels)) {
    // A single drawing is a film as well, so that it doesn't tear on the way to it. It has to know how far it may be bent.
    if (row.still) assert(row.length === 2 && parts.ends[row[0][0]] <= .5 && row.film, `${name} has no measure for its drawing`);
    assert((row.still || row.length > 4) && row.every(([body], i) => bodies[body].air && (!i || row[i][1] > row[i - 1][1])), `The pictures of ${name} are not in order`);
  }
  // Every step takes its time and brings him forward, and from every end of the row he comes to a stand.
  for (const [name, [, size, ms, kind, bends, { from = 1, to = 8 } = {}]] of Object.entries(written.films)) {
    assert(size.length === 2 && ms.length === 8 && ms.every(time => time >= 40 && time < 2000) && ["film", "loop", "follow", "stills"].includes(kind) && from < to, `The film "${name}" is not complete`);
    assert(kind === "stills" || /^\d{18}$/.test(bends), `Nobody knows how far the drawings of "${name}" can be bent`);
  }
  assert.deepEqual(Object.keys(parts.gaits).sort(), ["carry-left", "carry-right", "line-left", "line-right", "moonwalk-right", "run-left", "run-right", "sneak-left", "sneak-right", "tow-right", "walk-left", "walk-right"]);
  for (const [name, { start, round, ends, film }] of Object.entries(parts.gaits)) {
    if (film) { assert(round.length === 8 && round.every(([body, time, far]) => bodies[body]?.air && time > 20 && far > 0), name + " needs a round of eight drawings"); continue; }
    assert(round.length === 8 && ends.length && ends.every(([after]) => after >= 0 && after < 8), name + " needs a round of eight pictures and an end");
    for (const [body, time, far] of [...start, ...round, ...ends.flatMap(([, steps]) => steps)]) assert(bodies[body]?.air && time > 20 && far > 0 && body.includes(name.slice(name.indexOf("-"))), `${name} can't go on with ${body}`);
  }
  for (const mouth of Object.keys(speech)) assert(mouths[mouth] || ["teeth", "pause"].includes(mouth), "He can't speak without the mouth " + mouth);
});

// The engine that moves him, with his real data and a stand-in for WebGL. more: what else is in parts.json.
function engine(gl, { clock = performance, more = {} } = {}) {
  const win = {}, world = createContext({
    window: win, document: { baseURI: "https://example.test/", createElement: () => ({ getContext: () => gl }), documentElement: root() }, navigator: {}, matchMedia: () => ({}), performance: clock, URL,
    fetch: async (url) => { const name = new URL(url).pathname.split("/").at(-1), data = natural(name); if (name === "parts.json") Object.assign(data.reels, more.reels); return { ok: true, json: async () => data }; },
    Image: class { width = 2048; height = 2048; async decode() {} }, Path2D: class {}, setTimeout,
  });
  runInContext("let seed = 7; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;", world);
  runInContext(read("Js/amr-parts.js"), world);
  return win.AmrParts;
}

test("what he seldom needs comes later, and makes room again", async () => {
  // Eight pictures make a row. film: plays it once, and he stays in the last one.
  const row = Array.from({ length: 8 }, (_, i) => ["drop-" + (i + 1), i * 100]), textures = new Set(), clock = { time: 1000, now: () => clock.time };
  const gl = standIn({ canvas: standIn({ width: 0, height: 0 }), createBuffer: () => ({}), createTexture: () => { const made = {}; textures.add(made); return made; }, deleteTexture: (texture) => textures.delete(texture) });
  const { load, bring, ready, has, read: next, figure, VIEW, REST } = engine(gl, { clock, more: { reels: { dropped: row } } }), context = standIn();
  await load();
  assert(has("lifted") && !ready("lifted"), "Nobody who only reads loads the pictures for carrying him");
  const amr = figure(), run = (ms) => { for (let time = 0; time < ms; time += 8) amr.step(8); amr.draw(context, VIEW, 120, 144, false); };
  amr.aim(next(REST, "film:dropped")[0]);
  run(400);
  assert(!row.some(([name]) => amr.now === name), "He shows a picture that isn't there");
  await bring(["lifted"]);
  assert(ready("lifted") && ready("whee") && !ready("sits"));

  const at = () => amr.now;
  amr.arrived();
  amr.aim(REST);
  run(800);
  amr.aim(next(REST, "film:dropped")[0]);
  const seen = [];
  for (let time = 0; time < 2400; time += 8) { amr.step(8); if (seen.at(-1) !== at()) seen.push(at()); }
  assert.deepEqual(seen.filter(name => name.startsWith("drop-")), row.map(([name]) => name).slice(-seen.filter(name => name.startsWith("drop-")).length), "The row is not in order");
  assert(seen.filter(name => name.startsWith("drop-")).length > 5, "He leaves out pictures of the row: " + seen);
  assert.equal(at(), "drop-8", "He stays in the last picture");
  amr.aim(REST);
  run(900);
  assert.equal(at(), "pocket");
  // A row that goes with a hand follows it softly.
  amr.aim(next(REST, "pose:drop-1")[0]);
  amr.follow("dropped", 0);
  run(500);
  amr.follow("dropped", 700);
  run(48);
  const early = at();
  run(700);
  assert(early !== "drop-8" && at() === "drop-8", "He jumps through the row");
  amr.fly();

  // The sheet he is in stays, and of the other packs the oldest go first. What he always needs is no pack.
  await bring(["steps-left", "heads"]);
  const before = textures.size;
  clock.time += 30000;
  run(8);
  await bring(["runs"]);
  assert(textures.size === before && ready("carry") && ready("runs"), "Nothing is ever given back");
  assert(!ready("steps-left") && ready("heads") && ready("core"), "The wrong pictures go");
  await bring(["steps-left"]);
  assert(ready("steps-left"), "They come again");
});

test("every reaction is complete and runs from beginning to end", async () => {
  // His data and all his movements are real. The pictures are stand-ins, and WebGL only looks at the numbers it gets.
  const bound = {}, drawn = new Set();
  let start = 0;
  const gl = standIn({
    canvas: standIn({ width: 0, height: 0 }), createBuffer: () => ({}), getParameter: () => bound.ELEMENT_ARRAY_BUFFER,
    bindBuffer: (kind, buffer) => { bound[kind] = buffer; }, bufferData: (kind, values) => { bound[kind].values = values; },
    vertexAttribPointer: (_, size, type, whole, stride, offset) => { if (size === 4) start = offset / 4; },
    drawElements: (_, count, type, offset) => {
      const order = bound.ELEMENT_ARRAY_BUFFER.values, knots = bound.ARRAY_BUFFER.values;
      assert(offset / 2 + count <= order.length, "draws more than there is");
      drawn.add(offset + ":" + count);
      for (const knot of order.subarray(offset / 2, offset / 2 + count)) assert(Math.abs(knots[start + knot * 5]) + Math.abs(knots[start + knot * 5 + 1]) < 5000, "loses a part of him");
    },
  });
  const gradient = () => ({ addColorStop() {} }), context = standIn({ createLinearGradient: gradient, createRadialGradient: gradient });
  const { load, bring, ready, read: next, figure, VIEW, REST, EXTRAS } = engine(gl);
  assert.equal(await load(), true);
  await bring(Object.keys(parts.sheets));
  await new Promise(setImmediate);

  assert.equal(Object.keys(written.reactions).length, 148);
  assert.equal(Object.keys(parts.reactions).length, 499);
  const used = new Set();
  for (const [name, { steps, still = 0, end, loop, drawn: film }] of Object.entries(parts.reactions)) {
    assert(ready(name), name + " waits for a picture that never comes");
    assert(steps[still] && end > steps.at(-1)[0] && (loop == null || steps[loop]), name + " has no still picture, no end or no loop");
    let state = REST;
    for (const [i, [time, words]] of steps.entries()) {
      const said = `${name}: "${words}" `, [then, moves] = next(state, words);
      assert(i ? time > steps[i - 1][0] : time === 0, said + "comes at the wrong time");
      assert.deepEqual(Object.keys(then), Object.keys(REST), said + "has an unknown word");
      for (const [key, value] of Object.entries(then)) if (typeof REST[key] === "number") assert(Number.isFinite(value), said + "needs a number for " + key);
      const lists = { body: parts.bodies, left: parts.arms, right: { pocket: 1, ...parts.arms }, eyes: parts.eyes, mouth: parts.mouths, head: { there: 1, ...parts.turns }, wear: parts.wear, fx: Object.fromEntries(EXTRAS.map(extra => [extra, 1])) };
      for (const [key, list] of Object.entries(lists)) { assert(!then[key] || list[then[key]], said + "asks for the unknown " + then[key]); used.add(then[key]); }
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
      if (time % (film ? 240 : 80)) continue;
      try { amr.draw(context, VIEW, 120, 144, false); } catch (error) { assert.fail(`${name} ${error.message} after ${time} ms`); }
    }
  }
  // How he points, looks, walks and rides depends on where to, so no reaction asks for these pictures.
  const heading = ["high", "left-low", "right-low", "low-right", "down-right"], hands = ["loose", "lifts-right", "opens-right", "loose-right", "leaves"];
  const chosen = new Set(["free", "point-up", "point-down", "skate-left", "skate-right", ...heading, ...hands, ...[...Object.values(parts.reels).flat(), ...Object.values(parts.gaits).flatMap(({ start = [], round, ends = [] }) => [...start, ...round, ...ends.flatMap(([, steps]) => steps)])].map(([body]) => body).filter(body => !used.has(body))]);
  for (const name of Object.keys({ ...parts.arms, ...parts.bodies, ...parts.turns, ...parts.wear })) assert(used.has(name) !== chosen.has(name), `The picture "${name}" is never shown`);

  // He follows the pointer with twenty heads, and each of them comes when he looks there.
  const heads = new Set(), views = Object.values(parts.turns).map(({ place }) => {
    const amr = figure();
    amr.aim(REST);
    for (let time = 0; time < 1400; time += 8) { if (time % 80 === 0) amr.look(0, 0, 0, 0, place); amr.step(8); }
    drawn.clear();
    amr.draw(context, VIEW, 120, 144, false);
    return [...drawn];
  });
  assert.equal(views.length, 20);
  for (const view of views) for (const net of view) if (views.filter(other => other.includes(net)).length === 1) heads.add(view);
  assert.equal(heads.size, 20, "Every head is seen somewhere");
  // Beside the chat he follows the pointer into the conversation, and looks at the visitor when it is behind him.
  const [atVisitor, behind, above, into] = [null, [-1, 0], [-1, -1], [1, 0]].map(place => {
    const amr = figure();
    amr.beside(true);
    amr.aim(next(REST, "pose:quarter-right")[0]);
    for (let time = 0; time < 1400; time += 8) { if (time % 80 === 0) amr.look(0, 0, 0, 0, place); amr.step(8); }
    drawn.clear();
    amr.draw(context, VIEW, 120, 144, false);
    return [...drawn].sort();
  });
  assert.deepEqual(behind, atVisitor, "He looks away from the chat");
  assert.deepEqual(above, atVisitor, "He looks away from the chat");
  assert.notDeepEqual(into, atVisitor, "He looks at the conversation");
  // Whoever keeps him still in the middle of a movement still sees his whole face.
  for (const busy of [amr => amr.move("notice", 1), amr => amr.hurry(2), () => {}]) {
    const amr = figure();
    amr.aim(REST);
    for (let time = 0; time < 800; time += 8) { amr.look(1, 1, .5, .3, [1, 0]); amr.step(8); }
    busy(amr);
    amr.jump();
    const eyes = [];
    amr.draw(standIn({ createLinearGradient: gradient, createRadialGradient: gradient, translate: (...to) => eyes.push(...to), setTransform: (...to) => eyes.push(...to), drawImage: (_, ...to) => eyes.push(...to), ellipse: (...to) => eyes.push(...to), arc: (...to) => eyes.push(...to) }), VIEW, 120, 144, false);
    assert(eyes.length && eyes.every(at => Math.abs(at) < 5000), "His eyes fly away when he stops");
  }
  // His lids go down before his head does.
  const [ahead, lower] = [0, .24].map(down => {
    const amr = figure();
    amr.aim(REST);
    for (let time = 0; time < 1400; time += 8) { if (time % 80 === 0) amr.look(0, 0, 0, 0, [0, down]); amr.step(8); }
    drawn.clear();
    amr.draw(context, VIEW, 120, 144, false);
    return new Set(drawn);
  });
  assert.equal([...lower].filter(net => !ahead.has(net)).length, 1, "He lowers his lids when he looks down a little");

  for (const [far, how] of [[-1484], [700], [-90], [130], [320], [-1484, { runs: true }], [2600, { runs: true }], [-1484, { board: true }], [1484, { board: true, rolling: true }], [-4600, { board: true, leaving: true }], [-3400, { board: true }], [-900, { gait: "sneak" }], [900, { gait: "sneak" }], [1400, { gait: "moonwalk" }]]) {
    const amr = figure();
    let arrived = false, last = 0, most = 0;
    amr.aim(REST);
    amr.stroll(far, () => { arrived = true; }, how);
    for (let time = 0; time < 6000; time += 8) {
      amr.step(8);
      if (arrived) break;
      most = Math.max(most, Math.abs(amr.gone - last));
      last = amr.gone;
      if (time % 80 === 0) amr.draw(context, VIEW, 120, 144, false);
    }
    assert(arrived && Math.abs(last - far) < 21, `He walks ${last} instead of ${far}`);
    assert(most < 40, "He never jumps on his way");              // the last few steps of 8 milliseconds are not counted: amr.walk() puts him exactly there
  }

  // While he is carried his shoes swing to the side, and on the floor they stand where they stood before.
  const hanging = figure(), shoes = () => [380, 480, 580, 680, 780].filter((x) => hanging.partAt(x, 1290) === "shoes").length;
  hanging.aim(REST);
  const wait = (ms) => { for (let time = 0; time < ms; time += 8) hanging.step(8); hanging.draw(context, VIEW, 120, 144, false); };
  wait(400);
  const stood = shoes();
  assert(stood > 0);
  hanging.swing(.42);
  wait(600);
  assert.notEqual(shoes(), stood);
  hanging.swing();
  wait(900);
  assert.equal(shoes(), stood);

  // He swings, flies and lands with the pictures that were drawn for it. Each of them comes, one after the other.
  const seen = (amr) => { drawn.clear(); amr.draw(context, VIEW, 120, 144, false); return new Set(drawn); };
  const posed = (body, ms = 600) => { const amr = figure(); amr.aim(next(REST, "pose:" + body)[0]); amr.swing(0); for (let time = 0; time < ms; time += 8) amr.step(8); return amr; };
  const others = new Set(["lifted-7", "drop-1"].flatMap(body => [...seen(posed(body))])), own = (body) => [...seen(posed(body))].filter(net => !others.has(net));
  for (const [move, rows] of [[(amr, time) => amr.swing(.44 * Math.sin(time / 1100 * 2 * Math.PI)), ["swing-out", "swing-back"]], ...["fly-left", "fly-right"].map(name => [(amr, time) => amr.fly(name, Math.min(1, time / 700)), [name]])]) {
    const amr = posed("lifted-7"), nets = new Set();
    for (let time = 0; time < (rows.length > 1 ? 9000 : 1000); time += 8) {
      move(amr, time);
      amr.step(8);
      for (const net of seen(amr)) nets.add(net);
    }
    const missing = rows.flatMap(row => parts.reels[row]).map(([body]) => body).filter(body => !own(body).some(net => nets.has(net)));
    assert.deepEqual(missing, [], rows + ": these pictures never come");
  }
  // The same when he walks and runs. Which pictures he stops with depends on how far he goes.
  for (const [name, { start, round, ends }] of Object.entries(written.gaits)) {
    const nets = new Set(), side = name.endsWith("left") ? -1 : 1;
    for (const far of name.startsWith("run") ? [2600] : [1040, 1320, 1480]) {
      const amr = figure();
      let there = false;
      amr.aim(REST);
      amr.stroll(side * far, () => { there = true; }, { runs: name.startsWith("run") });
      while (!there) { for (let i = 0; i < 4 && !there; i++) amr.step(8); for (const net of seen(amr)) nets.add(net); }
    }
    const missing = [...start, ...round, ...ends.flatMap(([, steps]) => steps)].map(([body]) => body).filter(body => !own(body).some(net => nets.has(net)));
    assert.deepEqual(missing, [], name + ": these pictures never come");
  }
  // The pictures he still needs on his way are not thrown away meanwhile.
  const runner = figure();
  runner.stroll(-900, () => {}, { runs: true });
  assert(runner.uses("runs") && !runner.uses("steps-right"), "In the middle of his run the pictures may go");
  // A film shows its eight drawings one after the other, and back again in the other order.
  const broken = [];
  for (const [name, [sheet, , ms, kind, , { from = 1, to = 8 } = {}]] of Object.entries(written.films)) for (const way of kind === "film" ? [name, name + "-back"] : []) {
    if (!parts.reels[way]) continue;
    const amr = figure(), order = Array.from({ length: to - from + 1 }, (_, i) => `${sheet}-${from + i}`), shown = [];
    amr.aim(next(REST, "film:" + way)[0]);
    for (let time = 0; time < ms.reduce((sum, t) => sum + t, 0) + 500; time += 8) { amr.step(8); if (shown.at(-1) !== amr.now && amr.now.startsWith(sheet + "-")) shown.push(amr.now); }
    if (way !== name) order.reverse();
    while (shown[0] !== order[0] && order.length > to - from - 1) order.shift();       // for the first ones he may still be on his way out of what he did before
    if (JSON.stringify(shown) !== JSON.stringify(order)) broken.push(way + ": " + shown.map(body => body.split("-")[1]).join(" "));
  }
  assert.deepEqual(broken, [], "These films leave out a drawing, or show one twice");
  // Nothing stops it: a sheet that arrives, a pointer that moves over the links, and the next round of what repeats.
  const course = (name, disturb = () => {}, from) => {
    const amr = figure(), asked = next(REST, `${name.startsWith("dances") ? "pose:" + parts.reels[name][0][0] + " reel:" : "film:"}${name}`)[0], hands = [];
    amr.aim(asked, from);
    for (let time = 0; time < 1900; time += 8) { disturb(amr, time, asked); amr.step(8); hands.push([amr.now, ...amr.place("left"), ...amr.place("right")]); }
    return hands;
  };
  for (const name of ["handshake", "greets-you", "dances-on-the-beat"]) {
    // Two of him never stand in quite the same way, so his hands may be a little off.
    const calm = course(name), off = (disturb) => Math.max(...course(name, disturb).map(([, ...at], i) => Math.max(...at.map((v, k) => Math.abs(v - calm[i][k + 1])))));
    assert(off((amr, time) => { if (time % 72 === 0) amr.arrived(); }) < 45, name + " stops when another sheet arrives");
    assert(off((amr, time) => { if (time > 200 && time < 900) amr.point([-300, 400 + time / 9]); }) < 45, name + " stops while the pointer moves");
    if (name.startsWith("dances")) assert(off((amr, time, asked) => { if (time === 1000) amr.aim(asked); }) < 45, name + " stops for the next round");
  }
  // And played again it begins again, or where it is told to.
  const twice = course("handshake", (amr, time, asked) => { if (time === 480) amr.aim(asked, 0); }).map(([body]) => body);
  assert(twice.lastIndexOf("294-2") > 60 && twice.lastIndexOf("294-8") > twice.lastIndexOf("294-2"), "The second time he only stands there");
  assert(!course("handshake", undefined, .6).some(([body]) => /-[123]$/.test(body)), "He was told to begin in the middle");
  // On the way from one picture to the next no joint jumps.
  const film = posed("drop-5"), at = () => film.partAt(500, 335);
  assert.equal(at(), "face");
  for (const body of ["touchdown-3", "touchdown-5", "drop-4", "thrown-4", "lifted-8"]) { film.aim(next(REST, "pose:" + body)[0]); for (let time = 0; time < 320; time += 16) { film.step(8); film.step(8); film.draw(context, VIEW, 120, 144, false); } }
  assert.equal(at(), "face");
});

test("the site only asks for reactions he knows", () => {
  const asked = new Set(), ask = (...chains) => { for (const name of chains.flat(3).flatMap(partsOf)) asked.add(name); }, WORDS = /'([a-z][a-z>*\d-]*)'/g;
  ask(runInNewContext(between("const TOUCHES", "  // -----") + between("const MOVED", "function mount(host") + "[...Object.values(TOUCHES).flat(), ...Object.values(MOVED), ...INVITES]"));
  for (const [, names] of read("Js/amr-answers.js").matchAll(/pose: (\[[^\]]+\]|'[^']+')/g)) for (const [, name] of names.matchAll(WORDS)) ask(name);
  for (const source of [script.slice(script.indexOf("function mount(host")), read("Js/mascot-assistant.js")]) {
    for (const [, words] of source.matchAll(/\b(?:answer|act|best|inTurn|play|react)\((?=([^()]*))/g)) for (const [, name] of words.matchAll(WORDS)) if (!name.endsWith("-")) ask(name);
    for (const [, name] of source.matchAll(/[?:] '([a-z-]+)'/g)) if (parts.reactions[name]) ask(name);
  }
  const { TOPICS, MEANINGS, ROLES, AFTER, PLAIN, FLIGHTS, TURNED, ASIDE, HOST, PASTIMES, CALM, FACES } = visitor().mind;
  ask(Object.values(TOPICS).flatMap(({ stays, press }) => [stays, press]), MEANINGS.map(([, names]) => names), PLAIN, FLIGHTS, CALM, [ROLES, AFTER, TURNED, ASIDE, HOST].map(Object.values), Object.values(PASTIMES).flat().flatMap(([, names]) => names).filter(name => name !== "leans"));
  // Sides, places, times, faces and a game are no reactions.
  const others = new Set([..."left right walk board door up down head moonwalk stands ball works waits knob".split(" "), ...Object.keys(PASTIMES), ...FACES]);
  // In the rest of that file they stand in lists such as ['cheer', 'jump'], or after a time or a question mark.
  const rest = mind.slice(mind.indexOf("function watch(host"));
  for (const [, names] of rest.matchAll(/\[((?:'[a-z][a-z>*\d-]*'(?:, )?)+)\]/g)) for (const [, name] of names.matchAll(WORDS)) if (!name.endsWith("-")) ask(name);
  for (const [, name] of rest.matchAll(/(?:\? |: |\d, |ANSWER, )'([a-z][a-z>*\d-]*)'/g)) if (!others.has(name) && !name.endsWith("-")) ask(name);
  for (const [, words] of rest.matchAll(/\b(?:hangs|lands)\(([^()]*)\)/g)) for (const [, name] of words.matchAll(WORDS)) ask(name);
  const games = read("Js/amr-games.js").replace(/^\s*\/\/.*$/gm, "");
  for (const [, name] of games.matchAll(WORDS)) if (name.includes("-") && !/^(?:amr|aria)-|-$/.test(name)) ask(name);
  assert(asked.size > 230);
  assert.deepEqual([...asked].filter(name => !parts.reactions[name] && !parts.sheets[name] && !parts.reels[name]), [], "The site asks for unknown reactions");
  // Every list has something that needs no film, for whoever comes with a slow connection.
  for (const list of [...MEANINGS.map(([, names]) => names).filter(names => names.length), ...Object.values(TOPICS).flatMap(({ stays, press }) => [stays, press]), ...Object.values(ROLES), ...Object.values(AFTER), PLAIN, ...FLIGHTS.flat(), ...Object.values(PASTIMES).flat().map(([, names]) => names)]) {
    assert(list.some(chain => partsOf(chain).every(name => parts.reactions[name] && !parts.reactions[name].drawn)), "Without a film he has nothing to do: " + list);
  }
  // Every movement is seen somewhere. Some names are put together from a side, a number or the place where he looks.
  const files = [script, mind, games, read("Js/mascot-assistant.js"), read("Js/amr-parts.js")].join("\n");
  for (const [, words] of files.matchAll(/'([^'\n]+)'/g)) for (const name of partsOf(words)) if (parts.reactions[name]) asked.add(name);
  for (const [name, way] of [["`face-${way}-${", /^face-/], ["'reaches-for-the-pointer-' +", /^reaches-for-the-pointer-/], ["'freezes-' +", /^freezes-/], ["`leans-on-the-${", /^leans-on-the-(?:left|right)-edge$/], ["'slides-' +", /^slides-(?:left|right)$/], ["'pushes-the-skateboard-' +", /^pushes-the-skateboard-/]]) {
    assert(files.includes(name), "Nobody asks for " + name);
    for (const one of Object.keys(parts.reactions)) if (way.test(one)) asked.add(one);
  }
  // What he does with the things of the page, see Js/amr-props.js. Whatever he does at a button, he knows how, and a film says where it is.
  const { LOOKS, BARE, HIS, WAITS, PRESS, PRESSES, VISITS, LOOKS_AT } = propsOf(), withThings = new Set(Object.values(written.films).flatMap(([sheet], i) => natural("amr-" + sheet + ".json").things ? [Object.keys(written.films)[i]] : []));
  const atThings = [...WAITS, ...PRESS].flatMap(([, names]) => names).concat(PRESSES, VISITS, LOOKS_AT).flatMap(partsOf), filmOf = name => name.replace(/-[1-8]$/, "");
  assert.deepEqual([...atThings, ...Object.keys(LOOKS), ...BARE, ...Object.keys(HIS)].filter(name => !withThings.has(filmOf(name))), [], "The page has nothing to do with these movements");
  assert.deepEqual([...atThings].filter(name => !parts.reactions[name]), [], "He doesn't know these movements");
  for (const name of atThings) asked.add(name);
  // Whatever looks like a movement in these files is one, wherever it stands.
  const known = name => parts.reactions[name] || parts.sheets[name] || parts.reels[name] || parts.reactions[name + "-1"] || parts.reactions[name + "-left"] || parts.reactions[name + "-right"];
  for (const path of ["Js/amr-mind.js", "Js/amr-props.js", "Js/amr-answers.js", "Js/mascot-assistant.js"]) for (const [, words] of read(path).replace(/^\s*\/\/.*$/gm, "").matchAll(/'([a-z][a-z>*\d-]*)'/g)) for (const name of partsOf(words)) {
    if (name.split("-").length > 2 && !name.endsWith("-") && !/^(?:amr|aria|ask|visually)-/.test(name)) assert(known(name), `${path} asks for "${name}", which doesn't exist`);
  }
  for (const look of new Set(Object.values(LOOKS))) assert(!look || read("Css/ask-amr.css").includes(".amr-prop-" + look), "Css/ask-amr.css doesn't say how his " + look + " looks");
  for (const [name, way] of [["'one-sign-for-each-topic-'", /^one-sign-for-each-topic-/], ["'makes-room-to-the-' +", /^makes-room-to-the-/]]) {
    assert(files.includes(name), "Nobody asks for " + name);
    for (const one of Object.keys(parts.reactions)) if (way.test(one)) asked.add(one);
  }
  for (const [name, [, , , , , { gait } = {}]] of Object.entries(written.films)) if (gait) asked.add(name);
  const silent = Object.keys(parts.reactions).filter(name => !asked.has(name) && !asked.has(name.replace(/-back$/, "")) && !["rest", "beside"].includes(name));
  assert.deepEqual(silent, [], "Nobody ever sees these reactions");
});

test("he knows every section and every career entry of the site", () => {
  const { TOPICS, PAGES, ROLES, AFTER } = visitor().mind;
  const pages = ["_index", "books", "agile-at-work-vol-2", "speaking", "mentoring", "agentic-banking", "speaker-kit", "ar"].map(name => read(name + ".html")).join("\n");
  const there = (selector) => selector.split(",").every(part => {
    const [, kind, name] = part.trim().match(/^([.#])([\w-]+)$/);
    return kind === "#" ? pages.includes(`id="${name}"`) || pages.includes(`id=${name}`) : new RegExp(`class="[^"]*(?<![\\w-])${name}(?![\\w-])`).test(pages);
  });
  for (const [name, { at }] of Object.entries(TOPICS)) for (const part of at.split(",")) assert(there(part), `No page has the section ${part} of "${name}"`);
  for (const [path, topic] of Object.entries(PAGES)) assert(TOPICS[topic] && statSync(file(path.slice(1) + ".html")).size, path + " has no topic");
  const entries = new Set([...read("_index.html").matchAll(/data-object="?([\w-]+)/g)].map(([, name]) => name));
  assert(entries.size > 20);
  assert.deepEqual(Object.keys(ROLES).sort(), [...entries].sort(), "Give every object of the career its part in ROLES");
  assert(Object.keys(AFTER).length);
});

test("the words on a link tell him what it is", () => {
  const { meaning } = visitor().mind;
  const said = (words) => meaning(words)?.find(chain => partsOf(chain).every(name => !parts.reactions[name].drawn)) ?? (meaning(words) ? "only a sign" : "nothing");
  for (const [words, name] of Object.entries({
    "Copy English bio": "catch", "نسخ النبذة": "catch", "Free EPUB": "catch", "Print or save as PDF": "catch", "Headshot (JPG, 400 × 400)": "catch",
    "Next session": "only a sign", "Later →": "only a sign", "Remove bookmark": "only a sign",
    "Leading Human–AI Teams on Amazon, opens in a new tab": "thanks", "Invite Amr to speak ↓": "meet", "دعوة للتحدث": "meet", "Book a mentoring session": "watch",
    "تواصل معي على لينكدإن": "call", "Listen on Spotify ↗": "headphones", "Watch on YouTube ↗": "look", "See 3 photos": "photo", "50%": "count", "Newsletters": "mail",
    "Try a 15-minute retrospective ↓": "sticky", "Read all 13 chapters free ↗": "read", "اقرأ الشرح بالعربية": "read", "LinkedIn": "love", "Bookmark": "catch", "Agile at Work": "sticky",
    "Calculate review time": "count", "Where should an AI agent stop?": "stop", "Chapter 8 to plan human review": "stop", "Recommendations": "shy",
    "AI & DevOps: Powering the Next Wave": "nothing", "Open in 3D · Agile at Work, Volume 2": "present", "Try the toolkit": "sticky",
    "View certificate": "medal", "Search the articles": "search", "Look inside": "present", "Mentoring": "watch", "Overview": "nothing",
  })) assert.equal(said(words), name, words);
});

test("the page moves him, and he lands when it stops", async () => {
  const { pass, scroll, played } = visitor({ height: 30000 });
  await pass(9000);
  await scroll(.3, 900);
  await scroll(1.2, 160);
  assert.deepEqual(played(), [], "Slow reading is no reason to fall");
  await scroll(1.4, 900);
  await pass(3000);
  assert.deepEqual(played(), ["fall", "land"]);
  await scroll(-1.4, 900);
  await pass(1000);
  assert.deepEqual(played(), ["duck", "rest"], "On the way up it presses him down");
  await scroll(3.4, 900);
  await scroll(1.2, 700, false);
  await pass(3000);
  assert.deepEqual(played(), ["glide", "land"], "A page that slows down is no reason for something new");
  await scroll(3.4, 900);
  await pass(3000);
  assert.deepEqual(played(), ["fly", "land"], "The umbrella and the book take turns");
  await scroll(6, 300);
  await pass(3000);
  assert.deepEqual(played(), ["glide", "land"], "A single flick doesn't make him run");
  await scroll(6, 1100);
  await pass(4000);
  assert.deepEqual(played(), ["fly", "run", "brake", "phew"], "After running he has to catch his breath");
  await scroll(-3.4, 900);
  await pass(3000);
  await scroll(-6, 5000);
  await pass(5000);
  assert.deepEqual(played(), ["soar", "land", "rocket", "run-back", "brake", "phew"], "Up again he runs the other way");
});

test("nothing of that keeps the visitor waiting", async () => {
  const { pass, scroll, press, played, control } = visitor({ height: 30000 });
  await pass(9000);
  await scroll(1.4, 900);
  await pass(400);
  assert.deepEqual(played(), ["fall", "land"]);
  press(control("Copy English bio"));
  assert.deepEqual(played(), ["catch"], "He answers while he lands");
});

test("he answers what is pressed, and has manners", async () => {
  const { pass, press, played, tell, world, control, amr } = visitor();
  await pass(9000);
  press(control("Copy English bio"));
  assert.deepEqual(played(), ["catch"]);
  press(control("Listen on Spotify"));
  assert.deepEqual(played(), [], "He finishes the first moment of an answer");
  await pass(400);
  assert.deepEqual(played(), ["headphones"], "The next answer had to wait, but it comes");
  await pass(5000);
  const next = control("Next event");
  for (let i = 0; i < 5; i++) { press(next); await pass(400); }
  assert.deepEqual(played(), ["~nod", "~beat", "wink", "~nod", "count"], "Again and again is mostly worth a sign");
  await pass(8000);
  for (let i = 0; i < 6; i++) { press(control("Next event")); await pass(200); }
  assert.equal(played().at(-1), "ears", "So many clicks are too loud for him");
  await pass(8000);

  const field = world.document.activeElement = control("", "input");
  world.document.dispatchEvent(Object.defineProperty(new Event("input"), "target", { value: field }));
  await pass(3000);
  assert.equal(tell(["wow"]), false, "He keeps still while somebody types");
  await pass(1200);
  assert.equal(tell(["idea"]), true, "But not for as long as the cursor stands in a field");
  await pass(5000);
  played();
  world.document.activeElement = null;
  world.document.elementFromPoint = () => control("A viewer lies over him");
  assert.equal(tell(["wow"]), false, "Nobody would see him");
  world.document.elementFromPoint = () => world.host;
  world.free = false;
  assert.equal(tell(["wow"]), false);
  world.free = true;
  amr.playing = "pat";                                  // a finger is on him, or the chat has asked for something
  assert.equal(tell(["wow"]), false, "He doesn't interrupt what he was asked for");
  played();
  press(control("Listen on Spotify"));
  assert.deepEqual(played(), ["rest", "whistle"], "But what the visitor presses next comes first");
  await pass(5000);
  played();
  assert.equal(tell(["wow", "clap"]), true);
  await pass(5000);
  assert.equal(tell(["wow", "clap"]), true);
  assert.deepEqual(played(), ["wow", "clap"], "He takes turns");
});

test("he remembers on the next page, and what he remembers stays small", async () => {
  const first = visitor({ path: "/books" });
  first.watching.welcome();
  await first.pass(40000);
  assert.equal(first.played()[0], "hello");
  assert.equal(first.watching.interest(), "books");
  first.watching.stop();
  const second = visitor({ path: "/speaking", store: first.store });
  second.watching.welcome();
  await second.pass(3000);
  assert.deepEqual(second.played(), ["microphone"], "He goes on instead of greeting again");
  second.watching.stop();
  assert.deepEqual(Object.keys(second.store.session), ["amr-visit-v1"]);
  assert.deepEqual(Object.keys(second.store.local), ["amr-visitor-v1"]);
  const kept = JSON.parse(second.store.local["amr-visitor-v1"]);
  assert.deepEqual(Object.keys(kept), ["day", "days", "played"], "Only the day, on how many he came, and what he has done already");
  assert(kept.played.includes("hello") && kept.played.at(-1) === "microphone" && new Set(kept.played).size === kept.played.length);
  const later = visitor({ store: { session: {}, local: { "amr-visitor-v1": JSON.stringify({ day: "Mon Dec 21 2026", played: ["read", "books"] }) } } });
  later.watching.welcome();
  await later.pass(3000);
  assert.deepEqual(later.played(), ["welcome-back"]);
  assert.equal(later.tell(["read", "books", "thumbs"]), true);
  assert.deepEqual(later.played(), ["thumbs"], "The next visit goes on with what he has not done yet");
  await later.pass(3000);
  later.watching.stop();
  assert.equal(await later.pass(60000), 0, "Nothing goes on after he has stopped");
});

test("he walks into the page, steps aside, and comes along to the next page", async () => {
  const { pass, press, control, played, world, host, amr, watching, store } = visitor({ path: "/speaking", store: { session: { "amr-visit-v1": '{"seen":["talks"]}' }, local: {} } });
  const place = () => Number.parseFloat(host.style.kept["--amr-shift"] || 0);
  Object.assign(amr, { walks: () => true, async walk(far, move, how) { played.log.push((how.board ? "ride " : how.runs ? "run " : "walk ") + Math.round(far)); amr.playing = "walk"; for (const part of [.5, 1]) { await new Promise(done => world.setTimeout(done, 400)); move(far * part); } amr.playing = ""; return true; } });
  host.classList.add("amr-outside");
  watching.welcome();
  await pass(2500);
  assert.deepEqual(played(), ["walk -109", "hello"]);
  assert(!host.classList.contains("amr-outside") && host.style.kept["--amr-walk"] === "0.0px");
  await pass(3000);

  // He stands in front of a button, as long as he is in his corner.
  const button = { ...control("Next session"), getBoundingClientRect: () => ({ left: 910, right: 954, top: 580, bottom: 624, width: 44, height: 44 }) };
  world.document.elementsFromPoint = (x, y) => x > 910 && x < 954 && y > 580 && y < 624 ? [host, button] : [host];
  Object.assign(button, { closest: () => button });
  world.window.dispatchEvent(new Event("resize"));
  await pass(2500);
  assert.deepEqual(played(), ["walk -96"]);
  assert.equal(place(), -96);
  world.document.elementsFromPoint = () => [host];
  world.window.dispatchEvent(new Event("resize"));
  await pass(2500);
  assert.deepEqual(played(), ["walk 96"]);
  for (const [far, how] of [[-300, "run -300"], [300, "run 300"]]) {
    watching.step(far, 0);
    await pass(2500);
    assert.deepEqual(played(), [how], "Farther than a few steps he runs");
  }

  // Where only his name lies over a button, he stays and the name goes.
  const name = { left: 902, top: 694, right: 976, bottom: 720, width: 74, height: 26 };
  host.querySelector = () => ({ getBoundingClientRect: () => ({ ...name, left: name.left + place(), right: name.right + place() }) });
  const arrow = { getBoundingClientRect: () => ({ left: 880, right: 924, top: 690, bottom: 734, width: 44, height: 44 }), closest: () => arrow };
  world.document.elementsFromPoint = (x, y) => x > 880 && x < 924 && y > 690 && y < 734 ? [host, arrow] : [host];
  for (const there of [true, false]) {
    if (!there) world.document.elementsFromPoint = () => [host];
    world.window.dispatchEvent(new Event("resize"));
    await pass(2500);
    assert.equal(host.classList.contains("amr-nameless"), there);
    assert.equal(place(), 0);
  }
  played();

  const link = Object.assign(control("Books"), { href: "https://example.test/books", target: "" });
  press(link);
  await pass(500);
  world.window.dispatchEvent(new Event("pagehide"));
  assert.deepEqual(played(), ["ride -420"]);
  assert(host.classList.contains("amr-rides") && place() === 0, "He rolls away, and his name stays");
  assert.equal(JSON.parse(store.session["amr-visit-v1"]).rides, "board");
  watching.stop();

  const next = visitor({ path: "/books", store });
  Object.assign(next.amr, { walks: () => true, async walk(far, move, how) { next.played.log.push(`${how.rolling ? "rolls in" : "walks"} ${Math.round(far)}`); move(far); return true; } });
  next.host.classList.add("amr-outside");
  next.watching.welcome();
  await next.pass(2500);
  assert.deepEqual(next.played(), ["rolls in -109", "books"], "On the next page he comes in on his board");
  assert.equal(JSON.parse(store.session["amr-visit-v1"]).rides, "");
});

test("the visitor carries him, and he stays where he is put", async () => {
  const { pass, played, control, world, host, amr, watching, store } = visitor();
  const place = () => ["--amr-shift", "--amr-lift"].map((name) => Number.parseFloat(host.style.kept[name] || 0));
  const resize = async () => { world.window.dispatchEvent(new Event("resize")); await pass(2500); };
  // Where the pointer goes, 16 milliseconds from one place to the next.
  const carry = async (...points) => {
    world.free = false;                   // a hand is on him, see Js/amr-sprite.js
    assert.equal(watching.carry({ clientX: 940, clientY: 600, pointerType: "mouse" }), true);
    for (const [x, y, ms] of points) { watching.follow(x, y); await pass(ms); }
  };
  const drop = async () => { world.free = true; watching.drop(); await pass(3000); };
  await pass(9000);
  played();

  await carry([900, 580, 16], [860, 565, 16], [820, 550, 16], [780, 535, 16], [740, 520, 16], [720, 508, 16], [700, 500, 50]);
  assert(host.classList.contains("amr-carried"));
  assert(amr.swings < -.2, "He goes to the left, so his legs stay behind on the right");
  await pass(1200);
  assert(Math.abs(amr.swings) < .01, "And hang down when the pointer rests");
  assert.deepEqual(place(), [-240, -112], "A little above the place where he will stand");
  assert.deepEqual(played(), ["lifted"], "He is surprised, and swings");
  assert.equal(watching.answer(["hello"]), false, "And nothing else matters to him now");
  await drop();
  assert.deepEqual([place(), amr.swings, host.classList.contains("amr-carried")], [[-240, -100], undefined, false]);
  assert.deepEqual(played(), ["set-down"]);
  assert.equal(amr.flights.length, 0, "Whoever is put down gently doesn't fly");

  // From there he steps aside for a button, and comes back.
  const button = { ...control("Next session"), getBoundingClientRect: () => ({ left: 670, right: 714, top: 480, bottom: 524, width: 44, height: 44 }) };
  Object.assign(button, { closest: () => button });
  world.document.elementsFromPoint = (x, y) => x > 670 && x < 714 && y > 480 && y < 524 ? [host, button] : [host];
  await resize();
  assert.deepEqual(place(), [-336, -100]);
  world.document.elementsFromPoint = () => [host];
  await resize();
  assert.deepEqual(place(), [-240, -100]);

  // On the next page he stands there as well, and on a smaller screen as near to it as he can.
  world.window.dispatchEvent(new Event("pagehide"));
  assert.deepEqual(JSON.parse(store.session["amr-visit-v1"]).home, [-240, -100]);
  watching.stop();
  assert.deepEqual(place(), [-240, -100], "Also when he has to keep still");
  const next = visitor({ path: "/books", store });
  Object.assign(next.host.style.kept, { "--amr-shift": "-240px", "--amr-lift": "-100px" });
  const there = () => ["--amr-shift", "--amr-lift"].map((name) => Number.parseFloat(next.host.style.kept[name]));
  await next.pass(6000);
  assert.deepEqual(there(), [-240, -100]);
  Object.assign(next.world, { innerWidth: 300, innerHeight: 300 });
  next.world.window.dispatchEvent(new Event("resize"));
  await next.pass(2500);
  assert.deepEqual(there(), [-192, -36]);

  // With the keys he goes step by step, and back to his corner at once.
  Object.assign(next.world, { innerWidth: 1000, innerHeight: 800 });
  assert.equal(next.watching.step(-96, 0), true);
  await next.pass(1000);
  assert.deepEqual(there(), [-288, -100]);
  next.watching.step(0, -96);
  await next.pass(1000);
  assert.deepEqual(there(), [-288, -196]);
  next.amr.flights.length = 0;
  next.played();
  next.amr.rest();
  next.watching.step();
  assert.deepEqual(next.amr.flights, [["hop-right", 0, 600]], "Down to the right he hops, with the pictures that were drawn for it");
  assert(next.host.classList.contains("amr-gathers"), "And he goes when he has gathered himself");
  await next.pass(1000);
  assert.deepEqual(there(), [0, 0]);

  // Nobody can lose him: he stays on the screen, and near his corner he goes all the way back.
  const last = visitor(), at = () => ["--amr-shift", "--amr-lift"].map((name) => Number.parseFloat(last.host.style.kept[name]));
  for (const [x, y, where] of [[-900, -900, [-892, -524]], [2000, 2000, [0, 0]], [-300, 600, [-892, 0]], [920, 590, [0, 0]]]) {
    const [x0, y0] = last.host.style.kept["--amr-shift"] ? at() : [0, 0];
    last.watching.carry({ clientX: 940 + x0, clientY: 600 + y0, pointerType: "mouse" });
    last.watching.follow(x, y);
    await last.pass(900);
    last.watching.drop();
    await last.pass(3000);
    assert.deepEqual(at(), where);
  }
});

test("on the Arabic page he stands on the left", async () => {
  const store = { session: { "amr-visit-v1": '{"greeted":true,"seen":["me"],"home":[-240,-100]}' }, local: {} };
  const { pass, control, world, host, watching } = visitor({ path: "/ar", rtl: true, store });
  const place = () => ["--amr-shift", "--amr-lift"].map((name) => Number.parseFloat(host.style.kept[name] || 0));
  const button = { ...control("احجز"), getBoundingClientRect: () => ({ left: 34, right: 78, top: 580, bottom: 624, width: 44, height: 44 }) };
  Object.assign(button, { closest: () => button });
  world.document.elementsFromPoint = (x, y) => x > 34 && x < 78 && y > 580 && y < 624 ? [host, button] : [host];
  await pass(8000);
  assert.deepEqual(place(), [96, 0], "He steps aside to the middle, and what was his place on the other pages doesn't count here");
  world.document.elementsFromPoint = () => [host];
  world.window.dispatchEvent(new Event("resize"));
  await pass(2500);
  assert.deepEqual(place(), [0, 0]);
  watching.step(-96, 0);
  await pass(1000);
  assert.deepEqual(place(), [-14, 0], "Farther to the left he would leave the screen");
  watching.step(214, 0);
  await pass(1000);
  world.window.dispatchEvent(new Event("pagehide"));
  const { left, at, home, homeLeft } = JSON.parse(store.session["amr-visit-v1"]);
  assert.deepEqual({ left, at, home, homeLeft }, { left: true, at: 200, home: [-240, -100], homeLeft: [200, 0] }, "He has a place on each side");
  watching.stop();
  // The page keeps a lane free for him, and it has to be on his side.
  assert.match(read("Css/ask-amr.css"), /\[dir=rtl\] \.amr-launcher \{\s*right: auto;\s*left:/);
  assert.match(read("Css/arabic.css"), /\.actions \{ padding-inline-end: 6\dpx/);
  assert.doesNotMatch(read("Css/arabic.css"), /padding-inline-start: 6\dpx/);
});

test("he judges a sum when it is done, and is glad about trophies that can be seen", async () => {
  const { pass, played, world } = visitor({ path: "/agentic-banking" }), { document: doc, window: win } = world;
  const sum = (detail) => { win.dispatchEvent(new Event("keydown")); doc.dispatchEvent(new CustomEvent("amr:review", { detail })); };
  await pass(9000);
  played();
  for (const spare of [4, -2, 3, -9]) { sum({ spare, load: 1 - spare / 20 }); await pass(300); }
  assert.deepEqual(played(), [], "Nobody wants a verdict on every digit");
  await pass(500);
  assert.deepEqual(played(), ["oops"]);
  await pass(5000);
  win.dispatchEvent(new CustomEvent("AmrOS:AchievementUnlocked", { detail: { id: "explorer_certs" } }));
  await pass(1000);
  assert.deepEqual(played(), [], "This trophy came without a word");
  win.dispatchEvent(new Event("amr:prize"));
  assert.deepEqual(played(), ["cheer"]);
  assert.match(read("Js/gamification.js"), /showNotice\(title[\s\S]{1,400}dispatchEvent\(new Event\('amr:prize'\)\)/, "Js/gamification.js says so when the message appears");
});

test("in Ramadan he drinks nothing during the day", () => {
  const { fasting, may } = runInNewContext(between("const TOUCHES", "  // -----") + "({ fasting, may })");
  for (const [date, fasts] of [[[2027, 1, 7, 12], false], [[2027, 1, 8, 12], true], [[2027, 1, 20, 9], true], [[2027, 1, 20, 3], false], [[2027, 1, 20, 20], false], [[2027, 2, 9, 12], false]]) assert.equal(fasting(new Date(...date)), fasts, String(new Date(...date)));
  assert.equal(may("hello"), true);
  for (const name of Object.keys(parts.reactions)) if (/coffee|:sip|glass-of-tea|biscuits/.test(name + JSON.stringify(parts.reactions[name].steps)) && name !== "headphones") assert(between("const FOOD", ";").includes(`'${name}'`), name + " drinks as well");
});

test("over the edge of a card he sits down, until the page moves or he has something to do", async () => {
  // The visitor puts him down with his soles 14 pixels under the edge of something that lies there.
  const put = async (style, tag = "DIV") => {
    const it = visitor({ path: "/speaker-kit" }), { pass, world, host, watching } = it, lift = () => Number.parseFloat(host.style.kept["--amr-lift"] || 0);
    const figure = { getBoundingClientRect: () => ({ left: 890, right: 988, width: 98, top: 562 + lift(), height: 130, bottom: 692 + lift() }) };      // his soles are at .981 of it
    const card = { tagName: tag, contains: () => false, closest: () => null, matches: () => false, getBoundingClientRect: () => ({ left: 100, right: 900, width: 800, top: 562 + 130 * .981 - 14 - 300, bottom: 900, height: 600 }) };
    host.querySelector = (selector) => selector === ".amr-figure" ? figure : null;
    world.document.elementsFromPoint = () => [host, card];
    world.getComputedStyle = (el) => el === card ? { backgroundColor: "rgba(0, 0, 0, 0)", backgroundImage: "none", borderTopWidth: "0px", boxShadow: "none", ...style } : { right: "22px", bottom: "108px" };
    await pass(9000);
    it.played();
    world.free = false;
    watching.carry({ clientX: 940, clientY: 600, pointerType: "mouse" });
    watching.follow(800, 300);
    await pass(900);
    world.free = true;
    watching.drop();
    await pass(400);
    return Object.assign(it, { lift, seat: () => host.style.kept["--amr-seat"] });
  };
  const sitting = await put({ borderTopWidth: "1px" });
  assert.deepEqual(sitting.played().slice(-2), ["set-down", "sits"]);
  assert.equal(sitting.lift(), Math.round(10 * (-300 + 130 * (.981 - .675) - 14)) / 10, "His seat is on the edge");
  assert(sitting.seat());
  await sitting.scroll(1, 100);
  await sitting.pass(100);
  assert(sitting.played().includes("gets-up"), "He gets up when the page moves");
  assert.deepEqual([sitting.lift(), sitting.seat()], [-300, undefined], "And stands where the visitor has put him");

  const called = await put({ backgroundColor: "rgb(255, 255, 255)" });
  assert(called.seat());
  called.played();
  assert.equal(called.tell(["hello"]), true);
  assert.deepEqual([called.played(), called.lift(), called.seat()], [["rest", "hello"], -300, undefined], "For an answer he gets up at once");
  assert((await put({}, "IMG")).seat(), "Every picture has an edge");
  assert(!(await put({})).seat(), "He never sits on something that nobody can see");
});

test("he kicks when he goes up and down quickly, and flies when he is thrown", async () => {
  const { pass, played, world, host, amr, watching } = visitor();
  const place = () => ["--amr-shift", "--amr-lift"].map((name) => Number.parseFloat(host.style.kept[name] || 0));
  await pass(9000);
  played();
  world.free = false;
  watching.carry({ clientX: 940, clientY: 600, pointerType: "mouse" });
  for (let y = 600; y > 200; y -= 22) { watching.follow(930, y); await pass(16); }
  assert.deepEqual(played(), ["lifted", "whee"]);
  await pass(900);
  assert.deepEqual(played(), ["hangs"], "Then he hangs quietly again");
  watching.follow(600, 400);
  await pass(900);
  played();
  // Thrown to the left: he flies on in a bow, with every picture after the other, and lands on both feet.
  for (let x = 600; x > 470; x -= 26) { watching.follow(x, 400); await pass(16); }
  const [from] = place();
  world.free = true;
  watching.drop();
  const way = [];
  for (let time = 0; time < 900; time += 16) { await pass(16); way.push(place()); }
  const highest = Math.min(...way.map(([, y]) => y)), [to, floor] = place();
  assert(to < from - 90, `He only flies ${from - to} pixels`);
  assert(highest < floor - 30, "He flies in a bow");
  assert(way.every(([x], i) => !i || x <= way[i - 1][0] && way[i - 1][0] - x < 60), "He never jumps on his way");
  assert(amr.flights.length > 20 && amr.flights.every(([name, at], i) => name === "fly-left" && at <= 1 && (!i || at >= amr.flights[i - 1][1])));
  assert.deepEqual(played(), ["whee", "touchdown"]);
  // Caught in the air he hangs again, and with a throw to the right his face is not mirrored: other pictures come.
  amr.flights.length = 0;
  world.free = false;
  watching.carry({ clientX: 940 + to, clientY: 600 + floor, pointerType: "mouse" });
  for (let x = 940 + to; x < 940 + to + 160; x += 26) { watching.follow(x, 400); await pass(16); }
  watching.drop();
  await pass(200);
  assert.equal(amr.flights[0][0], "fly-right");
  assert(played().includes("whee-right"));
  assert.equal(watching.carry({ clientX: 700, clientY: 400, pointerType: "mouse" }), true);
  amr.flights.length = 0;
  await pass(600);
  assert.equal(amr.flights.length, 0);
  assert(host.classList.contains("amr-carried"));
  world.free = true;
  watching.drop();
  await pass(2000);
  assert(!host.classList.contains("amr-carried"));
});

test("he pushes and pulls while something is dragged", async () => {
  const { pass, played, world, control } = visitor();
  await pass(9000);
  const scene = { ...control("", "canvas"), closest: (selector) => /canvas/.test(selector) ? scene : null };
  const point = (type, x) => world.document.dispatchEvent(Object.defineProperties(Object.assign(new Event(type), { clientX: x, clientY: 300, isPrimary: true, buttons: 1, pointerType: "mouse" }), { target: { value: scene } }));
  point("pointerdown", 700);
  for (let x = 700; x > 400; x -= 12) { point("pointermove", x); await pass(30); }
  assert.deepEqual(played(), ["~dip", "push"]);
  for (let x = 400; x < 760; x += 12) { point("pointermove", x); await pass(60); }
  assert.deepEqual(played(), ["pull"]);
  world.window.dispatchEvent(Object.defineProperties(Object.assign(new Event("pointerup"), { clientX: 760, clientY: 300, isPrimary: true, pointerType: "mouse" }), { target: { value: scene } }));
  assert.deepEqual(played(), ["rest"]);
});

test("he holds a button down for as long as the visitor does", async () => {
  // Beside this link there is room for him.
  let feet = [939, 690];
  const stage = (name, thing) => thing ? { el: thing, x: 200, y: 690, size: 1, fixed: false } : null, nothing = () => {};
  const props = { stage, stand: () => feet, about: nothing, show: nothing, clear: nothing, reach: () => [200, 830], waits: () => [], press: () => [], inRow: () => false, VISITS: [], LOOKS_AT: [], LOOKS: {}, film: "" };
  const { pass, played, world, control, amr, tell } = visitor({ films: true, tools: { watch: () => props } });
  const link = control("Read the book");
  const point = (type, target) => target.dispatchEvent(Object.defineProperties(Object.assign(new Event(type), { clientX: 140, clientY: 620, isPrimary: true, button: 0, buttons: 1, pointerType: "mouse" }), { target: { value: link } }));
  await pass(9000);
  point("pointermove", world.document);
  await pass(5000);
  assert(tell(["polishes-the-button"], undefined, link), "He goes there to polish it");
  await pass(1500);
  feet = [200, 690];
  amr.flights.length = 0;
  point("pointerdown", world.document);
  await pass(1400);
  assert.deepEqual([amr.flights.at(-1), amr.follows.at(-1), amr.held], [["holds-it-down", 0], ["holds-it-down", 1], "holds-it-down"], "He braces on it, and nothing lets him go");
  played();
  point("pointerup", world.window);
  await pass(700);
  assert(played().includes("springs-back-up"), "And comes up with it again");
});

test("with the drawn movements there he does the same things in whole films", async () => {
  const { pass, scroll, press, played, control, amr } = visitor({ height: 30000, films: true });
  await pass(9000);
  played();
  await scroll(.3, 900);
  assert(amr.follows.length && amr.follows.every(([name, much]) => name === "stands-in-the-wind" && much >= 0 && much <= 1), "While the page moves slowly he stands in the wind");
  assert.deepEqual(played(), []);
  await pass(1000);
  await scroll(1.4, 900);
  await pass(3000);
  assert.deepEqual(played(), ["falls-and-paddles", "lands-with-two-steps"]);
  await scroll(3.4, 900);
  await pass(3000);
  assert.deepEqual(played(), ["takes-off-on-the-book", "takes-off-on-the-book-back"], "From what carried him he comes down on the same way");
  await scroll(3.4, 900);
  await pass(3000);
  assert.deepEqual(played(), ["slides-down-the-rope", "stumbles-and-saves-it"], "The page has stopped at once, so he stumbles");
  await scroll(6, 1100);
  await pass(4000);
  assert.deepEqual(played().slice(-3), ["run", "stumbles-and-saves-it", "phew"], "After a run he never runs back");
  await pass(8000);
  played();
  press(control("Copy English bio"));
  await pass(6000);
  assert.deepEqual(played(), ["catch", "safe-in-the-jacket"], "What he has caught goes into his jacket");
  press(control("Contact"));
  await pass(6000);
  assert.deepEqual(played(), ["gives-you-his-card"], "Whoever asks for his card doesn't wait until he has looked for it");
  press(control("Download"));
  await pass(600);
  press(control("Share"));
  await pass(6000);
  assert.deepEqual(played(), ["catch", "paper-plane"], "The visitor's next click comes before the rest of what he does");
});

test("he leaves for another page once, and comes back when the visitor does", async () => {
  const { pass, scroll, press, played, control, world, host, tell } = visitor({ height: 30000, films: true });
  const link = Object.assign(control("Speaking"), { href: "https://example.test/speaking", target: "" }), back = () => world.window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
  await pass(9000);
  played();
  press(link);
  await pass(250);
  press(link);
  await pass(1000);
  assert.deepEqual(played(), ["leaves-through-the-door"], "With a second click he doesn't leave twice");
  world.window.dispatchEvent(new Event("pagehide"));
  back();
  await scroll(.3, 100, false);
  await pass(4000);
  assert(played().includes("comes-out-of-the-door"), "Also when the page is scrolled at once");
  assert.equal(host.style.getPropertyValue("--amr-walk"), "0.0px");
  await pass(3000);
  assert.equal(tell(["nod"]), true, "And then he answers again");
});

test("what he shows with his hands is where the visitor looks for it", () => {
  assert.match(visitor().mind.TOPICS.kit.stays[0], /^shows-you-this-one-left/, "The page is to the left of his corner");
  assert.match(visitor({ rtl: true }).mind.TOPICS.kit.stays[0], /^please-come-in/, "And on the Arabic page to the right");
  // The hand of a clock: the first drawing is twelve o'clock, and the others follow all the way round.
  const { bodies } = JSON.parse(read("Assets/amr-natural/amr-313.json"));
  for (let i = 0; i < 8; i++) {
    const { armL, armR } = bodies[`313-${i + 1}`].joints, off = [armL[3], armR[3]].map(([x, y]) => { const turn = Math.atan2(x - 513, 520 - y) * 180 / Math.PI - i * 45; return Math.abs(turn - 360 * Math.round(turn / 360)); });
    assert(Math.min(...off) < 25, `Drawing ${i + 1} doesn't reach for ${i * 45} degrees`);
  }
});

test("the three games in the chat are those that he knows, and stay on the page", () => {
  const win = {};
  runInNewContext(read("Js/amr-games.js"), { window: win, document: root(), matchMedia: () => ({}), performance });
  const { KINDS, TOUCH } = win.AmrGames, chat = read("Js/mascot-assistant.js");
  for (const kind of KINDS) assert(chat.includes(`data-play="${kind}"`), "There is no button for " + kind);
  for (const [film, { at, ms }] of Object.entries(TOUCH)) assert(parts.reactions[film]?.drawn && at.every(Number.isFinite) && ms < parts.reactions[film].end, "The ball doesn't meet him in " + film);
  assert(read("Js/amr-mind.js").includes("Js/amr-games.js") && script.includes("amr-games"), "Nobody loads the games");
});

test("nobody has to wait for his answer", async () => {
  const { pass, scroll, press, played, tell, world, control, amr } = visitor();
  const looks = [], doc = world.document;
  amr.look = (x, y) => looks.push([x, y]);
  let at = [500, 100];
  const event = (type, target) => doc.dispatchEvent(Object.defineProperties(Object.assign(new Event(type), { clientX: at[0], clientY: at[1], isPrimary: true, buttons: 0, pointerType: "mouse" }), { target: { value: target } }));
  // The pointer goes there in so many milliseconds. Every 16 the page is told where it is, and what lies under it.
  async function move(to, ms, over) {
    const from = at, count = Math.round(ms / 16);
    for (let i = 1; i <= count; i++) { at = from.map((x, k) => x + (to[k] - x) * i / count); event("pointermove", over(at)); await pass(16); }
  }
  const nothing = { closest: () => null }, links = [control("Overview"), control("Books"), control("Speaking"), control("Mentoring")];
  const list = ([x, y]) => y < 200 ? nothing : links[Math.min(3, Math.floor(y / 100) - 2)];
  await pass(9000);

  await move([500, 660], 180, list);
  assert.deepEqual(played(), [], "He doesn't point at links that the pointer only passes");
  await pass(80);
  assert.deepEqual(played(), ["there"], "Where it stops, he points at once");
  await move([500, 250], 500, list);
  await pass(400);
  assert.deepEqual(played(), ["there"], "While his arm is up he goes on to the next link");
  await move([500, 100], 60, list);
  await pass(1500);
  await move([500, 350], 120, list);
  await pass(120);
  assert.deepEqual(played(), ["there"], "He doesn't need a long break");

  at = [500, 350];
  event("pointerdown", links[1]);
  assert.deepEqual(played(), ["~dip"], "He feels a press while the finger is still down");
  press(links[1]);
  assert.equal(played().length, 1, "And answers when it is a click");
  await pass(8000);
  played();

  // A single turn of the mouse wheel: 90 pixels in a tenth of a second.
  looks.length = 0;
  await scroll(1.1, 100);
  assert(looks.length && looks[0][1] > 800, "He looks down with the page");
  await pass(190);
  await scroll(1.1, 100);
  assert(looks.every(([, y]) => y > 800), "And he doesn't look up between two turns of the wheel");
  await scroll(-1.1, 60);
  assert(looks.at(-1)[1] < 400, "And up again");
  await pass(9000);
  played();

  const field = Object.assign(control("", "input"), { value: "", matches: (selector) => selector.startsWith("input:not") });
  doc.activeElement = field;
  const letter = async () => { field.value += "a"; doc.dispatchEvent(Object.defineProperty(new Event("input"), "target", { value: field })); await pass(150); };
  await letter();
  assert.deepEqual(played(), []);
  await letter();
  assert.deepEqual(played(), ["type"], "From the second letter on he types along");
  await letter();
  await letter();
  assert.deepEqual(played(), ["~tap", "~tap"]);
  await pass(1200);
  assert.deepEqual(played(), ["rest"], "And stops with the visitor");
  doc.activeElement = null;
  assert.equal(tell(["type"]), true);
  await pass(5000);
  assert.equal(amr.playing, "", "Without a visitor who types he puts the laptop away himself");
});

// A visitor on a page without a browser. The test turns the clock with pass(), and a stand-in for Amr writes down what he is asked for.
// films: whether the movements that were drawn as a whole are there already. On a slow connection they come later, and he does what he did before.
function visitor({ path = "/", height = 9000, rtl = false, films = false, tools, store = { session: {}, local: {} } } = {}) {
  let time = 1000, serial = 0, timers = [], log = [], end = null;
  const setTimer = (action, ms = 0) => { timers.push({ id: ++serial, at: time + ms, action }); return serial; };
  const clearTimer = (id) => { timers = timers.filter(timer => timer.id !== id); };
  async function pass(ms) {
    const until = time + ms;
    let count = 0;
    await new Promise(setImmediate);
    for (;;) {
      const [next] = timers.filter(timer => timer.at <= until).sort((a, b) => a.at - b.at || a.id - b.id);
      if (!next) break;
      time = Math.max(time, next.at);
      clearTimer(next.id);
      next.action();
      count++;
      await new Promise(setImmediate);
    }
    time = until;
    return count;
  }
  const amr = {
    playing: "", awake: true, swings: undefined, swing(angle) { amr.swings = angle; }, flights: [], fly(name, at, ms) { amr.held = name; if (name) amr.flights.push(ms ? [name, at, ms] : [name, at]); }, follows: [], follow(name, to) { amr.follows.push([name, to]); },
    place: () => null, partAt: () => "", shift() {}, css: 1, walks: () => false, glanceAway() {}, look() {}, ride() {}, point() {}, hold() {}, enlarge() {},
    nudge: (what) => log.push("~" + what),
    play(name, rounds) {
      end?.(false);
      log.push(amr.playing = name);
      return new Promise(done => { end = done; if (Number.isFinite(rounds)) setTimer(() => { if (end === done) { amr.playing = ""; end = null; done(true); } }, 2400); });
    },
    rest() { log.push("rest"); amr.playing = ""; end?.(false); end = null; },
  };
  const box = { left: rtl ? 22 : 900, top: 560, right: rtl ? 100 : 978, bottom: 692, width: 78, height: 132 };
  // Something on the page: a link, unless it is said to be a field. It has the words that the visitor reads.
  const control = (words, tag = "a") => ({
    textContent: words, title: "", type: tag === "input" ? "text" : "", isConnected: true, parentElement: null,
    getAttribute: () => null, hasAttribute: () => false, getBoundingClientRect: () => ({ ...box, left: 100, right: 178 }),
    matches: (selector) => tag === "input" && /^input/.test(selector), closest(selector) { return selector.startsWith("a[href]") ? this : null; },
  });
  const kept = {};
  const place = () => Number.parseFloat(kept["--amr-shift"] || 0), lift = () => Number.parseFloat(kept["--amr-lift"] || 0);
  const host = Object.assign(new EventTarget(), {
    contains: (el) => el === host, querySelector: (selector) => selector === ".amr-figure" ? figure : null, classList: root().classList, offsetWidth: 78, offsetHeight: 132,
    getBoundingClientRect: () => ({ ...box, left: box.left + place(), right: box.right + place(), top: box.top + lift(), bottom: box.bottom + lift() }),
    style: { kept, getPropertyValue: (name) => kept[name] || "", setProperty(name, value) { kept[name] = value; }, removeProperty(name) { delete kept[name]; } },
  });
  const keeper = (kept) => ({ getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } });
  const drawn = (name) => parts.reactions[name]?.drawn || (parts.reels[name]?.film ? .25 : 0), figure = { getBoundingClientRect: () => { const { left, top, width, height } = host.getBoundingClientRect(); return { left: left - 10, right: left + width + 10, width: width + 20, top, bottom: top + height, height }; } };
  const win = Object.assign(new EventTarget(), { AmrParts: { bring: async () => [], has: (name) => !!parts.reactions[name], ready: (name) => films || !drawn(name), drawn, room: () => null, things: (name) => written.films[name.replace(/-back$|-[1-8]$/, "")]?.[0] > 415 || undefined }, sessionStorage: keeper(store.session), localStorage: keeper(store.local) });
  const doc = Object.assign(new EventTarget(), {
    documentElement: Object.assign(root(), { scrollHeight: height, dir: rtl ? "rtl" : "" }), body: { append() {} }, hidden: false, activeElement: null, elementFromPoint: () => host, elementsFromPoint: () => [host],
    querySelectorAll: () => [], getSelection: () => null, createElement: () => ({}),
  });
  const world = createContext({ window: win, document: doc, location: { pathname: path, origin: "https://example.test" }, URL, navigator: {}, innerWidth: 1000, innerHeight: 800, scrollY: 0, matchMedia: () => ({}), performance: { now: () => time }, setTimeout: setTimer, clearTimeout: clearTimer, requestAnimationFrame: (action) => setTimer(action, 16), getComputedStyle: () => ({ right: rtl ? "900px" : "22px", bottom: "108px" }), AbortController });
  Object.assign(world, { host, free: true });
  // A day in June, at noon: on New Year's Eve and the day after he has a celebration of his own.
  runInContext("Date = class extends Date { constructor(...at) { super(...(at.length ? at : [2026, 5, 15, 12])); } }", world);
  runInContext(mind, world);
  const watching = win.AmrMind.watch(host, amr, { free: () => world.free, load() {}, lean() {}, ...tools && { props: async () => tools } });
  // Sixty times a second, at so many screens per second.
  async function scroll(speed, ms, fresh = true) {
    if (fresh) await pass(300);
    for (const until = time + ms; time < until;) {
      world.scrollY = Math.min(height - 800, Math.max(0, world.scrollY + speed * 800 * .016));
      win.dispatchEvent(new Event("scroll"));
      await pass(16);
    }
  }
  const press = (target) => doc.dispatchEvent(Object.defineProperty(new Event("click"), "target", { value: target }));
  return { mind: win.AmrMind, watching, pass, scroll, press, control, world, host, amr, store, tell: watching.answer, played: Object.assign(() => log.splice(0), { log }) };
}

function between(from, to) {
  const start = script.indexOf(from), end = script.indexOf(to, start);
  assert(start >= 0 && end > start, `"${from}" or "${to}" is no longer in Js/amr-sprite.js`);
  return script.slice(start, end);
}
