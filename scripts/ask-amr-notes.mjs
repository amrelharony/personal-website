// What the AI in Ask Amr knows: the written answers, and what the pages say. The AI service reads it from /ask-amr.txt.
// scripts/stage-public.mjs writes it with every release, so nobody has to keep it up to date.
// Everybody can read this file. The homepage shows email, WhatsApp and Telegram only on request, so they stay out of it.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const SITE = 'https://amrelharony.com';
const PAGES = [['/', '_index.html'], ['/books', 'books.html'], ['/speaking', 'speaking.html'], ['/mentoring', 'mentoring.html'], ['/speaker-kit', 'speaker-kit.html'],
  ['/agentic-banking', 'agentic-banking.html'], ['/agile-at-work-vol-2', 'agile-at-work-vol-2.html']];
const HIDDEN = /mailto:|tel:|wa\.me|whatsapp|t\.me\/|telegram/i;
// Counters and buttons of the page, which say nothing without it.
const FURNITURE = /^(?:QR|FB|LOCATING|LVL|\d+ XP|--|Met me)|\bat \.$/;

const SIGNS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', middot: '·', rarr: '→', larr: '←', copy: '©', times: '×' };
const signs = text => text.replace(/&(?:#(x?)([\da-f]+)|(\w+));/gi, (all, hex, code, name) => name ? SIGNS[name] ?? all : String.fromCodePoint(parseInt(code, hex ? 16 : 10)));

export function textOf(html) {
  const main = html.match(/<main[\s\S]*<\/main>/i)?.[0] ?? html.match(/<body[\s\S]*<\/body>/i)[0];
  return signs(main
    .replace(/<!--[\s\S]*?-->|<(script|style|svg|nav|form|button|select|dialog|template|noscript|canvas|iframe)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<a\b[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (all, address, words) => {
      const label = words.replace(/<[^>]*>/g, ' ').trim();
      return !label || HIDDEN.test(address) ? ' ' : /^(?:https:|\/(?!\/))/.test(address) ? `${label} (${address.startsWith('/') ? SITE : ''}${address}) ` : label;
    })
    .replace(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi, (all, words) => `\n### ${words.replace(/<[^>]*>|\s+/g, ' ').trim()}\n`)
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/?(?:p|div|section|article|header|footer|ul|ol|dl|dt|dd|tr|table|figure|figcaption|blockquote|details|summary|br|h[4-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' '))
    .split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(line => /[\p{L}\p{N}]/u.test(line) && !/[^\s/]+@\S+\.\w+/.test(line) && !FURNITURE.test(line))
    .filter((line, i, all) => all.indexOf(line) === i).join('\n');
}

export function notes() {
  const context = read('Js/portfolio-context.js');
  const { questions } = runInNewContext(`const window = {}; ${context.slice(context.indexOf('const portfolioBooks'), context.indexOf('const _SB_URL'))}; ${read('Js/amr-answers.js')}; window.AmrAnswers`, { location: {}, document: {} });
  const answers = Object.values(questions).map(({ ask, answer, links }) =>
    `## ${ask}\n${answer.replaceAll('**', '')}\n${links.map(([words, address]) => `${words}: ${address.startsWith('/') ? SITE : ''}${address}`).join('\n')}`);
  const pages = PAGES.flatMap(([path, file]) => {
    // Every part names its page, so that each can be found and linked on its own.
    return textOf(read(file)).split(/^(?=### )/m).map(part => part.startsWith('### ') ? part.slice(4) : 'Start\n' + part)
      .filter(part => part.length > 60).map(part => `## ${SITE}${path} · ${part.trim()}`);
  });
  return `# What Amr Elharony's website ${SITE} says\n\n${[...answers, ...pages].join('\n\n')}\n`;
}

if (process.argv.includes('--show')) process.stdout.write(notes());
