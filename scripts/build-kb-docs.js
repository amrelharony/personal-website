/**
 * build-kb-docs.js
 *
 * Parses the book, DBA thesis, and LinkedIn articles into KB matcher
 * entries consumed by ai3d.js at runtime.
 *
 * Usage:  node scripts/build-kb-docs.js
 * Output: Js/kb-docs.js
 */

import { readFileSync, readdirSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { parse as parseHTML } from 'node-html-parser';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

// ─── Encoding-safe source reader ─────────────────────────────────
// The book/thesis .txt are Windows-1252 (smart quotes/dashes); reading them as UTF-8
// turned those bytes into U+FFFD (�) that got baked into every fallback answer. Decode
// strict UTF-8 first (article HTML), fall back to Windows-1252, then normalize
// typographic punctuation to ASCII so the KB text is clean.
const _utf8Strict = new TextDecoder('utf-8', { fatal: true });
const _cp1252 = new TextDecoder('windows-1252');

function normalizePunct(s) {
  return s
    .replace(/[‘’‚‛]/g, "'")   // curly single quotes / apostrophes
    .replace(/[“”„‟]/g, '"')   // curly double quotes
    .replace(/[–—―]/g, '-')         // en / em dash
    .replace(/…/g, '...')                      // ellipsis
    .replace(/[   ]/g, ' ')         // non-breaking spaces
    .replace(/�/g, '');                        // strip any residual replacement chars
}

function readText(filePath) {
  const buf = readFileSync(filePath);
  let text;
  try { text = _utf8Strict.decode(buf); }   // valid UTF-8 (e.g. article HTML)
  catch { text = _cp1252.decode(buf); }      // legacy Windows-1252 (book/thesis .txt)
  return normalizePunct(text);
}

// ─── Stopwords ───────────────────────────────────────────────────
const STOP = new Set([
  'a','an','the','and','or','but','in','on','at','to','for','of','with',
  'by','from','up','about','into','over','after','is','am','are','was',
  'were','be','been','being','have','has','had','do','does','did','will',
  'would','shall','should','may','might','must','can','could','not','no',
  'nor','so','if','then','than','too','very','just','also','how','what',
  'which','who','whom','this','that','these','those','it','its','i','me',
  'my','we','our','you','your','he','him','his','she','her','they','them',
  'their','as','all','each','every','both','few','more','most','other',
  'some','such','only','own','same','when','where','why','while','out',
  'before','between','through','during','here','there','again','further',
  'once','above','below','any','because','until','against','down','off',
  'get','got','make','made','take','taken','come','go','know','see','way',
  'new','now','one','two','like','even','back','well','use','used','using',
  'much','many','still','us','let','de','la','el','en','es','das','der',
  'don','re','ve','ll','s','t','d','m','o','na','per','via','vs','etc',
]);

// ─── Helpers ─────────────────────────────────────────────────────

function extractKeywords(text) {
  return [...new Set(
    text.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 3 && !STOP.has(w))
  )];
}

function firstSentences(text, maxLen = 280) {
  const clean = text
    .replace(/\s+/g, ' ')
    .replace(/^\s+/, '')
    .trim();
  if (clean.length <= maxLen) return clean;

  let cut = clean.lastIndexOf('. ', maxLen);
  if (cut < 80) cut = clean.lastIndexOf(', ', maxLen);
  if (cut < 80) cut = maxLen;
  return clean.slice(0, cut + 1).trim();
}

