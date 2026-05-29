export const config = { runtime: 'edge' };

const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_KEY;
const SITE  = 'https://amrelharony.com';

if (!SB_URL || !SB_KEY) console.error('[og] SUPABASE_URL / SUPABASE_KEY not configured');

/* ── Markdown → HTML (Edge-compatible, no deps).
   Strategy: HTML-escape the *entire input first*, then run markdown rules on
   the escaped string. Markdown sigils (#, *, [, `, ...) are unaffected by
   HTML-escaping, so the rules still match; user-controlled text is now safely
   inert in HTML context. URL-bearing rules (link/image) revalidate href/src
   against an allowlist of schemes. */
function mdToHtml(md) {
  if (!md) return '';
  let html = esc(md);

  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) =>
    `<pre><code${lang ? ` class="language-${lang.replace(/[^a-zA-Z0-9_-]/g, '')}"` : ''}>${code.trimEnd()}</code></pre>`);

  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
    const safe = safeUrl(url);
    return safe ? `<img src="${safe}" alt="${alt}">` : '';
  });

  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) => {
    const safe = safeUrl(url);
    return safe ? `<a href="${safe}">${text}</a>` : text;
  });

  html = html.replace(/^#{6}\s+(.+)$/gm, '<h6>$1</h6>');
  html = html.replace(/^#{5}\s+(.+)$/gm, '<h5>$1</h5>');
  html = html.replace(/^#{4}\s+(.+)$/gm, '<h4>$1</h4>');
  html = html.replace(/^#{3}\s+(.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^#{2}\s+(.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^#{1}\s+(.+)$/gm, '<h1>$1</h1>');

  html = html.replace(/^(?:---|\*\*\*|___)\s*$/gm, '<hr>');

  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  html = html.replace(/^>\s+(.+)$/gm, '<blockquote>$1</blockquote>');

  html = html.replace(/(?:^[-*+]\s+.+$\n?)+/gm, m => {
    const items = m.trim().split('\n').map(l => `<li>${l.replace(/^[-*+]\s+/, '')}</li>`).join('');
    return `<ul>${items}</ul>`;
  });
  html = html.replace(/(?:^\d+\.\s+.+$\n?)+/gm, m => {
    const items = m.trim().split('\n').map(l => `<li>${l.replace(/^\d+\.\s+/, '')}</li>`).join('');
    return `<ol>${items}</ol>`;
  });

  html = html.replace(/^(?!<[a-z/])((?:(?!<[a-z/]).+\n?)+)/gm, m => {
    const t = m.trim();
    return t ? `<p>${t.replace(/\n/g, '<br>')}</p>` : '';
  });

  html = html.replace(/<\/blockquote>\s*<blockquote>/g, '<br>');
  return html;
}

/* Validate the actual URL inside a markdown link/image. The captured group
   is HTML-escaped (because we escaped the whole input first); decode entities
   to inspect the real scheme, reject anything that isn't web-safe, and
   re-escape the result for use in an HTML attribute. */
function safeUrl(url) {
  const decoded = url
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
  try {
    const u = new URL(decoded, SITE);
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(u.protocol)) return null;
    return esc(u.toString());
  } catch (_) {
    return null;
  }
}

export default async function handler(req) {
  const url  = new URL(req.url);
  const slug = url.searchParams.get('post');
  const blog = url.searchParams.get('blog');

  // Home page — no blog/post params
  if (!slug && !blog) {
    return fetch(new URL('/_index.html', url.origin));
  }

  // Blog feed page
  if (blog === 'feed' || (blog && !slug)) {
    return handleFeed(url);
  }

  // Individual article page
  return handleArticle(url, slug);
}

/* ═══════════════════════════════════════════════════
   INDIVIDUAL ARTICLE SSR
   ═══════════════════════════════════════════════════ */
async function handleArticle(url, slug) {
  let article;
  try {
    const res = await fetch(
      `${SB_URL}/rest/v1/longform_articles?slug=eq.${encodeURIComponent(slug)}&select=title,excerpt,cover_image,created_at,updated_at,tags,content&published=eq.true&limit=1`,
      { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, Accept: 'application/json' } }
    );
    const rows = await res.json();
    if (!rows || !rows.length) return fetch(new URL('/_index.html', url.origin));
    article = rows[0];
  } catch (e) {
    console.error('[og] Article fetch failed:', e.message);
    return fetch(new URL('/_index.html', url.origin));
  }

  const htmlRes = await fetch(new URL('/_index.html', url.origin));
  let html = await htmlRes.text();

  const articleUrl = `${SITE}/?post=${encodeURIComponent(slug)}`;
  const title = esc(article.title);
  const desc  = esc(article.excerpt || article.title);
  const rawImage = article.cover_image || '';
  const hasCover = !!rawImage;
  let image = `${SITE}/Assets/profile.jpg`;
  if (rawImage) {
    if (rawImage.startsWith('http')) {
      // Only allow HTTPS URLs from known domains
      try {
        const imgUrl = new URL(rawImage);
        if (imgUrl.protocol === 'https:') image = rawImage;
      } catch(_) { /* invalid URL, use default */ }
    } else {
      // Relative path — block traversal
      const cleaned = rawImage.replace(/^\/+/, '').split('/').filter(function(p) { return p !== '..' && p !== '.'; }).join('/');
      if (cleaned) image = `${SITE}/${cleaned}`;
    }
  }

  // Detect image content type for og:image:type
  const imgType = image.match(/\.png(\?|$)/i) ? 'image/png'
    : image.match(/\.webp(\?|$)/i) ? 'image/webp'
    : image.match(/\.gif(\?|$)/i) ? 'image/gif'
    : 'image/jpeg';

  // Replace meta tags
  html = html
    .replace(/<title>[^<]*<\/title>/, `<title>${title} \u2014 Amr Elharony</title>`)
    .replace(metaRe('property', 'og:type'),             `$1article"`)
    .replace(metaRe('property', 'og:title'),             `$1${title}"`)
    .replace(metaRe('property', 'og:description'),       `$1${desc}"`)
    .replace(metaRe('property', 'og:url'),               `$1${articleUrl}"`)
    .replace(metaRe('property', 'og:image'),             `$1${image}"`)
    .replace(metaRe('property', 'og:image:width'),       `$1${hasCover ? '1200' : '400'}"`)
    .replace(metaRe('property', 'og:image:height'),      `$1${hasCover ? '630' : '400'}"`)
    .replace(metaRe('property', 'og:image:alt'),         `$1${title}"`)
    .replace(metaRe('name',     'twitter:title'),        `$1${title}"`)
    .replace(metaRe('name',     'twitter:description'),  `$1${desc}"`)
    .replace(metaRe('name',     'twitter:image'),        `$1${image}"`)
    .replace(metaRe('name',     'twitter:image:alt'),    `$1${title}"`)
    .replace(metaRe('name',     'description'),          `$1${desc}"`)
    .replace(/(<link rel="canonical" href=")[^"]*"/,     `$1${articleUrl}"`);

  // Inject og:image:type for WhatsApp compatibility
  html = html.replace(
    /(<meta\s+property="og:image:alt"[^>]*>)/,
    `$1\n    <meta property="og:image:type" content="${imgType}">`
  );

  // Inject article:published_time, article:modified_time, article:author, article:tag
  const articleMeta = [
    `<meta property="article:published_time" content="${article.created_at}">`,
    `<meta property="article:modified_time" content="${article.updated_at || article.created_at}">`,
    `<meta property="article:author" content="${SITE}">`,
    ...(article.tags || []).map(t => `<meta property="article:tag" content="${esc(t)}">`)
  ].join('\n    ');
  html = html.replace('</head>', `    ${articleMeta}\n</head>`);

  // JSON-LD: BlogPosting + BreadcrumbList
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.excerpt || '',
    datePublished: article.created_at,
    dateModified: article.updated_at || article.created_at,
    author: { '@type': 'Person', name: 'Amr Elharony', url: SITE },
    publisher: { '@type': 'Person', name: 'Amr Elharony' },
    url: articleUrl,
    image: image,
    keywords: (article.tags || []).join(', ')
  });
  const breadcrumb = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/?blog=feed` },
      { '@type': 'ListItem', position: 3, name: article.title, item: articleUrl }
    ]
  });
  html = html.replace('</head>', `<script type="application/ld+json">${ld}</script>\n<script type="application/ld+json">${breadcrumb}</script>\n</head>`);

  // ═══ SSR: Render article body into #blogView ═══
  const contentHtml = renderArticleContent(article, slug);
  html = html.replace(
    '<div id="blogView" style="display:none"></div>',
    `<div id="blogView" style="display:none"><div id="lbSSR" style="display:none" aria-hidden="true">${contentHtml}</div></div>`
  );

  // Add a <noscript> block so non-JS users (and crawlers) see the content
  html = html.replace(
    '</body>',
    `<noscript><style>#lbSSR{display:block!important}#blogView{display:block!important}#app{display:none}#preloader{display:none}#introOverlay{display:none}.noise,.mesh,#bgC,.sbar,.cg,.cd{display:none}</style></noscript>\n</body>`
  );

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 's-maxage=60, stale-while-revalidate=300'
    }
  });
}

