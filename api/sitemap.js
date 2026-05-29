export const config = { runtime: 'edge' };

const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_KEY;
const SITE = 'https://amrelharony.com';
const SITEMAP_LIMIT = 5000;

if (!SB_URL || !SB_KEY) console.error('[sitemap] SUPABASE_URL / SUPABASE_KEY not configured');

export default async function handler() {
  let articles = [];
  try {
    // Explicit limit defends against PostgREST silently capping at its default (1000)
    // and also against unbounded payloads. 5000 is well above expected article count
    // and far below sitemap.org's 50000-URL guidance.
    const res = await fetch(
      `${SB_URL}/rest/v1/longform_articles?select=slug,title,cover_image,updated_at,created_at&published=eq.true&order=created_at.desc&limit=${SITEMAP_LIMIT}`,
      { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, Accept: 'application/json' } }
    );
    articles = await res.json();
    if (!Array.isArray(articles)) articles = [];
  } catch (e) {
    console.error('[sitemap] Failed to fetch articles:', e.message);
  }

  const articleEntries = articles.map(a => {
    const lastmod = (a.updated_at || a.created_at || '').slice(0, 10);
    const imgTag = a.cover_image ? `\n    <image:image>\n      <image:loc>${esc(a.cover_image)}</image:loc>\n      <image:title>${esc(a.title)}</image:title>\n    </image:image>` : '';
    return `  <url>
    <loc>${SITE}/?post=${encodeURIComponent(a.slug)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>${imgTag}
  </url>`;
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${SITE}/</loc>
    <changefreq>monthly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE}/?blog=feed</loc>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
${articleEntries}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
    }
  });
}

function esc(s) {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
