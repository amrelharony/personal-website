// The wall of recommendations on the homepage. It reads the notes from the carousel,
// which stays in the page for anyone without 3D.
import { hostScene, theme, whenNear } from './scene-host.js';

const section = document.querySelector('.tc-section'), figure = document.getElementById('quote-wall');
const topics = document.getElementById('tcCats'), view = figure.querySelector('.wall-view');
const slider = figure.querySelector('input'), count = figure.querySelector('output'), words = figure.querySelector('figcaption');
const plain = text => text.replace(/[\p{Extended_Pictographic}\u2726\uFE0F\u200D]/gu, '').trim();
const text = (slide, part) => plain(slide.querySelector(part)?.textContent || '');

// The topics read as words. The page adds emoji to them.
const tidy = () => { for (const button of topics.children) if (button.firstChild) button.firstChild.textContent = plain(button.firstChild.textContent); };
tidy();
new MutationObserver(tidy).observe(topics, { childList: true });

whenNear(figure, async () => {
  const notes = [...document.querySelectorAll('#tcTrack .tc-slide')].map(slide => ({
    quote: text(slide, '.tc-quote'), name: text(slide, '.tc-name'), role: text(slide, '.tc-role'), topic: text(slide, '.tc-cat-badge'),
  }));
  if (!notes.length) throw new Error('No recommendations to show');
  const canvas = document.createElement('canvas');
  const { createWall } = await import('./quote-wall-3d.js');
  const scene = await createWall(canvas, { theme: theme(), notes });
  let list = [], place = -1, opening = 0;

  function choose(index) {
    clearTimeout(opening);
    place = ((index % list.length) + list.length) % list.length;
    const { quote, name, role, topic } = notes[list[place]];
    slider.value = place;
    slider.setAttribute('aria-valuetext', `${place + 1} of ${list.length}: ${name}`);
    count.textContent = `${place + 1} of ${list.length}`;
    words.textContent = `“${quote}” ${name}, ${role}. ${topic}.`;
    scene.go(place);
    host.wake();
  }
  // Shows one topic, lets the notes find their places, then brings the first one forward.
  function reload() {
    const active = topics.querySelector('.tc-cat.active'), name = plain(active?.firstChild?.textContent || '');
    const all = notes.map((_, i) => i), some = all.filter(i => notes[i].topic === name);
    list = some.length ? some : all;
    slider.max = list.length - 1;
    slider.value = 0;
    count.textContent = `${list.length} notes`;
    scene.show(list);
    host.wake();
    clearTimeout(opening);
    opening = setTimeout(() => choose(scene.nearest()), host.moving() ? 900 : 0);
  }

  const host = hostScene(figure, view, canvas, scene, (now, animate) => {
    scene.enter(now, animate);
    clearTimeout(opening);
    opening = setTimeout(() => choose(scene.nearest()), animate ? 1500 : 0);
  });
  reload();
  clearTimeout(opening);
  topics.addEventListener('click', e => { if (e.target.closest('.tc-cat')) setTimeout(reload); });
  for (const button of figure.querySelectorAll('[data-turn]')) button.onclick = () => choose(place + Number(button.dataset.turn));
  slider.oninput = () => choose(slider.valueAsNumber);

  // Drag to look along the wall. A tap brings a note forward, and a tap on the large one shows the next.
  let press = null, dragged = false;
  host.on(view, 'pointerdown', e => { dragged = false; if (e.isPrimary && e.button === 0) press = { x: e.clientX, from: scene.at(), moved: false }; });
  host.on(view, 'pointermove', e => {
    if (!press) {
      if (e.pointerType === 'touch') return;
      const hit = scene.hit(...host.place(e));
      view.style.cursor = hit.place < 0 ? 'grab' : 'pointer';
      if (scene.point(hit.front ? -1 : hit.place)) host.wake();
      return;
    }
    if (!e.isPrimary) return;
    const dx = e.clientX - press.x;
    if (!press.moved && Math.abs(dx) < 8) return;
    if (!press.moved) { press.moved = true; clearTimeout(opening); scene.point(-1); view.setPointerCapture(e.pointerId); view.style.cursor = 'grabbing'; }
    scene.drag(press.from - dx / view.clientHeight * scene.reach());
    host.wake();
  });
  const release = e => {
    if (!press || !e.isPrimary) return;
    const { from, x } = press;
    dragged = press.moved;
    press = null;
    if (!dragged) return;
    view.style.cursor = '';
    // A short flick is enough to bring another note.
    const next = scene.nearest(), start = scene.nearest(from), dx = e.clientX - x;
    choose(next === start && Math.abs(dx) > 30 ? place - Math.sign(dx) : next);
  };
  host.on(view, 'pointerup', release);
  host.on(view, 'pointercancel', release);
  host.on(view, 'click', e => {
    if (dragged) return;
    const hit = scene.hit(...host.place(e));
    if (hit.front) choose(place + 1);
    else if (hit.place >= 0) choose(hit.place);
  });
  host.on(view, 'pointerleave', () => { if (scene.point(-1)) host.wake(); });
});
