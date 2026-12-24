// Where the visitors of this site come from: a globe, the numbers of the visit counter, and new visits as they happen.
// Only real visits are shown. Without the counter the globe stays empty and says so.
import { eachLandDot } from './land-dots.js';
import { scenePopup } from './scene-popup.js';

const LATEST = 50, REFRESH = 30000, KEPT = '_globe_stats_cache';
const NUMBERS = [['totalVisits', 'Visits so far'], ['uniqueVisitors', 'Visitors'], ['countries', 'Countries'], ['todayVisits', 'In the last 24 hours'], ['liveNow', 'In the last five minutes']];
const $ = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; };

let popup, places = [], countries = [], channel = null, timer = 0;
const told = {};

function build() {
  popup = scenePopup({
    id: 'globeOverlay', title: 'Where visitors come from',
    intro: 'Every line is a place somebody visited this site from. They all land in Cairo, my home.',
    label: 'A desk globe with a pin for each place and lines that lead to Cairo',
    make: async (canvas, theme) => {
      const { createGlobe } = await import('./globe-3d.js');
      return createGlobe(canvas, { theme, onFlight });
    },
    flat, opened, closed,
  });
  const list = $('dl', 'scene-numbers');
  for (const [key, label] of NUMBERS) {
    const row = $('div'), value = told[key] = $('dd', '', '–');
    row.append($('dt', '', label), value);
    list.append(row);
  }
  told.note = $('p', 'scene-note');
  told.note.setAttribute('role', 'status');
  told.where = $('div', 'scene-where');
  popup.body.append(told.note, list, told.where);
  watchHands();
}

// The visitor turns the globe with a finger or the mouse.
function watchHands() {
  const view = popup.view;
  let from = null;
  view.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointermove', e => {
    if (!from || !popup.scene()) return;
    popup.scene().drag((e.clientX - from[0]) / view.clientWidth, (e.clientY - from[1]) / view.clientHeight);
    from = [e.clientX, e.clientY];
    popup.host().wake();
  });
  for (const end of ['pointerup', 'pointercancel']) view.addEventListener(end, () => { from = null; popup.scene()?.release(); popup.host()?.wake(); });
}

const say = text => { told.note.textContent = text; };
const nameOf = place => place.name || 'an unknown country';
function onFlight(place) {
  if (!place) return say('Drag the globe to turn it.');
  say(`From ${nameOf(place)}${place.count > 1 ? `, ${place.count} of the latest visits` : ''}`);
  told.where.querySelectorAll('button').forEach(b => b.toggleAttribute('data-now', b.dataset.name === place.name));
}

function show(numbers) {
  for (const [key] of NUMBERS) if (Number.isFinite(numbers[key])) told[key].textContent = numbers[key].toLocaleString('en');
}
async function count() {
  const visits = () => window._sb.from('site_visits').select('*', { count: 'exact', head: true }), since = minutes => new Date(Date.now() - minutes * 6e4).toISOString();
  try {
    const [lands, all, people, now, day] = await Promise.all([
      window._sb.rpc('count_distinct_countries'), visits(), window._sb.rpc('count_unique_visitors'), visits().gte('created_at', since(5)), visits().gte('created_at', since(1440)),
    ]);
    const numbers = { countries: lands.data, totalVisits: all.count, uniqueVisitors: people.data, liveNow: now.count, todayVisits: day.count };
    if (!Number.isFinite(numbers.totalVisits)) throw Error('no numbers');
    try { localStorage.setItem(KEPT, JSON.stringify(numbers)); } catch {}
    show(numbers);
    return true;
  } catch {
    try { show(JSON.parse(localStorage.getItem(KEPT)) || {}); } catch {}
    return false;
  }
}

