// A paper cut-out of Amr for the 3D scenes, printed from the same character sheet as Ask Amr.
import { Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry } from './vendor/three-0.188.0/three.min.js';
import { drawn } from './studio-3d.js';

// Where each pose sits on the sheet, which holds four by four.
const POSES = { stand: 0, explain: 2, wave: 3, walk: 4, stride: 5, read: 15 };

export async function paperAmr(names, tall) {
  const sheet = new Image();
  sheet.src = '/Assets/amr/amr-character.webp';
  await sheet.decode();
  const w = 192, h = 256, k = sheet.naturalWidth / 4 / w;
  const cell = (c, name, x) => c.drawImage(sheet, POSES[name] % 4 * w * k, Math.floor(POSES[name] / 4) * h * k, w * k, h * k, x + 5, 5, w - 10, h - 10);
  // Each pose gets a cream edge, like a cut-out from a comic. The blank version is the card behind the print.
  const strip = blank => {
    const t = drawn(w * names.length, h, c => {
      names.forEach((name, i) => {
        for (let a = 0; a < 16; a++) {
          c.save();
          c.translate(Math.cos(a * Math.PI / 8) * 4, Math.sin(a * Math.PI / 8) * 4);
          cell(c, name, i * w);
          c.restore();
        }
      });
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w * names.length, h);
      c.globalCompositeOperation = 'source-over';
      if (!blank) names.forEach((name, i) => cell(c, name, i * w));
    });
    t.repeat.set(1 / names.length, 1);
    return t;
  };
  const print = strip(false), plain = strip(true);
  const paper = map => new MeshStandardMaterial({ map, alphaTest: .5, alphaToCoverage: true, roughness: .8, side: 2 });
  const shape = new PlaneGeometry(tall * .75, tall), front = new Mesh(shape, paper(print));
  front.position.z = 2.6;
  // A few plain layers give the card its thickness.
  const layers = new InstancedMesh(shape, paper(plain), 7), at = new Matrix4();
  for (let i = 0; i < 7; i++) layers.setMatrixAt(i, at.makeTranslation(0, 0, i * .4));
  front.castShadow = layers.castShadow = layers.receiveShadow = true;
  const card = new Group();
  card.add(front, layers);
  card.position.y = tall / 2 + .6;

  function pose(name, flip = false) {
    for (const map of [print, plain]) {
      map.repeat.x = (flip ? -1 : 1) / names.length;
      map.offset.x = (names.indexOf(name) + (flip ? 1 : 0)) / names.length;
    }
  }
  pose(names[0]);
  return { card, pose };
}
