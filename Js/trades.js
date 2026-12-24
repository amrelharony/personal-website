// Live trades: bitcoin, ether and solana as they are bought and sold on Binance, counted over the last minute.
// Only real trades are shown. If Binance can't be reached the tray stays empty and the window says so.
import { scenePopup } from './scene-popup.js';

const HOSTS = ['wss://stream.binance.com:9443', 'wss://stream.binance.com:443'];
const COINS = [['BTCUSDT', 'Bitcoin', 0], ['ETHUSDT', 'Ether', 2], ['SOLUSDT', 'Solana', 2]];
const WORTH = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000], FULL = 44, MOST = 49, WINDOW = 60;
const $ = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; };
const dollars = n => n >= 1e6 ? `$${(n / 1e6).toLocaleString('en', { maximumFractionDigits: 1 })} million` : `$${Math.round(n).toLocaleString('en')}`;

let popup, socket = null, tries = 0, retry = 0, timer = 0, since = 0, worth = 1000, heard = 0, rang = 0;
const told = {}, books = COINS.map(() => ({ price: 0, seconds: new Map() }));

function build() {
  popup = scenePopup({
    id: 'tradesOverlay', title: 'Live trades',
    intro: 'What people buy and sell on Binance right now. The piles show the last minute.',
    label: 'Three piles of coins on a tray, for bitcoin, ether and solana',
    make: async (canvas, theme) => (await import('./trades-3d.js')).createTrades(canvas, { theme }),
    flat, opened, closed,
  });
  told.note = $('p', 'scene-note', 'Asking Binance…');
  told.note.setAttribute('role', 'status');
  const list = $('div', 'trade-list');
  told.rows = COINS.map(([, name]) => {
    const row = $('section'), head = $('h3', '', name), price = $('b', '', '–'), bar = $('div', 'trade-bar'), share = $('i'), words = $('p', '', 'No trades yet');
    bar.append(share);
    row.append(head, price, bar, words);
    list.append(row);
    return { price, share, words };
  });
  popup.body.append(told.note, list, $('p', 'trade-small', 'Green shows buying and gold shows selling. Prices in US dollars, from the public Binance feed. This is not investment advice.'));
}

function connect() {
  clearTimeout(retry);
  const host = HOSTS[tries % HOSTS.length], line = socket = new WebSocket(`${host}/stream?streams=${COINS.map(([symbol]) => `${symbol.toLowerCase()}@trade`).join('/')}`);
  line.onmessage = ({ data }) => {
    let trade;
    try { trade = JSON.parse(data).data; } catch { return; }
    const k = COINS.findIndex(([symbol]) => symbol === trade?.s), price = +trade?.p, sum = price * trade?.q;
    if (k < 0 || !(sum > 0)) return;
    const second = Math.floor(Date.now() / 1000), book = books[k], slot = book.seconds.get(second) || book.seconds.set(second, [0, 0]).get(second);
    slot[trade.m ? 1 : 0] += sum;                 // m: the buyer was waiting, so somebody sold.
    book.price = price;
    since ||= second; heard = second; tries = 0;
    if (Date.now() - rang > 200) { rang = Date.now(); window._sono?.vizTrade(trade); }   // Heard only if the visitor turned the sound on.
  };
  line.onclose = () => {
    if (line !== socket) return;
    tries++;
    retry = setTimeout(connect, Math.min(30000, 800 * 2 ** Math.min(tries, 6)));
  };
}

function tell() {
  if (document.hidden) return;
  const now = Math.floor(Date.now() / 1000);
  const sums = books.map(book => {
    let bought = 0, sold = 0;
    for (const [second, [buy, sell]] of book.seconds) if (second < now - WINDOW) book.seconds.delete(second); else { bought += buy; sold += sell; }
    return { bought, all: bought + sold };
  });
  const most = Math.max(...sums.map(s => s.all));
  // A coin keeps its worth until the piles get too high or too low.
  if (most / worth > MOST || most && most / worth < 12) worth = WORTH.find(w => most / w <= FULL) || WORTH.at(-1);
  sums.forEach(({ bought, all }, k) => {
    const { price, share, words } = told.rows[k], digits = COINS[k][2];
    if (!all) return;
    const part = Math.round(bought / all * 100);
    price.textContent = `$${books[k].price.toLocaleString('en', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
    share.style.width = `${part}%`;
    share.parentElement.className = 'trade-bar on';
    words.textContent = `${dollars(all)} traded, ${part}% of it bought`;
  });
  popup.scene()?.setPiles(sums.map(s => s.all / worth));
  popup.host()?.wake();
  if (!popup.scene()) flat(popup.view, sums.map(s => s.all / worth));
  const seconds = since ? now - since : 0;
  told.note.textContent = !since ? tries > 1 ? 'Binance can’t be reached from here, so the tray stays empty.' : 'Asking Binance…'
    : now - heard > 15 ? 'The line to Binance is quiet. Trying again…'
      : `One coin is ${dollars(worth)}.${seconds < WINDOW ? ` Counting for ${seconds} of ${WINDOW} seconds.` : ''}`;
}

function opened() {
  for (const book of books) book.seconds.clear();
  for (const { share, words } of told.rows) { share.parentElement.className = 'trade-bar'; share.style.width = 0; words.textContent = 'No trades yet'; }
  since = heard = tries = 0;
  connect();
  tell();
  timer = setInterval(tell, 700);
}
function closed() {
  clearInterval(timer); clearTimeout(retry);
  const line = socket;
  socket = null;
  line?.close();
}

// Without WebGL: the piles from the side.
function flat(view, counts = [0, 0, 0]) {
  const canvas = view.querySelector('canvas') || view.appendChild($('canvas')), w = canvas.width = 900, h = canvas.height = 700, c = canvas.getContext('2d'), css = getComputedStyle(popup.box);
  c.fillStyle = css.getPropertyValue('--text');
  c.beginPath(); c.roundRect(60, 560, w - 120, 34, 17); c.fill();
  c.font = '600 28px Inter, Arial, sans-serif'; c.textAlign = 'center';
  COINS.forEach(([, name], k) => {
    const x = 190 + k * 260;
    c.fillStyle = css.getPropertyValue('--text'); c.fillText(name, x, 636);
    for (let i = 0; i < Math.round(counts[k]); i++) {
      c.fillStyle = [css.getPropertyValue('--gold'), css.getPropertyValue('--accent'), css.getPropertyValue('--sub')][k];
      c.beginPath(); c.roundRect(x - 100 + i % 3 * 68, 538 - Math.floor(i / 3) * 24, 62, 20, 7); c.fill();
    }
  });
}

export function openTrades() {
  if (!popup) build();
  return popup.open();
}
