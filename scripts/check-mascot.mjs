import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { getEventListeners } from "node:events";
import { runInNewContext } from "node:vm";

const script = readFileSync(new URL("../Js/amr-sprite.js", import.meta.url), "utf8");

// A browser with touch but zero reported touch points, as on mobile WebKit.
// Keep images pending to exercise permission handling independently of the renderer.
function mount(granted = true, reduced = false) {
  const win = Object.assign(new EventTarget(), {
    isSecureContext: true, orientation: 0,
    DeviceOrientationEvent: { requestPermission: async () => granted ? "granted" : "denied" },
    DeviceMotionEvent: { requestPermission: async () => "granted" },
  });
  const element = () => Object.assign(new EventTarget(), {
    dataset: {}, style: { removeProperty() {}, setProperty() {} },
    setAttribute() {}, removeAttribute() {}, remove() {}, append() {}, isConnected: true,
  });
  const figure = element();
  let first = true;
  const doc = Object.assign(new EventTarget(), {
    baseURI: "https://example.test/", createElement() {
      if (!first) return element();
      first = false;
      return figure;
    },
  });
  const connection = new EventTarget();
  runInNewContext(script, {
    window: win, document: doc, navigator: { maxTouchPoints: 0, connection },
    matchMedia: (query) => ({ matches: query.includes("coarse") || reduced }),
    getComputedStyle: () => ({}), screen: { width: 384, height: 816, orientation: { type: "portrait-primary", angle: 90 } },
    URL, AbortController, CustomEvent, Event, performance, Image: class {}, clearTimeout, setTimeout,
  });
  const actor = runInNewContext("window.AmrSprite.mount", { window: win })(element(), { assets: "/amr/", site: "test" });
  const tilt = (gamma) => win.dispatchEvent(Object.assign(new Event("deviceorientation"), { beta: 45, alpha: 0, gamma }));
  const listeners = () => ["devicemotion","deviceorientation"].map(type => getEventListeners(win,type).length);
  return { actor, figure, tilt, listeners, connection, replyPose: runInNewContext("window.AmrSprite.replyPose", { window: win }) };
}

test("chat matches the question and reserves playful greetings for direct messages", () => {
  const { actor, replyPose } = mount();
  try {
    assert.equal(replyPose("  شكرا!  "), "thanks");
    assert.equal(replyPose("It's my birthday!"), "birthday");
    assert.equal(replyPose("Can I get a book for a birthday?"), "sign");
    assert.equal(replyPose("I'm worried about my budget"), "200:comfort");
    assert.equal(replyPose("Tell me a joke"), "200:joke");
    assert.equal(replyPose("قول لي نكتة"), "200:joke");
    assert.equal(replyPose("Who is Amr?"), "mini");
    assert.equal(replyPose("Compare these books"), "compare");
    assert.equal(replyPose("كيف أبحث عن كتاب؟"), "sign");
    assert.equal(replyPose("How do I prepare for mentoring?"), "memo");
    assert.equal(replyPose("What is Fintech Bilinguals?"), null);
  } finally { actor.destroy(); }
});

