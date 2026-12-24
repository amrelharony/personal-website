// The events on the homepage as photos on a turntable. It reads them from the event buttons
// in the same section, and those also open the photo viewer.
import { hostScene, theme, whenNear } from './scene-host.js';

const figure = document.getElementById('event-ring'), view = figure.querySelector('.ring-view');
const [title, detail] = figure.querySelector('.ring-words').children, opener = figure.querySelector('.ring-open');
const badges = [...figure.parentElement.querySelectorAll('.conf-badge')];
const START = Math.max(0, badges.findIndex(badge => badge.dataset.confImgs.includes('2026-devopsdays')));
let place = START;

function describe(index) {
  badges[place].removeAttribute('aria-current');
  place = (index + badges.length) % badges.length;
  const { confImgs, confLabels } = badges[place].dataset, photos = confImgs.split('|').length, name = badges[place].textContent.trim();
  badges[place].setAttribute('aria-current', 'true');
  title.textContent = name;
  detail.textContent = confLabels.split('|')[0];
  opener.textContent = photos > 1 ? `See ${photos} photos` : 'See the photo';
  opener.setAttribute('aria-label', `${opener.textContent}: ${name}`);
}
const openPhotos = () => badges[place].click();

whenNear(figure, async () => {
  const canvas = document.createElement('canvas');
  const { createRing } = await import('./event-ring-3d.js');
  const scene = await createRing(canvas, { theme: theme(), count: badges.length, start: START });
  const host = hostScene(figure, view, canvas, scene, scene.enter);
  const choose = index => { describe(index); scene.go(place); host.wake(); };
  describe(START);
  for (const button of figure.querySelectorAll('[data-turn]')) button.onclick = () => choose(place + Number(button.dataset.turn));
  opener.onclick = openPhotos;
  // Pointing at an event in the list, or reaching it with the keyboard, brings its photo to the front.
  badges.forEach((badge, i) => {
    let wait = 0;
    badge.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') wait = setTimeout(choose, 120, i); });
    badge.addEventListener('pointerleave', () => clearTimeout(wait));
    badge.addEventListener('focus', () => { if (i !== place) choose(i); });
  });

  // Drag or flick to turn the table. A tap brings a photo to the front, and a tap on the front one opens it.
  let press = null, dragged = false;
  host.on(view, 'pointerdown', e => { dragged = false; if (e.isPrimary && e.button === 0) press = { x: e.clientX, from: scene.at(), moved: false, speed: 0, last: e.clientX, time: e.timeStamp }; });
  host.on(view, 'pointermove', e => {
    if (!press) {
      if (e.pointerType === 'touch') return;
      const over = scene.hit(...host.place(e));
      view.style.cursor = over < 0 ? '' : 'pointer';
      if (scene.point(over)) host.wake();
      return;
    }
    if (!e.isPrimary) return;
    const dx = e.clientX - press.x;
    if (!press.moved && Math.abs(dx) < 8) return;
    if (!press.moved) { press.moved = true; scene.point(-1); view.setPointerCapture(e.pointerId); view.style.cursor = 'grabbing'; }
    const span = Math.max(1, e.timeStamp - press.time);
    press.speed += ((e.clientX - press.last) / span - press.speed) * .5;
    press.last = e.clientX; press.time = e.timeStamp;
    scene.drag(press.from - dx / view.clientHeight * 2.4, performance.now());
    host.wake();
  });
  const release = e => {
    if (!press || !e.isPrimary) return;
    const { moved, speed, time } = press;
    dragged = moved;
    press = null;
    if (!moved) return;
    view.style.cursor = '';
    describe(scene.drop(e.timeStamp - time > 90 ? 0 : -speed * 1.6));
    host.wake();
  };
  host.on(view, 'pointerup', release);
  host.on(view, 'pointercancel', release);
  host.on(view, 'click', e => {
    if (dragged) return;
    const over = scene.hit(...host.place(e));
    if (over === place) openPhotos();
    else if (over >= 0) choose(over);
  });
  host.on(view, 'pointerleave', () => { if (scene.point(-1)) host.wake(); });
});
