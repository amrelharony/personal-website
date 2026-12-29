// The 3D stage above the speaking archive. It plays the sessions that the filters show,
// and the archive below holds the same photos and details as text.
import { hostScene, theme, whenNear } from './scene-host.js';

const figure = document.getElementById('talk-stage'), archive = document.getElementById('sessions');
const view = figure.querySelector('.stage-view'), slider = figure.querySelector('input');
const caption = figure.querySelector('figcaption'), [back, next] = figure.querySelectorAll('[data-turn]');
const cards = [...archive.querySelectorAll('.session-grid [data-kind]')];
let list = [], place = 0, stage = { show() {}, go() {} };

function describe() {
  const card = list[place];
  const copy = (to, from) => { caption.querySelector(to).textContent = card.querySelector(from).textContent; };
  copy('.session-date', '.session-date'); copy('.stage-title', 'h3'); copy('.session-event', '.session-event');
  slider.value = place;
  slider.setAttribute('aria-valuetext', `${place + 1} of ${list.length}: ${card.querySelector('h3').textContent}`);
  back.disabled = next.disabled = list.length < 2;
}
function choose(index) {
  if (!list.length) return;
  // Past the last session comes the first.
  place = ((index % list.length) + list.length) % list.length;
  describe();
  stage.go(place);
}
// The filters, or a link to one session, decide where the stage starts.
function reload() {
  const linked = cards.find(card => '#' + card.id === location.hash);
  list = cards.filter(card => !card.hidden);
  if (!list.length) return; // Searching can temporarily hide all sessions.
  place = Math.max(0, list.indexOf(linked));
  slider.max = list.length - 1;
  describe();
  stage.show(list.map(card => cards.indexOf(card)), place);
}
const openPhoto = () => list[place]?.querySelector('.session-photo').click();

for (const button of [back, next]) button.onclick = () => choose(place + Number(button.dataset.turn));
slider.oninput = () => choose(slider.valueAsNumber);
caption.querySelector('.stage-photo').onclick = openPhoto;
archive.addEventListener('sessions', reload);
addEventListener('hashchange', reload);
reload();

whenNear(figure, async () => {
  const canvas = document.createElement('canvas');
  const { createStage, TRAVEL } = await import('./talk-stage-3d.js');
  const scene = await createStage(canvas, {
    theme: theme(), sessions: cards.map(card => ({ src: card.querySelector('img').getAttribute('src'), kind: card.dataset.kind })),
  });
  const host = hostScene(figure, view, canvas, scene, () => {});
  scene.whenLoaded(host.wake);
  stage = {
    show(order, first) { scene.show(order, first); host.wake(); },
    go(index) { scene.go(index); host.wake(); },
  };
  reload();

  // Drag or swipe to browse. A tap opens the photo in the middle, or goes to the screen or seat under it.
  let press = null, dragged = false;
  host.on(view, 'pointerdown', e => { dragged = false; if (e.isPrimary && e.button === 0) press = { x: e.clientX, y: e.clientY, from: scene.at(), moved: false }; });
  host.on(view, 'pointermove', e => {
    if (!press) {
      if (e.pointerType === 'touch') return;
      const { index } = scene.hit(...host.place(e));
      view.style.cursor = index < 0 ? '' : 'pointer';
      if (scene.point(index)) host.wake();
      return;
    }
    if (!e.isPrimary) return;
    const dx = e.clientX - press.x;
    if (!press.moved && Math.abs(dx) < 8) return;
    if (!press.moved) { press.moved = true; view.setPointerCapture(e.pointerId); }
    scene.drag(press.from - dx / (view.clientHeight * TRAVEL));
    host.wake();
  });
  host.on(view, 'pointerup', e => {
    if (!press || !e.isPrimary) return;
    const { x, from } = press, dx = e.clientX - x;
    dragged = press.moved;
    press = null;
    if (!dragged) return;
    // A short flick is enough to move by one.
    const settled = Math.round(scene.at()), start = Math.round(from);
    choose(settled === start && Math.abs(dx) > 36 ? start - Math.sign(dx) : settled);
  });
  // A click follows every tap. Acting on it, not earlier, keeps it from landing on the photo that opens.
  host.on(view, 'click', e => {
    if (dragged) return;
    const { index, screen } = scene.hit(...host.place(e));
    if (screen && index === place) openPhoto();
    else if (index >= 0) choose(index);
  });
  host.on(view, 'pointercancel', () => { if (press?.moved) choose(Math.round(scene.at())); press = null; });
  host.on(view, 'pointerleave', () => { if (scene.point(-1)) host.wake(); });
});
