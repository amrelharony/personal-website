// A window over the page with a 3D scene on one side and words on the other. The globe and the live trades use it.
// The browser's own dialog brings the keyboard, Escape and the return of the focus. Looks: Css/popups.css.
import { hostScene, theme } from './scene-host.js';
import { possible } from './webgl-ready.js';

// make(canvas, theme) builds the scene when the window opens for the first time. flat(view) draws a picture for browsers without WebGL.
export function scenePopup({ id, title, intro, label, make, flat, opened, closed }) {
  const box = document.createElement('dialog');
  box.id = id;
  box.className = 'scene-pop';
  box.setAttribute('aria-labelledby', `${id}Title`);
  box.innerHTML = `<div class="scene-pop-sheet">
    <button type="button" class="pop-close" aria-label="Close"></button>
    <figure class="scene-pop-view" role="img"><div></div></figure>
    <div class="scene-pop-text"><h2 id="${id}Title" tabindex="-1" autofocus></h2><p class="scene-pop-intro"></p><div class="scene-pop-body"></div></div>
  </div>`;
  const $ = selector => box.querySelector(selector), figure = $('figure'), view = $('figure > div');
  $('h2').textContent = title;
  $('.scene-pop-intro').textContent = intro;
  figure.setAttribute('aria-label', label);
  document.body.append(box);

  let host = null, scene = null, building = null;
  async function build() {
    if (!possible()) return flat?.(view);
    const canvas = document.createElement('canvas');
    try {
      scene = await make(canvas, theme());
      host = hostScene(figure, view, canvas, scene, scene.enter);
    } catch (error) {
      console.warn('3D scene unavailable, the numbers still work.', error);
      figure.hidden = false;
      flat?.(view);
    }
  }
  $('.pop-close').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  box.addEventListener('keydown', e => e.stopPropagation());   // The page has single-letter shortcuts.
  box.addEventListener('close', () => { box.classList.remove('show'); closed?.(); });
  return {
    box, body: $('.scene-pop-body'), view, intro: $('.scene-pop-intro'),
    scene: () => scene, host: () => host,
    async open() {
      if (box.open) return;
      box.showModal();
      requestAnimationFrame(() => box.classList.add('show'));
      window.dispatchEvent(new Event('amr:scene-open'));
      await (building ||= build());
      opened?.();
      host?.wake();
    },
  };
}
