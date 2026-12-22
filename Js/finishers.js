// The interview exercise on /mentoring in 3D: the same two weeks, lined up by number or by share.
// The text beside it already gives every figure.
import { hostScene, theme, whenNear } from './scene-host.js';

const figure = document.getElementById('finishers'), view = figure.querySelector('.finishers-view'), caption = figure.querySelector('.finishers-say');
const buttons = [...figure.querySelectorAll('button')];
const weeks = [{ name: 'Last week: 100 started', started: 100, finished: 80 }, { name: 'This week: 120 started', started: 120, finished: 90 }];
const says = ['This week looks better: 90 people finished, 10 more than last week.', 'This week looks worse: 75% finished, down from 80% last week.'];
let by = 0, move = () => {};

function choose(next) {
  by = next;
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === by)));
  caption.textContent = says[by];
  move();
}
buttons.forEach((button, i) => { button.onclick = () => choose(i); });
choose(0);

whenNear(figure, async () => {
  const canvas = document.createElement('canvas');
  const { createFinishers } = await import('./finishers-3d.js');
  await document.fonts?.load('600 40px Inter').catch(() => {});
  const scene = createFinishers(canvas, { theme: theme(), weeks });
  const host = hostScene(figure, view, canvas, scene, scene.enter);
  move = () => { scene.compare(by, performance.now()); host.wake(); };
  move();
  host.on(view, 'click', () => choose(1 - by));
});