/* ═══════════════════════════════════════════════════
   BLOG FEED SSR
   ═══════════════════════════════════════════════════ */
async function handleFeed(url) {
  const htmlRes = await fetch(new URL('/_index.html', url.origin));
  let html = await htmlRes.text();

  const feedUrl = `${SITE}/?blog=feed`;
  const feedTitle = 'Blog — Amr Elharony';
  const feedDesc = 'The Bilingual Executive Blog — Deep dives on Agile, FinTech, and Digital Transformation by Amr Elharony.';

  // Update meta tags for the feed page
  html = html
    .replace(/<title>[^<]*<\/title>/, `<title>${feedTitle}</title>`)
    .replace(metaRe('property', 'og:type'),              `$1website"`)
    .replace(metaRe('property', 'og:title'),             `$1${esc(feedTitle)}"`)
    .replace(metaRe('property', 'og:description'),       `$1${esc(feedDesc)}"`)
    .replace(metaRe('property', 'og:url'),               `$1${feedUrl}"`)
    .replace(metaRe('property', 'og:image'),             `$1${SITE}/Assets/profile.jpg"`)
    .replace(metaRe('name',     'twitter:title'),        `$1${esc(feedTitle)}"`)
    .replace(metaRe('name',     'twitter:description'),  `$1${esc(feedDesc)}"`)
    .replace(metaRe('name',     'twitter:image'),        `$1${SITE}/Assets/profile.jpg"`)
    .replace(metaRe('name',     'description'),          `$1${esc(feedDesc)}"`)
    .replace(/(<link rel="canonical" href=")[^"]*"/,     `$1${feedUrl}"`);

  // Fetch published articles for the feed listing
  let articles = [];
  try {
    const res = await fetch(
      `${SB_URL}/rest/v1/longform_articles?select=title,slug,excerpt,created_at,tags&published=eq.true&order=created_at.desc&limit=50`,
      { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, Accept: 'application/json' } }
    );
    articles = await res.json();
    if (!Array.isArray(articles)) articles = [];
  } catch (_) {}

  if (articles.length) {
    const feedHtml = renderFeedList(articles);
    html = html.replace(
      '<div id="blogView" style="display:none"></div>',
      `<div id="blogView" style="display:none"><div id="lbSSR" style="display:none" aria-hidden="true">${feedHtml}</div></div>`
    );

    // Add noscript
    html = html.replace(
      '</body>',
      `<noscript><style>#lbSSR{display:block!important}#blogView{display:block!important}#app{display:none}#preloader{display:none}#introOverlay{display:none}.noise,.mesh,#bgC,.sbar,.cg,.cd{display:none}</style></noscript>\n</body>`
    );

    // JSON-LD for the feed/blog page
    const blogLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: 'The Bilingual Executive Blog',
      description: feedDesc,
      url: feedUrl,
      author: { '@type': 'Person', name: 'Amr Elharony', url: SITE },
      blogPost: articles.slice(0, 20).map(a => ({
        '@type': 'BlogPosting',
        headline: a.title,
        description: a.excerpt || '',
        datePublished: a.created_at,
        url: `${SITE}/?post=${encodeURIComponent(a.slug)}`,
        keywords: (a.tags || []).join(', ')
      }))
    });
    html = html.replace('</head>', `<script type="application/ld+json">${blogLd}</script>\n</head>`);
  }

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 's-maxage=60, stale-while-revalidate=300'
    }
  });
}

