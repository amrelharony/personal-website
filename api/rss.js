export const config = { runtime: 'edge' };

const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_KEY;
const SITE = 'https://amrelharony.com';

if (!SB_URL || !SB_KEY) console.error('[rss] SUPABASE_URL / SUPABASE_KEY not configured');

export default async function handler() {
  let articles = [];
  try {
    const res = await fetch(
      `${SB_URL}/rest/v1/longform_articles?select=title,slug,excerpt,created_at,tags&published=eq.true&order=created_at.desc&limit=50`,
      { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, Accept: 'application/json' } }
    );
    articles = await res.json();
    if (!Array.isArray(articles)) articles = [];
  } catch (e) {
    console.error('[rss] Failed to fetch articles:', e.message);
  }

  // Drop items with unparseable created_at rather than promoting them to "now",
  // which would float them to the top of every reader's feed on every refresh.
  const items = articles.map(a => {
    const d = new Date(a.created_at);
    if (isNaN(d.getTime())) return null;
    const link = `${SITE}/?post=${encodeURIComponent(a.slug)}`;
    const cats = (a.tags || []).map(t => `<category>${esc(t)}</category>`).join('');
    return `    <item>
      <title>${esc(a.title)}</title>
      <link>${link}</link>
      <description>${esc(a.excerpt || '')}</description>
      <pubDate>${d.toUTCString()}</pubDate>
      <guid>${link}</guid>
      ${cats}
    </item>`;
  }).filter(Boolean).join('\n');

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>The Bilingual Executive Blog — Amr Elharony</title>
  <link>${SITE}/?blog=feed</link>
  <description>Deep dives on Agile, FinTech, and Digital Transformation</description>
  <language>en-us</language>
  <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
${items}
</channel>
</rss>`;

  return new Response(rss, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
    }
  });
}

function esc(s) {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
