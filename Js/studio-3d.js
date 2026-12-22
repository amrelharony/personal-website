// Pieces shared by the site's 3D scenes.
import {
  BackSide, BoxGeometry, CanvasTexture, Color, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, SRGBColorSpace,
  Scene, Shape,
} from './vendor/three-0.188.0/three.min.js';

export function roundedBox(w, h, r) {
  const s = new Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

export function drawn(width, height, paint, color = true) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  paint(c.getContext('2d'), width, height);
  const t = new CanvasTexture(c);
  if (color) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A small photo studio to reflect: a warm room with three softboxes.
export function studio(renderer) {
  const room = new Scene();
  room.add(new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: '#8d9a94', side: BackSide })));
  const box = (x, y, z, w, h, level) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(level, level * .97, level * .9), side: 2 }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  box(-6, 7, 5, 7, 5, 9);
  box(8, 2, 5, 2.5, 9, 5);
  box(0, -8, 4, 12, 3, 1.4);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, .035).texture;
  pmrem.dispose();
  room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}
