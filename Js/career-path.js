// The career in 3D on the homepage. Everything it shows comes from the career list below it,
// which stays in the page for anyone without 3D and opens from a button for everyone else.
import { hostScene, theme, whenNear } from './scene-host.js';

const figure = document.getElementById('career-path'), listing = document.getElementById('career-list');
const [view, card, years, when, detail, things] = ['view', 'card', 'years', 'when', 'detail', 'things'].map(name => figure.querySelector(`.path-${name}`));
const turns = [...figure.querySelectorAll('.path-turn [data-turn]')], count = figure.querySelector('.path-turn span'), toggle = figure.querySelector('.path-list');

// The list runs from the latest entry to the first, and the steps climb the other way.
const stages = [], story = [];
for (const item of listing.querySelectorAll('.tl-item')) {
  if (item.classList.contains('tl-era')) stages.unshift({ year: item.querySelector('.tl-yr').textContent.trim(), title: item.querySelector('.tl-txt').textContent.trim(), entries: [] });
  else {
    const entry = { stage: stages[0], object: item.dataset.object, name: item.dataset.name, detail: item.querySelector('.tl-expand-content').innerHTML };
    stages[0].entries.push(entry);
    story.push(entry);
  }
}
let place = 0, move = () => {}; // Where in the story, or -1 for the whole flight.

// Fills a row with buttons, one for each name.
function row(box, names, choose) {
  box.replaceChildren(...names.map((name, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.onclick = () => choose(i);
    return button;
  }));
}
const press = (box, chosen) => [...box.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === chosen)));
// Which step an entry of the story is on, and which object it is there.
const spot = entry => entry ? [stages.indexOf(entry.stage), entry.stage.entries.indexOf(entry)] : [-1, -1];
const pick = entry => show(story.indexOf(entry));

function show(index) {
  const before = story[place]?.stage, entry = story[index], [step, thing] = spot(entry);
  place = entry ? index : -1;
  press(years, step + 1);
  turns[0].disabled = place === story.length - 1;
  turns[1].disabled = place < 1;
  count.textContent = entry ? `${place + 1} of ${story.length}` : 'Tap a step';
  card.hidden = !entry;
  if (entry) {
    when.textContent = `${entry.stage.year} · ${entry.stage.title}`;
    detail.innerHTML = entry.detail;
    if (entry.stage !== before || !things.children.length) row(things, entry.stage.entries.map(other => other.name), i => pick(entry.stage.entries[i]));
    press(things, thing);
    card.scrollTop = 0;
  }
  move();
  figure.dispatchEvent(new CustomEvent('amr:career', { bubbles: true, detail: entry?.object }));      // Ask Amr plays its part, see Js/amr-mind.js
}
row(years, ['All', ...stages.map(stage => stage.year)], i => i ? pick(stages[i - 1].entries[0]) : show(-1));
turns.forEach(button => { button.onclick = () => show(place + Number(button.dataset.turn)); });

function showList(open) {
  figure.classList.toggle('with-list', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? 'Hide the list' : 'Show everything as a list';
}
toggle.onclick = () => showList(!figure.classList.contains('with-list'));
// Search and the terminal can filter the list, so open it for them.
listing.addEventListener('filtered', () => showList(true));
show(0);

whenNear(figure, async () => {
  const canvas = document.createElement('canvas');
  const { createPath } = await import('./career-path-3d.js');
  // The years are drawn once, so wait for the page's own typeface.
  await document.fonts?.load('600 40px "Source Serif 4"').catch(() => {});
  const scene = await createPath(canvas, { theme: theme(), stages: stages.map(stage => ({ year: stage.year, things: stage.entries.map(entry => entry.object) })) });
  // On a wide screen the card lies over the left of the view.
  const wide = matchMedia('(min-width: 1180px)');
  const fit = () => scene.keepClear(wide.matches ? .4 : 0);
  fit();
  const host = hostScene(figure, view, canvas, scene, (now, animate) => scene.enter(now, animate, ...spot(story[place])));
  wide.addEventListener('change', () => { fit(); host.wake(); });
  move = () => {
    if (!host.live()) return;
    scene.go(...spot(story[place]), performance.now(), host.moving());
    host.wake();
  };

  let down = null;
  host.on(view, 'pointerdown', e => { if (e.isPrimary && e.button === 0) down = { x: e.clientX, y: e.clientY }; });
  host.on(view, 'pointercancel', () => { down = null; });
  host.on(view, 'pointerup', e => {
    if (!down || !e.isPrimary) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down = null;
    // Swipe from step to step.
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      const next = stages[(place < 0 ? stages.length : spot(story[place])[0]) + (dx < 0 ? 1 : -1)];
      if (next) pick(next.entries[0]);
    } else if (Math.hypot(dx, dy) < 8) {
      const { stage, thing } = scene.hit(...host.place(e));
      if (stage >= 0 && (thing >= 0 || stages[stage] !== story[place]?.stage)) pick(stages[stage].entries[Math.max(0, thing)]);
    }
  });
  host.on(view, 'pointermove', e => {
    if (e.pointerType === 'touch') return;
    const at = scene.hit(...host.place(e));
    view.style.cursor = at.stage < 0 ? '' : 'pointer';
    if (scene.point(at)) host.wake();
  });
  host.on(view, 'pointerleave', () => { if (scene.point(null)) host.wake(); });
});
