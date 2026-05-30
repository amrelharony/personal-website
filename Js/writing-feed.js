// writing-feed.js — Self-contained renderer for the homepage WRITING section.
// Replaces the inline feeds previously drawn by blog-analytics.js / microblog.js
// (now removed). Reads published articles + thoughts from Supabase (window._sb,
// shared "Connect" DB) and links out to the standalone blog at blog.amrelharony.com.
(function () {
  'use strict';
  var BLOG = 'https://blog.amrelharony.com';

  function esc(s) {
    return (s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDate(d) {
    try {
      var dt = new Date(d);
      if (isNaN(dt.getTime())) return '';
      return dt.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) { return ''; }
  }
  function readingTime(t) {
    var w = (t || '').split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(w / 200)) + ' min read';
  }
  function relTime(d) {
    var s = Math.floor(Math.max(0, Date.now() - new Date(d).getTime()) / 1000);
    if (s < 60) return 'just now';
    var m = Math.floor(s / 60); if (m < 60) return m + 'm ago';
    var h = Math.floor(m / 60); if (h < 24) return h + 'h ago';
    var dy = Math.floor(h / 24); if (dy < 7) return dy + 'd ago';
    return fmtDate(d);
  }
  function reveal(container) {
    requestAnimationFrame(function () {
      container.querySelectorAll('.blog-inline-post').forEach(function (el) { el.classList.add('visible'); });
    });
  }

  var artFeed = document.getElementById('inlineArticleFeed');
  var thoughtFeed = document.getElementById('inlineBlogFeed');

  function renderArticles(list) {
    if (!artFeed) return;
    if (!list || !list.length) {
      artFeed.innerHTML = '<div style="text-align:center;color:#6b7a90;font-size:11px;padding:16px;font-family:\'JetBrains Mono\',monospace">No articles published yet.</div>';
      return;
    }
    artFeed.innerHTML = list.slice(0, 5).map(function (a, i) {
      var excerpt = esc((a.excerpt || '').slice(0, 140)) + ((a.excerpt || '').length > 140 ? '…' : '');
      var tags = (a.tags || []).slice(0, 3).map(function (t) { return '<span class="blog-inline-tag">' + esc(t) + '</span>'; }).join(' ');
      return '<a class="blog-inline-post" href="' + BLOG + '/p/' + encodeURIComponent(a.slug) + '" style="display:block;transition-delay:' + (i * 60) + 'ms">' +
        '<div style="font-family:\'JetBrains Mono\',monospace;font-size:9px;color:#6b7a90;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">' + fmtDate(a.created_at) + ' · ' + readingTime(a.content || a.excerpt || '') + '</div>' +
        '<div style="font-size:15px;font-weight:700;color:var(--text);margin-bottom:4px;line-height:1.3">' + esc(a.title) + '</div>' +
        (excerpt ? '<div style="font-size:12px;color:#6b7a90;line-height:1.5;margin-bottom:6px">' + excerpt + '</div>' : '') +
        (tags ? '<div style="display:flex;gap:4px;flex-wrap:wrap">' + tags + '</div>' : '') +
        '</a>';
    }).join('');
    reveal(artFeed);
  }

  function renderThoughts(list) {
    if (!thoughtFeed) return;
    if (!list || !list.length) {
      thoughtFeed.innerHTML = '<div style="text-align:center;color:#6b7a90;font-size:11px;padding:16px;font-family:\'JetBrains Mono\',monospace">No thoughts yet.</div>';
      return;
    }
    thoughtFeed.innerHTML = list.slice(0, 5).map(function (p, i) {
      var body = esc(p.content || '').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '<code>$1</code>');
      return '<a class="blog-inline-post" href="' + BLOG + '/thoughts" style="display:block;transition-delay:' + (i * 60) + 'ms">' +
        '<div class="blog-inline-content">' + body + '</div>' +
        '<div class="blog-inline-meta"><span>' + relTime(p.created_at) + '</span></div>' +
        '</a>';
    }).join('');
    reveal(thoughtFeed);
  }

  function skeleton(el) {
    if (el) el.innerHTML = [0, 1, 2].map(function () { return '<div class="blog-inline-post visible" style="opacity:.5">&nbsp;</div>'; }).join('');
  }

  skeleton(artFeed); skeleton(thoughtFeed);

  if (window._sb) {
    window._sb.from('longform_articles').select('title,slug,excerpt,content,created_at,tags').eq('published', true).order('created_at', { ascending: false }).limit(5)
      .then(function (r) { renderArticles(r.data || []); }).catch(function () { renderArticles([]); });
    window._sb.from('microblog').select('content,created_at,pinned').order('pinned', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(5)
      .then(function (r) { renderThoughts(r.data || []); }).catch(function () { renderThoughts([]); });
  } else {
    renderArticles([]); renderThoughts([]);
  }
})();