/* ═══════════════════════════════════════════════════
   RENDER HELPERS
   ═══════════════════════════════════════════════════ */

function renderArticleContent(article, slug) {
  const title = esc(article.title);
  const date = fmtDate(article.created_at);
  const isoDate = new Date(article.created_at).toISOString();
  const excerpt = article.excerpt ? `<p class="lb-article-excerpt">${esc(article.excerpt)}</p>` : '';
  const readTime = readingTime(article.content);
  const coverSrc = article.cover_image ? safeUrl(article.cover_image) : null;
  const cover = coverSrc
    ? `<img class="lb-cover-img" src="${coverSrc}" alt="${title}">`
    : '';
  const tags = (article.tags || []).length
    ? `<div class="lb-article-tags">${(article.tags || []).map(t => `<span class="lb-card-tag">${esc(t)}</span>`).join('')}</div>`
    : '';

  let bodyHtml = '';
  try {
    let rawHtml = mdToHtml(article.content || '');
    // Sanitize: strip dangerous tags, event attributes, and URL schemes
    rawHtml = rawHtml
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<\/script>/gi, '')
      .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
      .replace(/<iframe\b[^>]*\/?>/gi, '')
      .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, '')
      .replace(/<embed\b[^>]*\/?>/gi, '')
      .replace(/<form\b[^>]*>[\s\S]*?<\/form>/gi, '')
      .replace(/<input\b[^>]*\/?>/gi, '')
      .replace(/<textarea\b[^>]*>[\s\S]*?<\/textarea>/gi, '')
      .replace(/<button\b[^>]*>[\s\S]*?<\/button>/gi, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<link\b[^>]*\/?>/gi, '')
      .replace(/<meta\b[^>]*\/?>/gi, '')
      .replace(/<base\b[^>]*\/?>/gi, '')
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '')
      .replace(/\s+on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript\s*:/gi, 'blocked:')
      .replace(/vbscript\s*:/gi, 'blocked:')
      .replace(/data\s*:[^,]*(?:text\/html|javascript|ecmascript|x-javascript|application\/javascript|application\/ecmascript|application\/x-javascript)/gi, 'blocked:data');
    bodyHtml = rawHtml;
  } catch (_) {
    bodyHtml = `<p>${esc(article.content || '')}</p>`;
  }

  return `
    <div class="lb-wrap">
      <nav class="lb-nav">
        <div style="display:flex;align-items:center;gap:16px">
          <a class="lb-nav-back" href="/?blog=feed"><i class="fa-solid fa-arrow-left"></i> <span>Articles</span></a>
          <span class="lb-nav-sep"></span>
          <a class="lb-nav-brand" href="/">AMR ELHARONY</a>
        </div>
      </nav>
      <article class="lb-article" itemscope itemtype="https://schema.org/BlogPosting">
        <header class="lb-article-header">
          <div class="lb-article-date"><time datetime="${isoDate}" itemprop="datePublished">${date}</time></div>
          <h1 class="lb-article-h1" itemprop="headline">${title}</h1>
          ${excerpt}
          <div class="lb-article-meta">
            <span itemprop="author" itemscope itemtype="https://schema.org/Person"><meta itemprop="name" content="Amr Elharony">${readTime}</span>
          </div>
        </header>
        ${cover}
        <div class="lb-content" itemprop="articleBody">${bodyHtml}</div>
        ${tags}
        <footer class="lb-article-footer">
          <div class="lb-author-card">
            <img class="lb-author-avatar" src="Assets/profile.jpg" alt="Amr Elharony">
            <div class="lb-author-info">
              <div class="lb-author-name">Amr Elharony</div>
              <div class="lb-author-bio">Delivery Lead, Mentor, FinTech Author &amp; Speaker — bridging banking and technology to deliver measurable digital transformation across MENA.</div>
            </div>
          </div>
        </footer>
      </article>
    </div>`;
}

