// The four books as 3D objects: covers, spines and pages that bend as they turn.
// One unit is 1% of a book's height. A closed book is centred on the origin.
import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader,
} from './vendor/three-0.188.0/three.min.js';
import { drawn } from './studio-3d.js';
import { BOOKS } from './book-pages.js';

const H = 100;
const ACROSS = 26, DOWN = 6;

async function load(file) {
  const t = await new TextureLoader().loadAsync('/Assets/' + file);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// A sheet hinged at x = 0. turn 0 lies flat to the right and 1 flat to the left.
function makeSheet(width, height, front, back, bend) {
  const count = (ACROSS + 1) * (DOWN + 1);
  const geo = new BufferGeometry();
  const at = new Float32Array(count * 3), uv = new Float32Array(count * 2), index = [];
  for (let j = 0, n = 0; j <= DOWN; j++) for (let i = 0; i <= ACROSS; i++, n++) {
    uv[n * 2] = i / ACROSS; uv[n * 2 + 1] = j / DOWN;
    if (i < ACROSS && j < DOWN) index.push(n, n + 1, n + ACROSS + 1, n + 1, n + ACROSS + 2, n + ACROSS + 1);
  }
  geo.setAttribute('position', new BufferAttribute(at, 3));
  geo.setAttribute('uv', new BufferAttribute(uv, 2));
  geo.setIndex(index);
  const g = new Group();
  back.side = BackSide;
  if (back.map) { back.map.wrapS = RepeatWrapping; back.map.repeat.x = -1; }
  g.add(new Mesh(geo, front), new Mesh(geo, back));
  for (const m of g.children) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }
  let last = -1;
  g.userData.turn = t => {
    if (t === last) return;
    last = t;
    const lift = Math.sin(Math.PI * t), step = width / ACROSS;
    for (let j = 0, n = 0; j <= DOWN; j++) {
      // The lower corner leads, the way a hand turns a page.
      const own = Math.min(1, Math.max(0, t + lift * bend * .07 * (.5 - j / DOWN)));
      let x = 0, z = 0;
      for (let i = 0; i <= ACROSS; i++, n++) {
        at[n * 3] = x; at[n * 3 + 1] = (j / DOWN - .5) * height; at[n * 3 + 2] = z;
        const a = Math.min(Math.PI, Math.max(0, Math.PI * own + lift * bend * (i / ACROSS - .42) * (t < .5 ? 1 : -1) * (1 - Math.abs(2 * t - 1) * .3)));
        x += Math.cos(a) * step; z += Math.sin(a) * step;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  };
  g.userData.turn(0);
  return g;
}

function drawSpine(book) {
  return drawn(Math.round(book.depth * 12), 1200, (c, w, h) => {
    c.fillStyle = book.cloth; c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2); c.rotate(Math.PI / 2);
    c.fillStyle = '#fffdf7'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${Math.min(w * .5, 46)}px Inter, system-ui, sans-serif`;
    c.fillText(book.spineText, 0, 0, h * .84);
  });
}

// pages: textures in reading order. Every turning leaf uses two, and the last one lies on the block.
export async function makeBook(id, { small = false, pages = [] } = {}) {
  const book = BOOKS[id];
  const W = H * book.ratio, D = book.depth;
  const [cover, spineArt, backArt] = await Promise.all([
    load(small ? book.small : book.front), book.spine ? load(book.spine) : drawSpine(book),
    book.back && !small ? load(book.back) : null]);

  const group = new Group();
  const add = (mesh, x, y, z) => {
    mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh;
  };
  // Satin rather than glossy, so the studio lights don't wash out dark covers.
  const gloss = map => new MeshPhysicalMaterial({ map, roughness: .55, clearcoat: .16, clearcoatRoughness: .4, envMapIntensity: .5, color: new Color(1.1, 1.1, 1.08) });
  const paper = (map = null) => new MeshStandardMaterial({ map, color: map ? '#fff' : '#f6efdf', roughness: .92 });

  const lines = drawn(4, 128, (c, w, h) => {
    for (let y = 0; y < h; y++) { c.fillStyle = ['#f7f0e0', '#e6dcc6', '#f3ebd8', '#d8ccb2'][y % 4]; c.fillRect(0, y, w, 1); }
  });
  const edge = (turned) => {
    const map = lines.clone();
    if (turned) { map.center.set(.5, .5); map.rotation = Math.PI / 2; }
    return new MeshStandardMaterial({ map, roughness: .95 });
  };
  const papers = pages.map(paper);
  const side = edge(true), ends = edge(false), last = papers.at(-1) || paper();
  add(new Mesh(new BoxGeometry(W - 1.2, H - 1.4, D - .3), [side, side, ends, ends, last, paper()]), -.4, 0, 0);

  const cloth = new MeshStandardMaterial({ color: book.cloth, roughness: .5 });
  const back = add(new Mesh(new BoxGeometry(W, H, .3), [cloth, cloth, cloth, cloth, paper(), backArt ? gloss(backArt) : cloth]), 0, 0, -D / 2);
  back.scale.z = 1;
  // The spine's inner face is paper coloured, since a hairline of it can show in the fold.
  const spine = add(new Mesh(new BoxGeometry(.3, H, 1), [paper(), gloss(spineArt), cloth, cloth, cloth, cloth]), -W / 2 - .15, 0, 0);

  const inside = new MeshStandardMaterial({ color: new Color(book.endpaper), roughness: .85 });
  const sheets = [makeSheet(W, H, gloss(cover), inside, .55)];
  for (let i = 0; i + 1 < pages.length; i += 2) sheets.push(makeSheet(W - 1, H - 1.4, papers[i], papers[i + 1], 1.5));
  for (const s of sheets) group.add(s);

  // turned: how far through the book, where 1 is the open cover and each further unit one leaf.
  function open(turned) {
    const n = sheets.length;
    sheets.forEach((s, i) => {
      const t = Math.min(1, Math.max(0, turned - i));
      s.userData.turn(t);
      // The stack order reverses once a sheet has crossed over. The closed cover overlaps the spine.
      s.position.set(-W / 2 - (i ? 0 : .15 * (1 - t)), 0, D / 2 + .03 + ((n - i) * (1 - t) + i * t) * .28 / n);
    });
    // The spine meets the closed cover, then sinks below the open pages.
    const bottom = -D / 2 - .15, top = D / 2 + .3 - .46 * Math.min(1, turned);
    spine.scale.z = top - bottom;
    spine.position.z = (top + bottom) / 2;
  }
  open(0);

  // Replaces a page's texture, for pages whose image arrives after the book is built.
  function setPage(i, map) {
    const old = papers[i].map;
    map.wrapS = old.wrapS; map.repeat.copy(old.repeat);
    papers[i].map = map;
    old.dispose();
  }

  function dispose() {
    group.traverse(o => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); }
    });
    lines.dispose();
  }
  return { group, open, setPage, dispose, width: W, height: H, depth: D, leaves: sheets.length };
}
