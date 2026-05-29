// blog-gamification.js — Bridge between Blog Engine & Gamification System
// Listens to blog events and triggers achievement unlocks, XP awards, streak tracking.
// Requires: blog-core.js, gamification.js, blog-reader-data.js
(function BlogGamification() {
  'use strict';

  var B = window._Blog;
  if (!B) return;

  var _initialized = false;
  var _articleOpenedAt = 0;
  var _currentSlug = null;
  var _deepReadIv = null;
  var _scrollWatchIv = null;
  var _popstateWired = false;

  // ════════════════════════════════════════════════════════
  // READING HISTORY HELPERS
  // ════════════════════════════════════════════════════════

  function getReadingHistory() {
    try { return JSON.parse(localStorage.getItem('_lb_reading_history') || '{}'); } catch (_) { return {}; }
  }

  function getReadingLists() {
    try { return JSON.parse(localStorage.getItem('_lb_reading_lists') || '[]'); } catch (_) { return []; }
  }

  function getReactions() {
    try { return JSON.parse(localStorage.getItem('_lb_reactions') || '{}'); } catch (_) { return {}; }
  }

  function countArticlesRead() {
    var h = getReadingHistory();
    return Object.keys(h).filter(function(k) { return h[k].progress > 0; }).length;
  }

  function countArticlesCompleted() {
    var h = getReadingHistory();
    return Object.keys(h).filter(function(k) { return h[k].completed; }).length;
  }

  function countTotalHighlights() {
    try {
      var hl = JSON.parse(localStorage.getItem('_lb_highlights') || '{}');
      var total = 0;
      Object.keys(hl).forEach(function(k) { total += (hl[k] || []).length; });
      return total;
    } catch (_) { return 0; }
  }

  function countBookmarkedArticles() {
    var lists = getReadingLists();
    var slugs = {};
    lists.forEach(function(list) {
      (list.articles || []).forEach(function(a) { slugs[a.slug || a] = true; });
    });
    return Object.keys(slugs).length;
  }

  function getDistinctReactionTypes() {
    var rx = getReactions();
    var types = {};
    Object.keys(rx).forEach(function(articleId) {
      Object.keys(rx[articleId] || {}).forEach(function(rk) {
        if (rx[articleId][rk]) types[rk] = true;
      });
    });
    return Object.keys(types);
  }

  // ════════════════════════════════════════════════════════
  // READING STREAK TRACKER
  // ════════════════════════════════════════════════════════

  function getReadingStreak() {
    try {
      var raw = localStorage.getItem('_lb_reading_streak');
      return raw ? JSON.parse(raw) : { days: [], streak: 0 };
    } catch (_) { return { days: [], streak: 0 }; }
  }

  function recordReadingDay() {
    var s = getReadingStreak();
    var today = new Date().toISOString().slice(0, 10);
    if (s.days.indexOf(today) !== -1) return s.streak;

    s.days.push(today);
    // Keep only last 30 days
    if (s.days.length > 30) s.days = s.days.slice(-30);

    // Calculate streak from today backwards (use UTC midnight for consistent day boundaries)
    var sorted = s.days.slice().sort().reverse();
    var streak = 1;
    for (var i = 1; i < sorted.length; i++) {
      var prev = new Date(sorted[i - 1] + 'T00:00:00Z');
      var curr = new Date(sorted[i] + 'T00:00:00Z');
      var diff = Math.round((prev - curr) / 86400000);
      if (diff === 1) streak++;
      else break;
    }
    s.streak = streak;
    localStorage.setItem('_lb_reading_streak', JSON.stringify(s));
    return streak;
  }

  // ════════════════════════════════════════════════════════
  // ACHIEVEMENT CHECK ENGINE
  // ════════════════════════════════════════════════════════

  function checkBlogAchievements() {
    var g = window._game;
    if (!g || typeof g.unlock !== 'function') return;
    var p = window.VDna ? window.VDna.get() : {};

    var articlesRead = countArticlesRead();
    var articlesCompleted = countArticlesCompleted();
    var totalHighlights = countTotalHighlights();
    var bookmarked = countBookmarkedArticles();
    var reactionTypes = getDistinctReactionTypes();
    var streak = getReadingStreak().streak;

    // Persist counts for challenge checks
    p._blogArticlesRead = articlesRead;
    p._blogArticlesCompleted = articlesCompleted;
    if (window.VDna) window.VDna.save();

    // ── Reading milestones ──
    if (articlesRead >= 1) g.unlock('blog_first_read');
    if (articlesRead >= 1) g.unlock('scholar_i');
    if (articlesRead >= 3) g.unlock('blog_3_articles');

    // Check if all articles read
    if (B._allFeedArticles && B._allFeedArticles.length > 0 && articlesRead >= B._allFeedArticles.length) {
      g.unlock('blog_all_articles');
    }

    // ── Completion milestones ──
    if (articlesCompleted >= 1) g.unlock('blog_complete_1');
    if (articlesCompleted >= 3) g.unlock('blog_complete_3');

    // Check if all articles completed
    if (B._allFeedArticles && B._allFeedArticles.length > 0 && articlesCompleted >= B._allFeedArticles.length) {
      g.unlock('blog_complete_all');
    }

    // ── Engagement ──
    if (reactionTypes.length >= 1) g.unlock('blog_react_first');
    if (reactionTypes.length >= 5) g.unlock('blog_react_all5');
    if (totalHighlights >= 1) g.unlock('blog_highlight');
    if (totalHighlights >= 10) g.unlock('blog_highlight_10');
    if (bookmarked >= 5) g.unlock('blog_bookmark_5');

    // ── Streaks ──
    if (streak >= 3) g.unlock('blog_streak_3');
    if (streak >= 7) g.unlock('blog_streak_7');

    // ── Tiered chain: Scholar II (5 articles read + 3 reactions) ──
    var totalReactions = 0;
    var rx = getReactions();
    Object.keys(rx).forEach(function(aid) {
      Object.keys(rx[aid] || {}).forEach(function(rk) { if (rx[aid][rk]) totalReactions++; });
    });
    if (articlesRead >= 5 && totalReactions >= 3) g.unlock('scholar_ii');

    // ── Tiered chain: Scholar III (5 completed + commented) ──
    if (articlesCompleted >= 5 && p.unlocked && p.unlocked.blog_comment) g.unlock('scholar_iii');

    // ── Night reader ──
    var hour = new Date().getHours();
    if (hour >= 0 && hour < 5 && _currentSlug) g.unlock('blog_night_reader');
  }

  // ════════════════════════════════════════════════════════
  // EVENT HOOKS — wired into blog lifecycle
  // ════════════════════════════════════════════════════════

  function onArticleOpened(slug) {
    _currentSlug = slug;
    _articleOpenedAt = Date.now();
    recordReadingDay();

    // Defer check to let reading history initialize
    setTimeout(checkBlogAchievements, 2000);
  }

  function onArticleScrollProgress(progress) {
    if (!_currentSlug || !window._game) return;

    // Deep read: 5+ minutes on article
    if (_articleOpenedAt && (Date.now() - _articleOpenedAt) >= 300000) {
      window._game.unlock('blog_deep_read');
    }

    // Speed read: finished (95%+) in under 2 minutes
    if (progress >= 95 && _articleOpenedAt && (Date.now() - _articleOpenedAt) < 120000) {
      window._game.unlock('blog_speed_read');
    }

    // Periodic re-check on significant progress
    if (progress >= 50 || progress >= 95) {
      checkBlogAchievements();
    }
  }

  function onReaction() {
    setTimeout(checkBlogAchievements, 500);
  }

  function onComment() {
    if (window._game) window._game.unlock('blog_comment');
    setTimeout(checkBlogAchievements, 500);
  }

  function onHighlight() {
    setTimeout(checkBlogAchievements, 500);
  }

  function onShare() {
    if (window._game) window._game.unlock('blog_share');
  }

  function onTTS() {
    if (window._game) window._game.unlock('blog_tts');
  }

  function onBookmark() {
    setTimeout(checkBlogAchievements, 500);
  }

  function onSeriesComplete() {
    if (window._game) window._game.unlock('blog_series_complete');
  }

  function onArticleClosed() {
    // Final deep-read check
    if (_articleOpenedAt && (Date.now() - _articleOpenedAt) >= 300000) {
      if (window._game) window._game.unlock('blog_deep_read');
    }
    _currentSlug = null;
    _articleOpenedAt = 0;
  }

  // ════════════════════════════════════════════════════════
  // INTEGRATION WIRING
  // ════════════════════════════════════════════════════════

  // Named handler for popstate (so it can be referenced and not duplicated)
  function _onPopstateSeriesCheck() {
    setTimeout(function() {
      if (!B._allFeedArticles || !_currentSlug) return;
      var h = getReadingHistory();
      var current = B._allFeedArticles.find(function(a) { return a.slug === _currentSlug; });
      if (!current || !current.series_name) return;
      var seriesArticles = B._allFeedArticles.filter(function(a) { return a.series_name === current.series_name; });
      var allDone = seriesArticles.every(function(a) {
        var entry = h[a.id] || h[a.slug];
        return entry && entry.completed;
      });
      if (allDone && seriesArticles.length >= 2) onSeriesComplete();
    }, 3000);
  }

  function wireEvents() {
    if (_initialized) return;
    _initialized = true;

    // Hook into blog telemetry track() to intercept events
    var origTrack = B._telemetry && B._telemetry.track;
    if (origTrack) {
      B._telemetry.track = function(eventType, eventData) {
        origTrack.call(B._telemetry, eventType, eventData);
        switch (eventType) {
          case 'reaction':       onReaction(); break;
          case 'comment_submit': onComment(); break;
          case 'comment_reply':  onComment(); break;
          case 'tts_start':      onTTS(); break;
          case 'bookmark':       onBookmark(); break;
          case 'share_x':
          case 'share_linkedin':
          case 'share_whatsapp':
          case 'share_telegram':
          case 'share_email':
          case 'copy_link':      onShare(); break;
        }
      };
    }

    // Hook into article render lifecycle
    var origRenderArticle = B.renderArticle;
    if (origRenderArticle) {
      B.renderArticle = function(slug) {
        var result = origRenderArticle.call(B, slug);
        onArticleOpened(slug);
        return result;
      };
    }

    // Hook into highlight creation
    var origCreateHighlight = B.createHighlight;
    if (origCreateHighlight) {
      B.createHighlight = function() {
        var result = origCreateHighlight.apply(B, arguments);
        onHighlight();
        return result;
      };
    }

    // Hook into feed render (article close signal)
    var origRenderFeed = B.renderFeed;
    if (origRenderFeed) {
      B.renderFeed = function() {
        onArticleClosed();
        return origRenderFeed.apply(B, arguments);
      };
    }

    // Periodic deep-read check while reading (store ID for cleanup)
    if (_deepReadIv) clearInterval(_deepReadIv);
    _deepReadIv = setInterval(function() {
      if (!_currentSlug || !_articleOpenedAt) return;
      var elapsed = Date.now() - _articleOpenedAt;
      if (elapsed >= 300000 && window._game) {
        window._game.unlock('blog_deep_read');
      }
    }, 30000);

    // Listen for scroll progress updates from blog-reader-data (store ID for cleanup)
    var _lastReportedProgress = 0;
    if (_scrollWatchIv) clearInterval(_scrollWatchIv);
    _scrollWatchIv = setInterval(function() {
      if (!_currentSlug) return;
      var h = getReadingHistory();
      var entry = null;
      Object.keys(h).forEach(function(k) {
        if (h[k].slug === _currentSlug || k === _currentSlug) entry = h[k];
      });
      if (entry && entry.progress > _lastReportedProgress) {
        _lastReportedProgress = entry.progress;
        onArticleScrollProgress(entry.progress);
      }
    }, 5000);

    // Series completion detection (guard against duplicate registration)
    if (!_popstateWired) {
      _popstateWired = true;
      window.addEventListener('popstate', _onPopstateSeriesCheck);
    }
  }

  // ════════════════════════════════════════════════════════
  // BOOT
  // ════════════════════════════════════════════════════════

  function boot() {
    if (window._game && B.blogView) wireEvents();
    else {
      // Wait for both gamification and blog to be ready
      var attempts = 0;
      var iv = setInterval(function() {
        attempts++;
        if (window._game && B.blogView) { clearInterval(iv); wireEvents(); }
        if (attempts > 60) clearInterval(iv);
      }, 500);
    }
  }

  // Expose for external use
  B._gamification = {
    check: checkBlogAchievements,
    onArticleOpened: onArticleOpened,
    onArticleClosed: onArticleClosed,
    getReadingStreak: getReadingStreak
  };

  boot();
  console.log('%c📖 Blog Gamification%c Scholar branch active','background:#8b5cf6;color:#fff;padding:2px 6px;border-radius:3px;font-weight:bold;','color:#8a95a8;padding-left:6px;');

})();