// Visits from the same spot become one place.
function gather(rows) {
  const spots = new Map();
  for (const { lat, lng, country } of rows) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const key = `${Math.round(lat)},${Math.round(lng)}`, spot = spots.get(key);
    if (spot) spot.count++; else spots.set(key, { lat, lng, name: country || '', count: 1 });
  }
  return [...spots.values()];
}
function listCountries() {
  const sums = new Map();
  for (const p of places) if (p.name) sums.set(p.name, (sums.get(p.name) || 0) + p.count);
  countries = [...sums].sort((a, b) => b[1] - a[1]);
  if (!countries.length) return;
  const most = countries[0][1], shown = countries.slice(0, 6), more = countries.length - shown.length, total = places.reduce((n, p) => n + p.count, 0);
  const list = $('ul');
  for (const [name, n] of shown) {
    const row = $('li'), button = $('button', '', name), bar = $('i');
    button.type = 'button'; button.dataset.name = name;
    button.append($('b', '', String(n)), bar);
    bar.style.width = `${n / most * 100}%`;
    button.addEventListener('click', () => { popup.scene()?.follow(name); popup.host()?.wake(); });
    row.append(button);
    list.append(row);
  }
  told.where.replaceChildren($('h3', '', `The latest ${total} visits`), list, ...more > 0 ? [$('p', '', `And ${more} more ${more === 1 ? 'country' : 'countries'}`)] : []);
}
async function latest() {
  try {
    const { data } = await window._sb.from('site_visits').select('lat,lng,country').not('lat', 'is', null).order('created_at', { ascending: false }).limit(LATEST);
    places = gather(data || []);
  } catch { return; }
  listCountries();
  popup.scene()?.setPlaces(places);
  popup.host()?.wake();
  if (!popup.scene()) flat(popup.view);
}

async function opened() {
  if (!window._sb) { await count(); return say('The visit counter can’t be reached right now, so there are no lines yet. You can still turn the globe.'); }
  say('Asking the visit counter…');
  const [known] = await Promise.all([count(), latest()]);
  if (!popup.box.open) return;
  if (!places.length) say(known ? 'No visit has told its place yet. You can turn the globe.' : 'The visit counter can’t be reached right now, so there are no lines yet. You can still turn the globe.');
  else if (!popup.scene() || !popup.host()?.moving()) say(`The latest visits came from ${places.length} ${places.length === 1 ? 'place' : 'places'}.`);
  timer = setInterval(() => { if (!document.hidden) count(); }, REFRESH);
  channel = window._sb.channel?.('globe-visits').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'site_visits' }, ({ new: row }) => {
    count();
    const [place] = gather([row]);
    if (!place) return;
    const same = places.find(p => Math.round(p.lat) === Math.round(place.lat) && Math.round(p.lng) === Math.round(place.lng));
    if (same) same.count++; else places.unshift(place);
    listCountries();
    popup.scene()?.arrive(place);
    popup.host()?.wake();
    say(`A new visit from ${row.city ? `${row.city}, ` : ''}${nameOf(place)}`);
  }).subscribe();
}
function closed() {
  clearInterval(timer);
  if (channel) window._sb?.removeChannel(channel);
  channel = null;
}

// Without WebGL: the same dots on a flat map.
function flat(view) {
  const canvas = view.querySelector('canvas') || view.appendChild($('canvas')), w = canvas.width = 1200, h = canvas.height = 640, c = canvas.getContext('2d');
  const css = getComputedStyle(popup.box), x = lng => (lng + 180) / 360 * w, y = lat => (84 - lat) / 144 * h, home = [x(31.2357), y(30.0444)];
  c.fillStyle = css.getPropertyValue('--accent');
  c.globalAlpha = .45;
  eachLandDot((lat, lng) => { c.beginPath(); c.arc(x(lng), y(lat), 2.1, 0, 7); c.fill(); });
  c.globalAlpha = 1;
  c.strokeStyle = c.fillStyle = css.getPropertyValue('--text');
  c.lineWidth = 2;
  for (const p of places) {
    const a = [x(p.lng), y(p.lat)];
    c.beginPath(); c.moveTo(...a); c.quadraticCurveTo((a[0] + home[0]) / 2, Math.min(a[1], home[1]) - Math.abs(a[0] - home[0]) * .22 - 10, ...home); c.stroke();
    c.beginPath(); c.arc(...a, 5, 0, 7); c.fill();
  }
  c.fillStyle = css.getPropertyValue('--gold');
  c.beginPath(); c.arc(...home, 9, 0, 7); c.fill();
}

export function openGlobe() {
  if (!popup) build();
  return popup.open();
}