test("gyro distinguishes all axes, rejects noise, ignores the return and remaps landscape", () => {
  const start = script.indexOf("function createGyro()");
  const create = runInNewContext("(" + script.slice(start,script.indexOf("function followDevice",start)).trim() + ")");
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

test("stationary drawings keep both shoes planted across opposing turns", () => {
  const root = new URL("../Assets/amr/",import.meta.url);
  const source = readFileSync(new URL("rig.js",root),"utf8");
  const engine = runInNewContext(source.replaceAll("export const","const")+"\nAmrSkeleton", {
    window: {}, document: {}, atob, matchMedia: () => ({matches:true})
  });
  let checked = 0;
  for (const name of readdirSync(root,{recursive:true})) {
    if (!name.endsWith(".webp")) continue;
    const file=name.slice(0,-5).replaceAll("\\","/");
    const count=file==="amr-character"?16:file==="amr-gaze"?9:file.startsWith("scenes/")?4:8;
    for(let index=0;index<count;index++) {
      const rig=engine.bind({file,index});
      assert(rig,file+" "+index);
      if(rig.air || rig.gait || rig.seated) continue;
      for (const x of [-1,1]) {
        const gyro={continuous:true,x,y:-.6*x,turn:x,lagX:0,lagY:0,brace:1,nod:0};
        const bones=engine.sample(rig,.7,.4,x,gyro.y,null,null,0,x,0,null,null,{gyro,lean:x,accent:0});
        for (const leg of [11,19]) assert.deepEqual([...bones[leg]],[1,0,0,0],file+" "+index);
      }
      checked++;
    }
  }
  assert(checked>=250);
});

test("diagonal balance keeps both soles level and the knees under the hips", () => {
  const source = readFileSync(new URL("../Assets/amr/rig.js", import.meta.url), "utf8");
  const engine = runInNewContext(source.replaceAll("export const", "const") + "\nAmrSkeleton", {
    window: {}, document: {}, atob, matchMedia: () => ({matches:true})
  });
  const rig = engine.bind({file:"life/physical",index:3});
  assert(rig.balance);
  assert(!script.includes("--amr-lean"));
  for (const outfit of [engine.bind({file:"scenes/weather-cold",index:3}),
    engine.bind({file:"scenes/weather-wind",index:0}),engine.bind({file:"amr-character",index:9})]) {
    assert(outfit.outfit);
    for (const x of [-1,1]) {
      const gyro={continuous:true,x,y:.6,turn:x,lagX:.1,lagY:.1,brace:1,nod:0};
      const bones=engine.sample(outfit,1,1,x,.6,null,null,0,0,0,null,null,{gyro});
      assert(bones[3][1]*x>0);
      for (const part of [0,9,10,11,17,18,19]) assert.deepEqual([...bones[part]],[1,0,0,0]);
    }
  }
  for (const x of [-1,0,1]) for (const y of [-1,0,1]) for (const turn of [-1,0,1]) {
    const gyro={continuous:true,x,y,turn,lagX:0,lagY:0,brace:1,nod:0};
    const bones=engine.sample(rig,1,1,x,y,null,null,0,0,0,null,null,{gyro});
    for (let side=0;side<2;side++) {
      assert.deepEqual([...bones[11+8*side]],[1,0,0,0]);
      const [u,v,tx,ty]=bones[10+8*side], [kx,ky]=rig.p[9+side];
      assert(Math.hypot(u*kx-v*ky+tx-kx,v*kx+u*ky+ty-ky)<3);
    }
  }
});

test("tilt waits for consent, survives bandwidth changes and detaches when hidden or disabled", async () => {
  const { actor, figure, tilt, listeners, connection } = mount();
  try {
    assert.deepEqual(listeners(), [0,0]);
    assert.equal(actor.motionStatus().offer, true);
    assert.equal(await actor.enableMotion(), true);
    assert.deepEqual(listeners(), [1,1]);
    tilt(0);
    tilt(24);
    assert.equal(figure.dataset.lean, "right");
    assert(figure.amrTilt.roll>0);
    connection.dispatchEvent(new Event("change"));
    tilt(-24);
    assert.equal(figure.dataset.lean, "left");
    assert(figure.amrTilt.roll<0);
    actor.setOpen(true);
    assert.deepEqual(listeners(), [0,0]);
    actor.setOpen(false);
    assert.deepEqual(listeners(), [1,1]);
    actor.disableMotion();
    assert.deepEqual(listeners(), [0,0]);
    assert.equal(figure.dataset.lean, undefined);
    assert.equal(figure.amrTilt,null);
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

test("every reaction of the large Amr finds its drawings", () => {
  const folder = new URL("../Assets/amr-200/", import.meta.url);
  assert(existsSync(folder), "Missing folder of the large Amr");
  const { files, bodies, arms, poses, sprites, speech, reactions } = JSON.parse(readFileSync(new URL("parts.json", folder), "utf8"));
  const sheets = Object.values(files).map(({ name }) => name);
  assert.deepEqual(readdirSync(folder).sort(), ["parts.json", ...sheets].sort(), "A file is missing or not used");
  assert(sheets.reduce((sum, name) => sum + readFileSync(new URL(name, folder)).length, 0) < 800000, "The drawings exceed 800 kB");
  for (const name of ["pocket", "free", "folded"]) assert(bodies[name], "Missing the body " + name);
  for (const [name, { joints, arm = name }] of Object.entries({ ...arms, ...poses })) {
    assert(arms[arm], name + " needs the arm " + arm);
    assert(joints.length === 4 && joints.flat().every(Number.isFinite), name + " needs a shoulder, an elbow, a wrist and a fingertip");
  }
  for (const mouth of Object.keys(speech)) assert(sprites[mouth], "He can't speak without " + mouth);

  const read = name => readFileSync(new URL("../Js/" + name, import.meta.url), "utf8");
  const win = {};
  runInNewContext(read("amr-parts.js"), { window: win, document: { baseURI: "https://example.test/" }, matchMedia: () => ({}), navigator: {}, URL });
  const { REST } = win.AmrParts;
  assert.equal(Object.keys(reactions).length, 58);
  for (const [name, { steps, still, end, loop, replaces }] of Object.entries(reactions)) {
    assert(steps[still] && end > steps.at(-1)[0] && (loop === null || steps[loop]), name + " has no still picture, no end or no loop");
    assert(!replaces || script.includes(replaces), name + " replaces the unknown reaction " + replaces);
    let state = REST;
    for (const [i, [time, words]] of steps.entries()) {
      const [next, moves] = win.AmrParts.read(state, words), said = `${name}: "${words}" `;
      assert(!i || time > steps[i - 1][0], said + "comes too early");
      assert.deepEqual(Object.keys(next), Object.keys(REST), said + "has an unknown word");
      for (const [key, value] of Object.entries(next)) if (typeof REST[key] === "number") assert(Number.isFinite(value), said + "needs a number for " + key);
      for (const side of ["left", "right"]) assert(arms[next[side]] || side === "right" && next[side] === "pocket", said + "needs the arm " + next[side]);
      for (const part of ["head", "eyes", "brows", "nose", "mouth"]) assert(!next[part] || sprites[next[part]], said + "needs the drawing " + next[part]);
      for (const [move, much] of moves) assert(/^(?:nod|shake|hop)$/.test(move) ? much > 0 : /^(?:wave|beat)$/.test(move) && /^(?:left|right|both)$/.test(much), said + "has the unknown movement " + move);
      state = next;
    }
  }
  for (const [, name] of (script + read("mascot-assistant.js")).matchAll(/(?:'200:|actor\??\.play\(')([a-z-]+)'/g)) assert(reactions[name], "The site plays the unknown reaction " + name);
});