function renderFeedList(articles) {
  const cards = articles.map(a => {
    const articleUrl = `/?post=${encodeURIComponent(a.slug)}`;
    const tags = (a.tags || []).slice(0, 3).map(t => `<span class="lb-card-tag">${esc(t)}</span>`).join('');
    return `
      <article class="lb-card-v2">
        <div class="lb-card-v2-body">
          <div class="lb-card-v2-date">${fmtDate(a.created_at)}</div>
          <h2 class="lb-card-v2-title"><a href="${articleUrl}">${esc(a.title)}</a></h2>
          <div class="lb-card-v2-excerpt">${esc((a.excerpt || '').slice(0, 200))}</div>
          <div class="lb-card-v2-footer"><div class="lb-card-v2-tags">${tags}</div></div>
        </div>
      </article>`;
  }).join('\n');

  return `
    <div class="lb-wrap" style="max-width:900px">
      <nav class="lb-nav">
        <div style="display:flex;align-items:center;gap:16px">
          <a class="lb-nav-brand" href="/">AMR ELHARONY</a>
        </div>
      </nav>
      <header class="lb-feed-header">
        <h1 class="lb-feed-title">THE BILINGUAL<br>EXECUTIVE BLOG</h1>
        <p class="lb-feed-sub">DEEP DIVES ON AGILE, FINTECH, AND DIGITAL TRANSFORMATION</p>
      </header>
      <main role="feed" aria-label="Article list">
        ${cards}
      </main>
    </div>`;
}

function fmtDate(d) {
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return 'Unknown date';
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch (_) { return 'Unknown date'; }
}

function readingTime(text) {
  const w = (text || '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(w / 200)) + ' min read';
}

function metaRe(attr, val) {
  const v = val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(<meta\\s+(?:[^>]*?\\s)?${attr}="${v}"[\\s\\S]*?content=")[^"]*"`);
}

function esc(s) {
  return (s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