function stripHtml(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

// ─── Book parser ─────────────────────────────────────────────────

function parseBook(filePath) {
  const raw = readText(filePath);
  const lines = raw.split(/\r?\n/);
  const entries = [];

  const sectionRe = /^(Prologue|Introduction|Chapter\s+\d+)\s*[:–—-]\s*(.+)/i;

  // Skip past the CONTENTS / TOC block. Scan from "CONTENTS" and find
  // the last consecutive dot-leader line (gap of 10+ lines = end of TOC).
  let tocStart = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^CONTENTS$/i.test(lines[i].trim())) { tocStart = i; break; }
  }
  let tocEnd = tocStart;
  let lastDotLine = tocStart;
  for (let i = tocStart; i < Math.min(tocStart + 200, lines.length); i++) {
    if (lines[i].includes('.....')) {
      lastDotLine = i;
    } else if (i - lastDotLine > 10 && lastDotLine > tocStart) {
      break;
    }
  }
  const bodyStart = lastDotLine + 1;

  const sections = [];
  for (let i = bodyStart; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.includes('.....')) continue;
    const m = line.match(sectionRe);
    if (m) {
      sections.push({ startLine: i, prefix: m[1].trim(), title: m[2].trim() });
    }
  }

  // Deduplicate: keep only first body occurrence per chapter
  const seen = new Set();
  const uniqueSections = sections.filter(s => {
    const key = s.prefix.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  for (let idx = 0; idx < uniqueSections.length; idx++) {
    const sec = uniqueSections[idx];
    const nextStart = idx + 1 < uniqueSections.length
      ? uniqueSections[idx + 1].startLine
      : Math.min(sec.startLine + 500, lines.length);

    const bodyLines = lines.slice(sec.startLine + 1, nextStart)
      .map(l => l.trim())
      .filter(l => l.length > 0);

    const bodyText = bodyLines.join(' ');
    if (bodyText.length < 40) continue;

    const titleKeys = extractKeywords(sec.title);
    const prefixKeys = extractKeywords(sec.prefix);
    const keys = [...new Set([
      ...prefixKeys,
      ...titleKeys,
      'bilingual executive', 'book',
    ])].slice(0, 12);

    entries.push({
      keys,
      cat: 'book',
      answer: `<strong>${sec.prefix}: ${sec.title}</strong> — ${firstSentences(bodyText, 250)}`,
    });
  }

  return entries;
}

// ─── Thesis parser ───────────────────────────────────────────────

function parseThesis(filePath) {
  const raw = readText(filePath);
  const lines = raw.split(/\r?\n/);
  const entries = [];

  const headingRe = /^(ABSTRACT|CHAPTER\s+(?:ONE|TWO|THREE|FOUR|FIVE)|FINDINGS AND RECOMMENDATIONS|REFERENCES)$/i;

  // Skip past the TABLE OF CONTENTS section
  let bodyStart = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^TABLE OF CONTENTS$/i.test(lines[i].trim())) {
      for (let j = i + 1; j < lines.length; j++) {
        if (headingRe.test(lines[j].trim()) && !lines[j].includes('\t')) {
          bodyStart = j;
          break;
        }
      }
      break;
    }
  }

  const sections = [];
  for (let i = bodyStart; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.includes('\t')) continue; // skip TOC-style tab+page lines
    const m = line.match(headingRe);
    if (m) {
      // Look for subtitle in the next non-empty lines
      let subtitle = '';
      for (let j = i + 1; j < Math.min(i + 20, lines.length); j++) {
        const sub = lines[j].trim();
        if (sub.length > 10 && /^[A-Z]/.test(sub) && !headingRe.test(sub) && !sub.includes('\t')) {
          subtitle = sub;
          break;
        }
      }
      sections.push({ startLine: i, heading: m[1].trim(), subtitle });
    }
  }

  // Deduplicate
  const seen = new Set();
  const uniqueSections = sections.filter(s => {
    const key = s.heading.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  for (let idx = 0; idx < uniqueSections.length; idx++) {
    const sec = uniqueSections[idx];
    const nextStart = idx + 1 < uniqueSections.length
      ? uniqueSections[idx + 1].startLine
      : Math.min(sec.startLine + 300, lines.length);

    const bodyLines = lines.slice(sec.startLine + 1, nextStart)
      .map(l => l.trim())
      .filter(l =>
        l.length > 30 &&
        !/^\d+\.\d+(\.\d+)?\s/.test(l) &&
        !/^Table|^Figure|^LIST OF/i.test(l) &&
        !/\t\d+$/.test(l) &&
        !/^\d+$/.test(l) &&
        !/^[A-Z\s]{5,}$/.test(l)               // skip all-caps section titles
      );

    const bodyText = bodyLines.join(' ');
    if (bodyText.length < 60) continue;

    const label = sec.subtitle
      ? `${sec.heading}: ${sec.subtitle}`
      : sec.heading;

    const titleKeys = extractKeywords(label);
    const keys = [...new Set([
      ...titleKeys,
      'dba', 'thesis', 'e-hrm', 'employee satisfaction', 'banque misr',
    ])].slice(0, 12);

    entries.push({
      keys,
      cat: 'thesis',
      answer: `<strong>DBA Thesis — ${label}</strong>: ${firstSentences(bodyText, 280)}`,
    });
  }

  return entries;
}

// ─── Article parser ──────────────────────────────────────────────

function parseArticles(dirPath) {
  const files = readdirSync(dirPath).filter(f => f.endsWith('.html'));
  const entries = [];
  let skipped = 0;

  for (const file of files) {
    try {
      const html = readText(join(dirPath, file));
      const root = parseHTML(html);

      const h1El = root.querySelector('h1');
      const titleEl = root.querySelector('title');
      const title = h1El
        ? stripHtml(h1El.innerHTML)
        : (titleEl ? stripHtml(titleEl.innerHTML) : '');

      if (!title || title.length < 5) { skipped++; continue; }

      // Collect body text from <div>, <p>, <ol>, <ul> inside <body>
      const body = root.querySelector('body');
      if (!body) { skipped++; continue; }

      const contentEls = body.querySelectorAll('div, p, ol, ul, blockquote');
      let bodyText = '';
      for (const el of contentEls) {
        const cls = el.getAttribute('class') || '';
        if (cls.includes('created') || cls.includes('published')) continue;
        bodyText += ' ' + stripHtml(el.innerHTML);
      }
      bodyText = bodyText.replace(/\s+/g, ' ').trim();

      if (bodyText.length < 50) { skipped++; continue; }

      // Subheadings for extra keywords
      const h3s = body.querySelectorAll('h3');
      let subheadingText = '';
      for (const h of h3s) {
        const t = stripHtml(h.innerHTML);
        if (!t.includes('LevelUp') && !t.includes('series')) {
          subheadingText += ' ' + t;
        }
      }

      const titleKeys = extractKeywords(title);
      const subKeys = extractKeywords(subheadingText);
      const keys = [...new Set([...titleKeys, ...subKeys, 'article', 'linkedin'])]
        .slice(0, 15);

      if (keys.length < 2) { skipped++; continue; }

      entries.push({
        keys,
        cat: 'article',
        answer: `<strong>${title}</strong> — ${firstSentences(bodyText, 220)}`,
      });
    } catch {
      skipped++;
    }
  }

  console.log(`  Articles parsed: ${entries.length}, skipped: ${skipped}`);
  return entries;
}

// ─── Main ────────────────────────────────────────────────────────

function main() {
  console.log('Building KB document entries...\n');

  const bookPath = join(ROOT, 'Assets', 'Documents', 'The Bilingual Executive.txt');
  const thesisPath = join(ROOT, 'Assets', 'Documents', 'DBA.txt');
  const articlesDir = join(ROOT, 'Assets', 'Articles');

  console.log('  Parsing book...');
  const bookEntries = parseBook(bookPath);
  console.log(`  Book entries: ${bookEntries.length}`);

  console.log('  Parsing thesis...');
  const thesisEntries = parseThesis(thesisPath);
  console.log(`  Thesis entries: ${thesisEntries.length}`);

  console.log('  Parsing articles...');
  const articleEntries = parseArticles(articlesDir);

  const all = [...bookEntries, ...thesisEntries, ...articleEntries];
  console.log(`\n  Total KB entries: ${all.length}`);

  const js = `// Auto-generated by scripts/build-kb-docs.js — do not edit\nwindow._KB_DOCS=${JSON.stringify(all)};\n`;
  const outPath = join(ROOT, 'Js', 'kb-docs.js');
  writeFileSync(outPath, js, 'utf-8');

  const sizeKB = (Buffer.byteLength(js, 'utf-8') / 1024).toFixed(1);
  console.log(`  Written ${outPath} (${sizeKB} KB)\n`);
}

main();
