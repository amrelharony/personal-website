-- ═══════════════════════════════════════════════════════════════
-- COMPLETE DATABASE SCHEMA — Safe / Idempotent
-- Creates tables, functions, triggers, indexes, RLS policies,
-- and chat system WITHOUT dropping existing data.
-- Uses CREATE ... IF NOT EXISTS and CREATE OR REPLACE throughout.
--
-- Run this in: Supabase Dashboard → SQL Editor
-- Prerequisites: Enable Anonymous Sign-in in Auth → Providers
-- ═══════════════════════════════════════════════════════════════

-- ⚠️  REPLACE every 'YOUR_ADMIN_UUID' with your actual Supabase Auth user UUID
--     Find it in: Dashboard → Authentication → Users → click your user → copy UUID


-- ═══════════════════════════════════════════════════════════════
-- 0. (No destructive drops — existing data is preserved)
-- ═══════════════════════════════════════════════════════════════


-- ═══════════════════════════════════════════════════════════════
-- 1. FUNCTIONS
-- ═══════════════════════════════════════════════════════════════

-- Rate-limit table (internal, no public access)
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key TEXT NOT NULL PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  count INTEGER NOT NULL DEFAULT 1
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Extract caller IP from PostgREST request headers.
-- Prefer cf-connecting-ip (Cloudflare overwrites this on every request — not client-spoofable)
-- and fall back to the LAST entry of x-forwarded-for (the proxy-appended real IP), never the first
-- (which a malicious client can set freely).
CREATE OR REPLACE FUNCTION _client_ip()
RETURNS TEXT AS $$
DECLARE
  v_headers JSON;
  v_cf TEXT;
  v_xff TEXT;
  v_parts TEXT[];
BEGIN
  v_headers := current_setting('request.headers', true)::json;
  v_cf := v_headers->>'cf-connecting-ip';
  IF v_cf IS NOT NULL AND v_cf <> '' THEN
    RETURN v_cf;
  END IF;
  v_xff := v_headers->>'x-forwarded-for';
  IF v_xff IS NOT NULL AND v_xff <> '' THEN
    v_parts := string_to_array(v_xff, ',');
    RETURN trim(v_parts[array_length(v_parts, 1)]);
  END IF;
  RETURN 'unknown';
END;
$$ LANGUAGE plpgsql STABLE;

-- Sliding-window rate limiter (called from SECURITY DEFINER RPCs)
CREATE OR REPLACE FUNCTION check_rate_limit(p_key TEXT, p_max INTEGER, p_window_seconds INTEGER)
RETURNS VOID AS $$
DECLARE
  v_count INTEGER;
BEGIN
  INSERT INTO public.rate_limits (key, window_start, count)
  VALUES (p_key, now(), 1)
  ON CONFLICT (key) DO UPDATE SET
    count = CASE
      WHEN rate_limits.window_start + (p_window_seconds || ' seconds')::interval < now()
      THEN 1
      ELSE rate_limits.count + 1
    END,
    window_start = CASE
      WHEN rate_limits.window_start + (p_window_seconds || ' seconds')::interval < now()
      THEN now()
      ELSE rate_limits.window_start
    END
  RETURNING count INTO v_count;

  IF v_count > p_max THEN
    RAISE EXCEPTION 'Rate limit exceeded' USING ERRCODE = 'P0001';
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Auto-update updated_at column on any UPDATE
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Longform article view counter (bypasses RLS)
CREATE OR REPLACE FUNCTION increment_article_views(article_slug TEXT)
RETURNS VOID AS $$
BEGIN
  PERFORM check_rate_limit('inc_art_views:' || _client_ip(), 10, 60);
  UPDATE public.longform_articles
  SET views = views + 1
  WHERE slug = article_slug AND published = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Microblog view counter (bypasses RLS)
CREATE OR REPLACE FUNCTION increment_views(post_id UUID)
RETURNS VOID AS $$
BEGIN
  PERFORM check_rate_limit('inc_views:' || _client_ip(), 20, 60);
  UPDATE public.microblog
  SET views = views + 1
  WHERE id = post_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Microblog like counter (bypasses RLS)
CREATE OR REPLACE FUNCTION increment_likes(post_id UUID)
RETURNS VOID AS $$
BEGIN
  PERFORM check_rate_limit('inc_likes:' || _client_ip(), 10, 60);
  UPDATE public.microblog
  SET likes = likes + 1
  WHERE id = post_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION decrement_likes(post_id UUID)
RETURNS VOID AS $$
BEGIN
  PERFORM check_rate_limit('dec_likes:' || _client_ip(), 10, 60);
  UPDATE public.microblog
  SET likes = GREATEST(0, likes - 1)
  WHERE id = post_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Atomic article reaction toggle (bypasses RLS, only touches reactions column)
CREATE OR REPLACE FUNCTION update_article_reactions(p_article_id UUID, p_reaction_key TEXT, p_delta INTEGER)
RETURNS JSONB AS $$
DECLARE
  result JSONB;
BEGIN
  PERFORM check_rate_limit('art_react:' || _client_ip(), 10, 60);
  UPDATE public.longform_articles
  SET reactions = jsonb_set(
    COALESCE(reactions, '{}'),
    ARRAY[p_reaction_key],
    to_jsonb(GREATEST(0, COALESCE((reactions->>p_reaction_key)::int, 0) + p_delta))
  )
  WHERE id = p_article_id
  RETURNING reactions INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Atomic article comment like (bypasses RLS)
CREATE OR REPLACE FUNCTION like_article_comment(p_comment_id UUID, p_delta INTEGER)
RETURNS INTEGER AS $$
DECLARE
  result INTEGER;
BEGIN
  PERFORM check_rate_limit('like_comment:' || _client_ip(), 10, 60);
  UPDATE public.article_comments
  SET likes = GREATEST(0, likes + p_delta)
  WHERE id = p_comment_id
  RETURNING likes INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Delete article comment (admin-only, SECURITY DEFINER)
CREATE OR REPLACE FUNCTION delete_article_comment(p_comment_id UUID)
RETURNS VOID AS $$
BEGIN
  DELETE FROM public.article_comments WHERE id = p_comment_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Atomic microblog reaction toggle (bypasses RLS, only touches reactions column)
CREATE OR REPLACE FUNCTION update_microblog_reactions(p_post_id UUID, p_reaction_key TEXT, p_delta INTEGER)
RETURNS JSONB AS $$
DECLARE
  result JSONB;
BEGIN
  PERFORM check_rate_limit('mb_react:' || _client_ip(), 10, 60);
  UPDATE public.microblog
  SET reactions = jsonb_set(
    COALESCE(reactions, '{}'),
    ARRAY[p_reaction_key],
    to_jsonb(GREATEST(0, COALESCE((reactions->>p_reaction_key)::int, 0) + p_delta))
  )
  WHERE id = p_post_id
  RETURNING reactions INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Atomic poll vote (bypasses RLS, only increments one option's vote count)
CREATE OR REPLACE FUNCTION vote_microblog_poll(p_post_id UUID, p_option_idx INTEGER)
RETURNS JSONB AS $$
DECLARE
  result JSONB;
BEGIN
  PERFORM check_rate_limit('poll_vote:' || _client_ip(), 5, 60);
  UPDATE public.microblog
  SET poll = jsonb_set(
    poll,
    ARRAY['options', p_option_idx::text, 'votes'],
    to_jsonb(COALESCE((poll->'options'->p_option_idx->>'votes')::int, 0) + 1)
  )
  WHERE id = p_post_id AND poll IS NOT NULL
  RETURNING poll INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Publish scheduled posts (called by pg_cron every minute)
CREATE OR REPLACE FUNCTION publish_scheduled_posts()
RETURNS VOID AS $$
BEGIN
  UPDATE public.longform_articles
  SET published = true
  WHERE published = false
    AND scheduled_at IS NOT NULL
    AND scheduled_at <= now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Search vector trigger function (must exist before trigger in section 3)
CREATE OR REPLACE FUNCTION update_article_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(NEW.excerpt, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(NEW.content, '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Globe analytics RPCs (bypass RLS)
CREATE OR REPLACE FUNCTION count_distinct_countries()
RETURNS INTEGER AS $$
BEGIN
  RETURN (SELECT COUNT(DISTINCT country) FROM public.site_visits WHERE country IS NOT NULL);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION count_unique_visitors()
RETURNS INTEGER AS $$
BEGIN
  RETURN (SELECT COUNT(DISTINCT session_id) FROM public.site_visits);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ═══════════════════════════════════════════════════════════════
-- 2. TABLES
-- ═══════════════════════════════════════════════════════════════

-- 2a. Site visits (analytics)
CREATE TABLE IF NOT EXISTS public.site_visits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now(),
  session_id TEXT NOT NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  city TEXT,
  country TEXT,
  continent TEXT,
  device TEXT,
  browser TEXT,
  os TEXT,
  screen_w INTEGER,
  screen_h INTEGER,
  referrer TEXT,
  page_url TEXT,
  is_mobile BOOLEAN DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_site_visits_created ON public.site_visits (created_at);
CREATE INDEX IF NOT EXISTS idx_site_visits_country ON public.site_visits (country);
CREATE INDEX IF NOT EXISTS idx_site_visits_session ON public.site_visits (session_id);

-- 2b. Guestbook
CREATE TABLE IF NOT EXISTS public.guestbook_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  emoji TEXT NOT NULL,
  name TEXT NOT NULL,
  msg TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  user_id UUID REFERENCES auth.users(id)
);

-- 2c. Arcade scores
CREATE TABLE IF NOT EXISTS public.arcade_scores (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  player_name TEXT NOT NULL,
  game_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id)
);

-- 2d. Gamification leaderboard profiles
CREATE TABLE IF NOT EXISTS public.gamification_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  player_name TEXT NOT NULL UNIQUE,
  xp INTEGER DEFAULT 0,
  level INTEGER DEFAULT 1,
  prestige INTEGER DEFAULT 0,
  achievements_count INTEGER DEFAULT 0,
  total_arcade_score INTEGER DEFAULT 0,
  daily_streak INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS idx_gp_xp ON public.gamification_profiles (xp);

-- 2e. NFT lazy mints
CREATE TABLE IF NOT EXISTS public.nft_lazy_mints (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  achievement_id TEXT NOT NULL,
  rarity TEXT NOT NULL,
  earned_at BIGINT NOT NULL,
  minted_at BIGINT NOT NULL,
  materialized BOOLEAN DEFAULT false,
  tx_hash TEXT,
  chain TEXT,
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id)
);

-- 2f. Longform articles (blog CMS)
CREATE TABLE IF NOT EXISTS public.longform_articles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  excerpt TEXT DEFAULT '',
  content TEXT DEFAULT '',
  cover_image TEXT DEFAULT '',
  tags TEXT[] DEFAULT '{}',
  published BOOLEAN DEFAULT false,
  views INTEGER DEFAULT 0,
  reactions JSONB DEFAULT '{}',
  scheduled_at TIMESTAMPTZ,
  linkedin_posted BOOLEAN DEFAULT false,
  search_vector TSVECTOR,
  series_name TEXT DEFAULT NULL,
  series_order INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_articles_search_vector ON public.longform_articles USING GIN (search_vector);

-- 2f2. Newsletter subscribers
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  job_title TEXT DEFAULT NULL,
  phone TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  confirmed BOOLEAN DEFAULT false,
  confirmation_token UUID DEFAULT gen_random_uuid(),
  unsubscribe_token UUID DEFAULT gen_random_uuid(),
  unsubscribed_at TIMESTAMPTZ DEFAULT NULL
);

CREATE INDEX IF NOT EXISTS idx_newsletter_email ON public.newsletter_subscribers (email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_newsletter_confirm_token ON public.newsletter_subscribers (confirmation_token);
CREATE UNIQUE INDEX IF NOT EXISTS idx_newsletter_unsub_token ON public.newsletter_subscribers (unsubscribe_token);

-- 2f2b. Bulletin send log
CREATE TABLE IF NOT EXISTS public.bulletin_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sent_at TIMESTAMPTZ DEFAULT now(),
  article_count INTEGER DEFAULT 0,
  recipient_count INTEGER DEFAULT 0,
  batch_remaining INTEGER DEFAULT 0,
  articles_since TIMESTAMPTZ,
  status TEXT DEFAULT 'sent'
);

ALTER TABLE public.bulletin_log ENABLE ROW LEVEL SECURITY;

-- 2f2c. Blocked email domains (free/personal provider blocklist)
CREATE TABLE IF NOT EXISTS public.blocked_email_domains (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  domain TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.blocked_email_domains ENABLE ROW LEVEL SECURITY;

INSERT INTO public.blocked_email_domains (domain) VALUES
  ('gmail.com'),('yahoo.com'),('yahoo.co.uk'),('hotmail.com'),('outlook.com'),
  ('live.com'),('msn.com'),('aol.com'),('icloud.com'),('me.com'),('mac.com'),
  ('protonmail.com'),('proton.me'),('zoho.com'),('yandex.com'),('mail.com'),
  ('gmx.com'),('gmx.de'),('fastmail.com'),('tutanota.com'),('tuta.com'),
  ('hushmail.com'),('inbox.com'),('mailinator.com'),('guerrillamail.com'),
  ('tempmail.com'),('yopmail.com'),('qq.com'),('163.com'),('126.com')
ON CONFLICT (domain) DO NOTHING;

-- 2f3. Article versions (revision history)
CREATE TABLE IF NOT EXISTS public.article_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  article_id UUID NOT NULL REFERENCES public.longform_articles(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  title TEXT,
  content TEXT,
  excerpt TEXT,
  tags TEXT[],
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_article_versions_article ON public.article_versions (article_id, version_number);

-- 2f4. Article reviews (draft sharing)
CREATE TABLE IF NOT EXISTS public.article_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  article_id UUID NOT NULL REFERENCES public.longform_articles(id) ON DELETE CASCADE,
  review_token TEXT UNIQUE NOT NULL,
  reviewer_name TEXT,
  comments JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_article_reviews_token ON public.article_reviews (review_token);

-- 2f5. Article comments (threaded)
CREATE TABLE IF NOT EXISTS public.article_comments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  article_id UUID NOT NULL REFERENCES public.longform_articles(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.article_comments(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'Anonymous',
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  likes INTEGER DEFAULT 0,
  flagged BOOLEAN DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_article_comments_article ON public.article_comments (article_id);
CREATE INDEX IF NOT EXISTS idx_article_comments_parent ON public.article_comments (parent_id);

-- 2g. Microblog
CREATE TABLE IF NOT EXISTS public.microblog (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  content TEXT NOT NULL,
  likes INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  image_url TEXT,
  pinned BOOLEAN DEFAULT false,
  reactions JSONB DEFAULT '{}',
  views INTEGER DEFAULT 0,
  poll JSONB,
  published BOOLEAN DEFAULT true,
  scheduled_at TIMESTAMPTZ,
  linkedin_posted BOOLEAN DEFAULT false
);

-- 2h. Microblog comments
CREATE TABLE IF NOT EXISTS public.microblog_comments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id UUID REFERENCES public.microblog(id),
  author TEXT NOT NULL DEFAULT 'Visitor',
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2i. Visitor profiles (cloud-synced VDna)
CREATE TABLE IF NOT EXISTS public.visitor_profiles (
  id UUID NOT NULL DEFAULT auth.uid() PRIMARY KEY,
  xp INTEGER DEFAULT 0,
  level INTEGER DEFAULT 1,
  prestige INTEGER DEFAULT 0,
  unlocked JSONB DEFAULT '{}',
  trophies_count INTEGER DEFAULT 0,
  nft_vault JSONB DEFAULT '{}',
  daily_streak INTEGER DEFAULT 0,
  total_arcade_score INTEGER DEFAULT 0,
  player_name TEXT,
  device TEXT,
  visits INTEGER DEFAULT 0,
  is_anonymous BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 2j. Passkey profiles (WebAuthn credentials)
CREATE TABLE IF NOT EXISTS public.passkey_profiles (
  cred_id TEXT PRIMARY KEY,
  display_name TEXT,
  player_name TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  authenticator_type TEXT,
  algorithm TEXT
);


-- ═══════════════════════════════════════════════════════════════
-- 3. TRIGGERS
-- ═══════════════════════════════════════════════════════════════

DROP TRIGGER IF EXISTS set_updated_at ON public.longform_articles;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.longform_articles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS set_visitor_profiles_updated_at ON public.visitor_profiles;
CREATE TRIGGER set_visitor_profiles_updated_at
  BEFORE UPDATE ON public.visitor_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS articles_search_vector_update ON public.longform_articles;
CREATE TRIGGER articles_search_vector_update
  BEFORE INSERT OR UPDATE ON public.longform_articles
  FOR EACH ROW EXECUTE FUNCTION update_article_search_vector();


-- ═══════════════════════════════════════════════════════════════
-- 4. ROW LEVEL SECURITY — Enable on all tables
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE public.site_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guestbook_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arcade_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gamification_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nft_lazy_mints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.longform_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.microblog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.microblog_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passkey_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_reviews ENABLE ROW LEVEL SECURITY;


-- ═══════════════════════════════════════════════════════════════
-- 5. RLS POLICIES
-- ═══════════════════════════════════════════════════════════════

-- ── site_visits ──
DROP POLICY IF EXISTS "Anyone can insert site visits" ON public.site_visits;
CREATE POLICY "Anyone can insert site visits"
  ON public.site_visits FOR INSERT WITH CHECK (true);
-- Read access is admin-only (was: publicly readable). Public dashboards
-- consume aggregate RPCs (count_distinct_countries, count_unique_visitors,
-- get_admin_site_visits) so raw row access is no longer needed.
DROP POLICY IF EXISTS "Site visits are publicly readable" ON public.site_visits;
DROP POLICY IF EXISTS "Admin can read site visits" ON public.site_visits;
CREATE POLICY "Admin can read site visits"
  ON public.site_visits FOR SELECT
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');

-- ── guestbook_entries ──
DROP POLICY IF EXISTS "Guestbook entries are publicly readable" ON public.guestbook_entries;
CREATE POLICY "Guestbook entries are publicly readable"
  ON public.guestbook_entries FOR SELECT USING (true);
DROP POLICY IF EXISTS "Authenticated users can sign guestbook" ON public.guestbook_entries;
CREATE POLICY "Authenticated users can sign guestbook"
  ON public.guestbook_entries FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

-- ── arcade_scores ──
DROP POLICY IF EXISTS "Arcade scores are publicly readable" ON public.arcade_scores;
CREATE POLICY "Arcade scores are publicly readable"
  ON public.arcade_scores FOR SELECT USING (true);
DROP POLICY IF EXISTS "Authenticated users can insert own scores" ON public.arcade_scores;
CREATE POLICY "Authenticated users can insert own scores"
  ON public.arcade_scores FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

-- ── gamification_profiles ──
DROP POLICY IF EXISTS "Gamification profiles are publicly readable" ON public.gamification_profiles;
CREATE POLICY "Gamification profiles are publicly readable"
  ON public.gamification_profiles FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users can upsert own gamification profile" ON public.gamification_profiles;
CREATE POLICY "Users can upsert own gamification profile"
  ON public.gamification_profiles FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own gamification profile" ON public.gamification_profiles;
CREATE POLICY "Users can update own gamification profile"
  ON public.gamification_profiles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ── nft_lazy_mints ──
DROP POLICY IF EXISTS "NFT mints are publicly readable" ON public.nft_lazy_mints;
CREATE POLICY "NFT mints are publicly readable"
  ON public.nft_lazy_mints FOR SELECT USING (true);
DROP POLICY IF EXISTS "Authenticated users can insert own NFT mints" ON public.nft_lazy_mints;
CREATE POLICY "Authenticated users can insert own NFT mints"
  ON public.nft_lazy_mints FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own NFT mints" ON public.nft_lazy_mints;
CREATE POLICY "Users can update own NFT mints"
  ON public.nft_lazy_mints FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ── longform_articles ──
DROP POLICY IF EXISTS "Published articles are public" ON public.longform_articles;
CREATE POLICY "Published articles are public"
  ON public.longform_articles FOR SELECT USING (published = true);
DROP POLICY IF EXISTS "Admin full access" ON public.longform_articles;
CREATE POLICY "Admin full access"
  ON public.longform_articles FOR ALL
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05')
  WITH CHECK (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');
DROP POLICY IF EXISTS "Admin can read drafts" ON public.longform_articles;
CREATE POLICY "Admin can read drafts"
  ON public.longform_articles FOR SELECT
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');

-- ── article_comments ──
DROP POLICY IF EXISTS "Article comments are publicly readable" ON public.article_comments;
CREATE POLICY "Article comments are publicly readable"
  ON public.article_comments FOR SELECT USING (true);
DROP POLICY IF EXISTS "Authenticated users can post article comments" ON public.article_comments;
CREATE POLICY "Authenticated users can post article comments"
  ON public.article_comments FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- ── microblog ──
DROP POLICY IF EXISTS "Microblog posts are publicly readable" ON public.microblog;
CREATE POLICY "Microblog posts are publicly readable"
  ON public.microblog FOR SELECT
  USING (published = true AND (scheduled_at IS NULL OR scheduled_at <= now()));
DROP POLICY IF EXISTS "Admin can manage microblog" ON public.microblog;
CREATE POLICY "Admin can manage microblog"
  ON public.microblog FOR ALL
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05')
  WITH CHECK (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');
-- Reactions and polls are updated via SECURITY DEFINER RPCs
-- (update_microblog_reactions, vote_microblog_poll) so no
-- permissive UPDATE policy is needed for non-admin users.

-- ── microblog_comments ──
DROP POLICY IF EXISTS "Comments are publicly readable" ON public.microblog_comments;
CREATE POLICY "Comments are publicly readable"
  ON public.microblog_comments FOR SELECT USING (true);
-- Comment writes require an authenticated session (anonymous Supabase sign-in is fine).
-- This shifts spam control from "any HTTP caller" to "any session-bearing caller",
-- which combines with auth-rate-limits to throttle bots.
DROP POLICY IF EXISTS "Anyone can post comments" ON public.microblog_comments;
DROP POLICY IF EXISTS "Authenticated users can post comments" ON public.microblog_comments;
CREATE POLICY "Authenticated users can post comments"
  ON public.microblog_comments FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND length(content) BETWEEN 1 AND 2000);

-- ── visitor_profiles ──
DROP POLICY IF EXISTS "Users can read own profile" ON public.visitor_profiles;
CREATE POLICY "Users can read own profile"
  ON public.visitor_profiles FOR SELECT USING (auth.uid() = id);
DROP POLICY IF EXISTS "Users can insert own profile" ON public.visitor_profiles;
CREATE POLICY "Users can insert own profile"
  ON public.visitor_profiles FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Users can update own profile" ON public.visitor_profiles;
CREATE POLICY "Users can update own profile"
  ON public.visitor_profiles FOR UPDATE
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ── newsletter_subscribers ──
DROP POLICY IF EXISTS "Anyone can subscribe to newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Anyone can subscribe to newsletter"
  ON public.newsletter_subscribers FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Admin can read subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Admin can read subscribers"
  ON public.newsletter_subscribers FOR SELECT
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');
DROP POLICY IF EXISTS "Admin can update subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Admin can update subscribers"
  ON public.newsletter_subscribers FOR UPDATE
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05')
  WITH CHECK (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');
DROP POLICY IF EXISTS "Admin can delete subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Admin can delete subscribers"
  ON public.newsletter_subscribers FOR DELETE
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');

-- ── bulletin_log ──
DROP POLICY IF EXISTS "Admin can read bulletin log" ON public.bulletin_log;
CREATE POLICY "Admin can read bulletin log"
  ON public.bulletin_log FOR SELECT
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');
DROP POLICY IF EXISTS "Admin can insert bulletin log" ON public.bulletin_log;
CREATE POLICY "Admin can insert bulletin log"
  ON public.bulletin_log FOR INSERT
  WITH CHECK (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');

-- ── blocked_email_domains ──
DROP POLICY IF EXISTS "Admin can read blocked domains" ON public.blocked_email_domains;
CREATE POLICY "Admin can read blocked domains"
  ON public.blocked_email_domains FOR SELECT
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');
DROP POLICY IF EXISTS "Admin can insert blocked domains" ON public.blocked_email_domains;
CREATE POLICY "Admin can insert blocked domains"
  ON public.blocked_email_domains FOR INSERT
  WITH CHECK (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');
DROP POLICY IF EXISTS "Admin can delete blocked domains" ON public.blocked_email_domains;
CREATE POLICY "Admin can delete blocked domains"
  ON public.blocked_email_domains FOR DELETE
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');

-- ── article_versions ──
DROP POLICY IF EXISTS "Admin can manage article versions" ON public.article_versions;
CREATE POLICY "Admin can manage article versions"
  ON public.article_versions FOR ALL
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05')
  WITH CHECK (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');

-- ── article_reviews ──
-- All reviewer access is via SECURITY DEFINER RPCs that take a token parameter
-- (see get_review_by_token, add_review_comment). Direct table access is admin-only
-- to prevent token enumeration and tampering by anyone holding ANY active review token.
DROP POLICY IF EXISTS "Admin can create reviews" ON public.article_reviews;
CREATE POLICY "Admin can create reviews"
  ON public.article_reviews FOR INSERT
  WITH CHECK (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');
DROP POLICY IF EXISTS "Admin can read all reviews" ON public.article_reviews;
CREATE POLICY "Admin can read all reviews"
  ON public.article_reviews FOR SELECT
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');
DROP POLICY IF EXISTS "Public can read reviews by token" ON public.article_reviews;
DROP POLICY IF EXISTS "Anyone can add review comments" ON public.article_reviews;

-- ── passkey_profiles ──
DROP POLICY IF EXISTS "Passkey profiles are publicly readable" ON public.passkey_profiles;
CREATE POLICY "Passkey profiles are publicly readable"
  ON public.passkey_profiles FOR SELECT USING (true);
DROP POLICY IF EXISTS "Anyone can insert passkey profiles" ON public.passkey_profiles;
CREATE POLICY "Anyone can insert passkey profiles"
  ON public.passkey_profiles FOR INSERT WITH CHECK (true);
-- No UPDATE policy: passkey metadata is immutable after registration.
-- Re-registering the same credential ID will silently fail (acceptable).


-- ═══════════════════════════════════════════════════════════════
-- 5b. PHASE 3 — Search, Series, Newsletter, Versioning, Reviews
-- ═══════════════════════════════════════════════════════════════

-- ── Full-text search RPC ──
CREATE OR REPLACE FUNCTION search_articles(query TEXT)
RETURNS TABLE(id UUID, title TEXT, slug TEXT, excerpt TEXT, created_at TIMESTAMPTZ, tags TEXT[], views INTEGER, headline TEXT)
AS $$
DECLARE
  tsq TSQUERY;
BEGIN
  tsq := plainto_tsquery('english', query);
  RETURN QUERY
    SELECT a.id, a.title, a.slug, a.excerpt, a.created_at, a.tags, a.views,
           ts_headline('english', COALESCE(a.excerpt, '') || ' ' || COALESCE(a.content, ''), tsq,
                        'StartSel=<mark>, StopSel=</mark>, MaxWords=40, MinWords=20, MaxFragments=2') AS headline
    FROM public.longform_articles a
    WHERE a.published = true AND a.search_vector @@ tsq
    ORDER BY ts_rank(a.search_vector, tsq) DESC
    LIMIT 20;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Newsletter subscribe RPC (returns confirmation_token for double opt-in) ──
-- Corporate emails only. Returns UUID token for new/re-subscribing users, NULL if already confirmed.
CREATE OR REPLACE FUNCTION subscribe_newsletter(p_email TEXT, p_job_title TEXT DEFAULT NULL, p_phone TEXT DEFAULT NULL)
RETURNS UUID AS $$
DECLARE
  v_token UUID;
  v_row RECORD;
  v_email TEXT;
  v_domain TEXT;
  v_blocked BOOLEAN;
BEGIN
  PERFORM check_rate_limit('newsletter:' || _client_ip(), 3, 60);

  v_email := lower(trim(p_email));

  IF p_job_title IS NULL OR trim(p_job_title) = '' THEN
    RAISE EXCEPTION 'Job title is required';
  END IF;

  v_domain := split_part(v_email, '@', 2);
  SELECT EXISTS(SELECT 1 FROM public.blocked_email_domains WHERE domain = v_domain) INTO v_blocked;
  IF v_blocked THEN
    RAISE EXCEPTION 'Please use a corporate email address';
  END IF;

  SELECT confirmed, unsubscribed_at, confirmation_token
  INTO v_row
  FROM public.newsletter_subscribers
  WHERE email = v_email;

  IF v_row IS NOT NULL THEN
    IF v_row.confirmed AND v_row.unsubscribed_at IS NULL THEN
      RETURN NULL;
    END IF;
    UPDATE public.newsletter_subscribers
    SET confirmed = false,
        unsubscribed_at = NULL,
        confirmation_token = gen_random_uuid(),
        job_title = trim(p_job_title),
        phone = CASE WHEN p_phone IS NOT NULL AND trim(p_phone) <> '' THEN trim(p_phone) ELSE phone END
    WHERE email = v_email
    RETURNING confirmation_token INTO v_token;
    RETURN v_token;
  END IF;

  INSERT INTO public.newsletter_subscribers (email, job_title, phone)
  VALUES (v_email, trim(p_job_title), NULLIF(trim(COALESCE(p_phone, '')), ''))
  RETURNING confirmation_token INTO v_token;
  RETURN v_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Newsletter confirm subscription RPC ──
CREATE OR REPLACE FUNCTION confirm_newsletter(p_token UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.newsletter_subscribers
  SET confirmed = true
  WHERE confirmation_token = p_token AND confirmed = false AND unsubscribed_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Newsletter unsubscribe RPC ──
CREATE OR REPLACE FUNCTION unsubscribe_newsletter(p_token UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.newsletter_subscribers
  SET unsubscribed_at = now()
  WHERE unsubscribe_token = p_token AND unsubscribed_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Validate pending subscription (gate the confirmation-email send) ──
-- /api/newsletter-confirm POST calls this before triggering Resend so that
-- only real, pending (email, token) pairs result in an email being sent.
-- Closes the open-relay vector where any HTTP caller could ask the server
-- to email any address with any token.
CREATE OR REPLACE FUNCTION validate_pending_subscription(p_email TEXT, p_token UUID)
RETURNS BOOLEAN AS $$
BEGIN
  PERFORM check_rate_limit('validate_sub:' || _client_ip(), 5, 60);
  RETURN EXISTS (
    SELECT 1 FROM public.newsletter_subscribers
    WHERE lower(email) = lower(trim(p_email))
      AND confirmation_token = p_token
      AND confirmed = false
      AND unsubscribed_at IS NULL
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION validate_pending_subscription(TEXT, UUID) TO anon, authenticated;

-- ── Get confirmed subscriber count (public, for display) ──
CREATE OR REPLACE FUNCTION get_newsletter_count()
RETURNS INTEGER AS $$
BEGIN
  RETURN (SELECT COUNT(*)::INTEGER FROM public.newsletter_subscribers WHERE confirmed = true AND unsubscribed_at IS NULL);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Get blocked email domains (public, for frontend validation) ──
CREATE OR REPLACE FUNCTION get_blocked_domains()
RETURNS TEXT[] AS $$
BEGIN
  RETURN (SELECT COALESCE(array_agg(domain), '{}') FROM public.blocked_email_domains);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Bulletin: get confirmed subscribers (for server-side cron) ──
CREATE OR REPLACE FUNCTION get_bulletin_subscribers()
RETURNS TABLE(email TEXT, unsubscribe_token UUID, job_title TEXT) AS $$
BEGIN
  RETURN QUERY
    SELECT ns.email, ns.unsubscribe_token, ns.job_title
    FROM public.newsletter_subscribers ns
    WHERE ns.confirmed = true AND ns.unsubscribed_at IS NULL
    ORDER BY ns.created_at ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Bulletin: get articles published since a date ──
CREATE OR REPLACE FUNCTION get_bulletin_articles(p_since TIMESTAMPTZ)
RETURNS TABLE(title TEXT, slug TEXT, excerpt TEXT, cover_image TEXT, created_at TIMESTAMPTZ, tags TEXT[]) AS $$
BEGIN
  RETURN QUERY
    SELECT la.title, la.slug, la.excerpt, la.cover_image, la.created_at, la.tags
    FROM public.longform_articles la
    WHERE la.published = true AND la.created_at >= p_since
    ORDER BY la.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Bulletin: get last bulletin log entry ──
CREATE OR REPLACE FUNCTION get_last_bulletin(p_status TEXT DEFAULT NULL)
RETURNS TABLE(id UUID, sent_at TIMESTAMPTZ, article_count INTEGER, recipient_count INTEGER, batch_remaining INTEGER, articles_since TIMESTAMPTZ, status TEXT) AS $$
BEGIN
  RETURN QUERY
    SELECT bl.id, bl.sent_at, bl.article_count, bl.recipient_count, bl.batch_remaining, bl.articles_since, bl.status
    FROM public.bulletin_log bl
    WHERE (p_status IS NULL OR bl.status = p_status)
    ORDER BY bl.sent_at DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Bulletin send-coordination: atomic state-machine.
-- Concurrent cron retries / cron+admin overlaps must not both send the same batch.
-- Postgres advisory locks are unreliable under pgbouncer's transaction-pool mode,
-- so coordinate via row state instead: a unique partial index restricts the table
-- to at most one row in 'in_progress' status, and `claim_pending_bulletin` does
-- the pending→in_progress transition atomically with FOR UPDATE SKIP LOCKED.
DROP INDEX IF EXISTS public.idx_bulletin_in_progress;
CREATE UNIQUE INDEX IF NOT EXISTS idx_bulletin_in_progress
  ON public.bulletin_log ((status))
  WHERE status = 'in_progress';

CREATE OR REPLACE FUNCTION claim_pending_bulletin()
RETURNS TABLE(id UUID, sent_at TIMESTAMPTZ, article_count INTEGER, recipient_count INTEGER, batch_remaining INTEGER, articles_since TIMESTAMPTZ, status TEXT) AS $$
BEGIN
  RETURN QUERY
    UPDATE public.bulletin_log
       SET status = 'in_progress'
     WHERE bulletin_log.id = (
       SELECT bl.id FROM public.bulletin_log bl
        WHERE bl.status = 'pending'
        ORDER BY bl.sent_at DESC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
     )
    RETURNING bulletin_log.id, bulletin_log.sent_at, bulletin_log.article_count, bulletin_log.recipient_count, bulletin_log.batch_remaining, bulletin_log.articles_since, bulletin_log.status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Bulletin: create log entry ──
CREATE OR REPLACE FUNCTION create_bulletin_log(
  p_article_count INTEGER,
  p_recipient_count INTEGER,
  p_batch_remaining INTEGER,
  p_articles_since TIMESTAMPTZ,
  p_status TEXT
) RETURNS UUID AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO public.bulletin_log (article_count, recipient_count, batch_remaining, articles_since, status)
  VALUES (p_article_count, p_recipient_count, p_batch_remaining, p_articles_since, p_status)
  RETURNING bulletin_log.id INTO v_id;
  RETURN v_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Bulletin: update log entry ──
CREATE OR REPLACE FUNCTION update_bulletin_log(
  p_id UUID,
  p_batch_remaining INTEGER,
  p_status TEXT
) RETURNS VOID AS $$
BEGIN
  UPDATE public.bulletin_log
  SET batch_remaining = p_batch_remaining, status = p_status
  WHERE id = p_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Article version snapshot RPC ──
CREATE OR REPLACE FUNCTION save_article_version(p_article_id UUID)
RETURNS VOID AS $$
DECLARE
  next_version INTEGER;
BEGIN
  SELECT COALESCE(MAX(version_number), 0) + 1 INTO next_version
  FROM public.article_versions WHERE article_id = p_article_id;

  INSERT INTO public.article_versions (article_id, version_number, title, content, excerpt, tags)
  SELECT p_article_id, next_version, title, content, excerpt, tags
  FROM public.longform_articles WHERE id = p_article_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Review link RPC ──
CREATE OR REPLACE FUNCTION create_review_link(p_article_id UUID, p_token TEXT)
RETURNS VOID AS $$
BEGIN
  INSERT INTO public.article_reviews (article_id, review_token, expires_at)
  VALUES (p_article_id, p_token, now() + interval '7 days');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Add review comment RPC ──
CREATE OR REPLACE FUNCTION add_review_comment(p_token TEXT, p_reviewer TEXT, p_comment_text TEXT, p_paragraph_index INTEGER)
RETURNS VOID AS $$
BEGIN
  PERFORM check_rate_limit('review_comment:' || _client_ip(), 5, 60);
  UPDATE public.article_reviews
  SET comments = comments || jsonb_build_array(jsonb_build_object(
    'text', p_comment_text,
    'reviewer', p_reviewer,
    'paragraph_index', p_paragraph_index,
    'created_at', now()
  ))
  WHERE review_token = p_token AND expires_at > now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Get one review (with its joined draft article) by its token ──
-- Token-scoped read replacement for the dropped public RLS policy on article_reviews.
-- Returns ONLY the row matching p_token (other rows are not enumerable).
DROP FUNCTION IF EXISTS get_review_by_token(TEXT);
CREATE OR REPLACE FUNCTION get_review_by_token(p_token TEXT)
RETURNS TABLE(
  review_id UUID,
  expires_at TIMESTAMPTZ,
  comments JSONB,
  reviewer_name TEXT,
  article_id UUID,
  article_title TEXT,
  article_excerpt TEXT,
  article_content TEXT,
  article_cover_image TEXT,
  article_tags TEXT[],
  article_created_at TIMESTAMPTZ
) AS $$
BEGIN
  PERFORM check_rate_limit('review_read:' || _client_ip(), 30, 60);
  RETURN QUERY
    SELECT
      ar.id, ar.expires_at, ar.comments, ar.reviewer_name,
      la.id, la.title, la.excerpt, la.content, la.cover_image, la.tags, la.created_at
    FROM public.article_reviews ar
    JOIN public.longform_articles la ON la.id = ar.article_id
    WHERE ar.review_token = p_token AND ar.expires_at > now()
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION get_review_by_token(TEXT) TO anon, authenticated;


-- ═══════════════════════════════════════════════════════════════
-- 5c. READER ANNOTATIONS & READING HISTORY
-- ═══════════════════════════════════════════════════════════════

-- ── Tables ──

CREATE TABLE IF NOT EXISTS public.reader_annotations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  article_id UUID NOT NULL REFERENCES public.longform_articles(id) ON DELETE CASCADE,
  highlighted_text TEXT NOT NULL,
  note TEXT,
  color TEXT DEFAULT 'yellow',
  start_offset INTEGER NOT NULL,
  end_offset INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reader_annotations_user_article ON public.reader_annotations (user_id, article_id);

CREATE TABLE IF NOT EXISTS public.reading_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  article_id UUID NOT NULL REFERENCES public.longform_articles(id) ON DELETE CASCADE,
  last_read_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  progress REAL DEFAULT 0,
  time_spent INTEGER DEFAULT 0,
  completed BOOLEAN DEFAULT false,
  UNIQUE(user_id, article_id)
);

CREATE INDEX IF NOT EXISTS idx_reading_history_user ON public.reading_history (user_id, last_read_at DESC);

ALTER TABLE public.reader_annotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reading_history ENABLE ROW LEVEL SECURITY;

-- ── RLS Policies ──

DROP POLICY IF EXISTS "Users can read own annotations" ON public.reader_annotations;
CREATE POLICY "Users can read own annotations"
  ON public.reader_annotations FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own annotations" ON public.reader_annotations;
CREATE POLICY "Users can insert own annotations"
  ON public.reader_annotations FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own annotations" ON public.reader_annotations;
CREATE POLICY "Users can update own annotations"
  ON public.reader_annotations FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own annotations" ON public.reader_annotations;
CREATE POLICY "Users can delete own annotations"
  ON public.reader_annotations FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can read own reading history" ON public.reading_history;
CREATE POLICY "Users can read own reading history"
  ON public.reading_history FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own reading history" ON public.reading_history;
CREATE POLICY "Users can insert own reading history"
  ON public.reading_history FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own reading history" ON public.reading_history;
CREATE POLICY "Users can update own reading history"
  ON public.reading_history FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ── RPC Functions ──

CREATE OR REPLACE FUNCTION upsert_annotation(
  p_article_id UUID, p_text TEXT, p_note TEXT,
  p_color TEXT, p_start INTEGER, p_end INTEGER
)
RETURNS UUID AS $$
DECLARE
  result_id UUID;
BEGIN
  INSERT INTO public.reader_annotations (user_id, article_id, highlighted_text, note, color, start_offset, end_offset)
  VALUES (auth.uid(), p_article_id, p_text, p_note, p_color, p_start, p_end)
  RETURNING id INTO result_id;
  RETURN result_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION update_annotation_note(p_annotation_id UUID, p_note TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE public.reader_annotations
  SET note = p_note
  WHERE id = p_annotation_id AND user_id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION delete_annotation(p_annotation_id UUID)
RETURNS VOID AS $$
BEGIN
  DELETE FROM public.reader_annotations
  WHERE id = p_annotation_id AND user_id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION upsert_reading_progress(
  p_article_id UUID, p_progress REAL, p_time_spent INTEGER, p_completed BOOLEAN
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO public.reading_history (user_id, article_id, progress, time_spent, completed, last_read_at)
  VALUES (auth.uid(), p_article_id, p_progress, p_time_spent, p_completed, now())
  ON CONFLICT (user_id, article_id)
  DO UPDATE SET
    progress = GREATEST(reading_history.progress, EXCLUDED.progress),
    time_spent = GREATEST(reading_history.time_spent, EXCLUDED.time_spent),
    completed = reading_history.completed OR EXCLUDED.completed,
    last_read_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ═══════════════════════════════════════════════════════════════
-- 5b. READING LISTS / COLLECTIONS
-- ═══════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.reading_lists (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  emoji TEXT DEFAULT '📑',
  position INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reading_lists_user ON public.reading_lists (user_id, position);

CREATE TABLE IF NOT EXISTS public.reading_list_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  list_id UUID NOT NULL REFERENCES public.reading_lists(id) ON DELETE CASCADE,
  article_id UUID NOT NULL REFERENCES public.longform_articles(id) ON DELETE CASCADE,
  position INTEGER DEFAULT 0,
  added_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(list_id, article_id)
);

CREATE INDEX IF NOT EXISTS idx_reading_list_items_list ON public.reading_list_items (list_id, position);

ALTER TABLE public.reading_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reading_list_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own reading lists" ON public.reading_lists;
CREATE POLICY "Users can read own reading lists"
  ON public.reading_lists FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own reading lists" ON public.reading_lists;
CREATE POLICY "Users can insert own reading lists"
  ON public.reading_lists FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own reading lists" ON public.reading_lists;
CREATE POLICY "Users can update own reading lists"
  ON public.reading_lists FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own reading lists" ON public.reading_lists;
CREATE POLICY "Users can delete own reading lists"
  ON public.reading_lists FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can read own list items" ON public.reading_list_items;
CREATE POLICY "Users can read own list items"
  ON public.reading_list_items FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.reading_lists rl WHERE rl.id = list_id AND rl.user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can insert own list items" ON public.reading_list_items;
CREATE POLICY "Users can insert own list items"
  ON public.reading_list_items FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.reading_lists rl WHERE rl.id = list_id AND rl.user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can delete own list items" ON public.reading_list_items;
CREATE POLICY "Users can delete own list items"
  ON public.reading_list_items FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.reading_lists rl WHERE rl.id = list_id AND rl.user_id = auth.uid()));

CREATE OR REPLACE FUNCTION create_reading_list(p_name TEXT, p_emoji TEXT DEFAULT '📑')
RETURNS UUID AS $$
DECLARE
  result_id UUID;
  next_pos INTEGER;
BEGIN
  SELECT COALESCE(MAX(position), -1) + 1 INTO next_pos
  FROM public.reading_lists WHERE user_id = auth.uid();
  INSERT INTO public.reading_lists (user_id, name, emoji, position)
  VALUES (auth.uid(), p_name, p_emoji, next_pos)
  RETURNING id INTO result_id;
  RETURN result_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION rename_reading_list(p_list_id UUID, p_name TEXT, p_emoji TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE public.reading_lists
  SET name = p_name, emoji = p_emoji, updated_at = now()
  WHERE id = p_list_id AND user_id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION delete_reading_list(p_list_id UUID)
RETURNS VOID AS $$
BEGIN
  DELETE FROM public.reading_lists
  WHERE id = p_list_id AND user_id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION add_to_reading_list(p_list_id UUID, p_article_id UUID)
RETURNS VOID AS $$
DECLARE
  next_pos INTEGER;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.reading_lists WHERE id = p_list_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'List not found or not owned';
  END IF;
  SELECT COALESCE(MAX(position), -1) + 1 INTO next_pos
  FROM public.reading_list_items WHERE list_id = p_list_id;
  INSERT INTO public.reading_list_items (list_id, article_id, position)
  VALUES (p_list_id, p_article_id, next_pos)
  ON CONFLICT (list_id, article_id) DO NOTHING;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION remove_from_reading_list(p_list_id UUID, p_article_id UUID)
RETURNS VOID AS $$
BEGIN
  DELETE FROM public.reading_list_items
  WHERE list_id = p_list_id AND article_id = p_article_id
    AND EXISTS (SELECT 1 FROM public.reading_lists WHERE id = p_list_id AND user_id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ═══════════════════════════════════════════════════════════════
-- 5d. ADMIN ANALYTICS RPCs (SECURITY DEFINER, admin-only)
-- ═══════════════════════════════════════════════════════════════

-- Aggregate reading stats across ALL users (bypasses RLS).
-- Returns per-row data so the JS dashboard can group/filter freely.
CREATE OR REPLACE FUNCTION get_aggregate_reading_stats()
RETURNS TABLE(article_id UUID, progress REAL, time_spent INTEGER, completed BOOLEAN)
AS $$
BEGIN
  IF auth.uid()::text != '82dd079f-de7b-477b-84eb-6d34d9eded05' THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY
    SELECT rh.article_id, rh.progress, rh.time_spent, rh.completed
    FROM public.reading_history rh;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Aggregate site visits stats for a date range (admin-only convenience RPC).
-- Returns raw visit rows; the dashboard handles aggregation client-side.
CREATE OR REPLACE FUNCTION get_admin_site_visits(p_since TIMESTAMPTZ DEFAULT NULL)
RETURNS TABLE(
  created_at TIMESTAMPTZ, country TEXT, device TEXT,
  browser TEXT, is_mobile BOOLEAN, referrer TEXT,
  page_url TEXT, session_id TEXT
)
AS $$
BEGIN
  IF auth.uid()::text != '82dd079f-de7b-477b-84eb-6d34d9eded05' THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY
    SELECT sv.created_at, sv.country, sv.device,
           sv.browser, sv.is_mobile, sv.referrer,
           sv.page_url, sv.session_id
    FROM public.site_visits sv
    WHERE (p_since IS NULL OR sv.created_at >= p_since)
    ORDER BY sv.created_at ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ═══════════════════════════════════════════════════════════════
-- 5e. STORAGE BUCKET POLICIES (microblog-images)
-- ═══════════════════════════════════════════════════════════════
-- The bucket must exist first. Create it in Dashboard → Storage → New Bucket
-- named "microblog-images" with Public = ON.
--
-- Then run these policies on storage.objects:

INSERT INTO storage.buckets (id, name, public)
VALUES ('microblog-images', 'microblog-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Admin can upload images" ON storage.objects;
CREATE POLICY "Admin can upload images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'microblog-images'
    AND auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05'
  );

DROP POLICY IF EXISTS "Admin can update images" ON storage.objects;
CREATE POLICY "Admin can update images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'microblog-images'
    AND auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05'
  );

DROP POLICY IF EXISTS "Admin can delete images" ON storage.objects;
CREATE POLICY "Admin can delete images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'microblog-images'
    AND auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05'
  );

DROP POLICY IF EXISTS "Public can read images" ON storage.objects;
CREATE POLICY "Public can read images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'microblog-images');


-- ═══════════════════════════════════════════════════════════════
-- 5b. ARTICLE EVENTS (telemetry)
-- ═══════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.article_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id TEXT NOT NULL,
  article_id UUID REFERENCES public.longform_articles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  event_data JSONB DEFAULT '{}',
  mood TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_article_events_type ON public.article_events (event_type);
CREATE INDEX IF NOT EXISTS idx_article_events_article ON public.article_events (article_id);
CREATE INDEX IF NOT EXISTS idx_article_events_created ON public.article_events (created_at);
CREATE INDEX IF NOT EXISTS idx_article_events_session ON public.article_events (session_id);

ALTER TABLE public.article_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Events are publicly insertable" ON public.article_events;
CREATE POLICY "Events are publicly insertable"
  ON public.article_events FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin can read events" ON public.article_events;
CREATE POLICY "Admin can read events"
  ON public.article_events FOR SELECT
  USING (auth.uid()::text = '82dd079f-de7b-477b-84eb-6d34d9eded05');

-- Batch insert events (SECURITY DEFINER so anon can call it).
-- Caps array size and per-call rate to prevent storage-flooding via the public anon JWT.
CREATE OR REPLACE FUNCTION public.batch_insert_events(p_events JSONB)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM check_rate_limit('events:' || _client_ip(), 30, 60);
  IF jsonb_typeof(p_events) <> 'array' OR jsonb_array_length(p_events) > 50 THEN
    RAISE EXCEPTION 'p_events must be a JSON array with at most 50 entries';
  END IF;
  INSERT INTO public.article_events (session_id, article_id, event_type, event_data, mood, created_at)
  SELECT
    left(e->>'session_id', 128),
    CASE WHEN e->>'article_id' IS NOT NULL AND e->>'article_id' != '' THEN (e->>'article_id')::uuid ELSE NULL END,
    left(e->>'event_type', 64),
    COALESCE((e->'event_data')::jsonb, '{}'),
    left(e->>'mood', 32),
    COALESCE((e->>'created_at')::timestamptz, now())
  FROM jsonb_array_elements(p_events) AS e
  WHERE e->>'event_type' IS NOT NULL AND e->>'event_type' <> ''
    AND length(coalesce((e->'event_data')::text, '')) < 4096;
END;
$$;

-- Flag/unflag comment (admin only)
CREATE OR REPLACE FUNCTION public.flag_article_comment(p_comment_id UUID, p_flagged BOOLEAN)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF auth.uid()::text != '82dd079f-de7b-477b-84eb-6d34d9eded05' THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  UPDATE public.article_comments SET flagged = p_flagged WHERE id = p_comment_id;
END;
$$;

-- Enable Supabase Realtime on article_events (safe if already added)
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.article_events;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


-- ═══════════════════════════════════════════════════════════════
-- 6. SCHEDULED POSTING — pg_cron
-- ═══════════════════════════════════════════════════════════════
-- Enable the pg_cron extension (requires Supabase dashboard → Extensions):
--   CREATE EXTENSION IF NOT EXISTS pg_cron;
-- Then schedule the publish job (run once):
--   SELECT cron.schedule('publish-scheduled', '* * * * *', 'SELECT publish_scheduled_posts()');
--
-- Microblog scheduled posts are handled by the RLS policy (no cron needed).
-- Longform articles need the cron because they use a published boolean for drafts.

-- Clean up expired rate-limit entries every 5 minutes:
--   SELECT cron.schedule('cleanup-rate-limits', '*/5 * * * *',
--     $$DELETE FROM public.rate_limits WHERE window_start < now() - interval '5 minutes'$$);


-- ═══════════════════════════════════════════════════════════════
-- 7. CHAT SYSTEM — ElharonyClaw
-- ═══════════════════════════════════════════════════════════════


-- ── 7a. CHAT USAGE TABLE ──

CREATE TABLE IF NOT EXISTS public.chat_usage (
  id         UUID         DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID         NOT NULL,
  created_at TIMESTAMPTZ  DEFAULT now() NOT NULL,
  tokens_used INTEGER     DEFAULT 0,
  model      TEXT         DEFAULT 'glm-5.1'
);

-- Index for efficient rate limit queries
CREATE INDEX IF NOT EXISTS idx_chat_usage_user_date
  ON public.chat_usage (user_id, created_at DESC);

-- RLS: only service role can read/write (accessed via SECURITY DEFINER RPCs)
ALTER TABLE public.chat_usage ENABLE ROW LEVEL SECURITY;

-- No public access — all access goes through SECURITY DEFINER functions
-- (anon/authenticated roles cannot directly SELECT/INSERT)


-- ── 7b. RATE LIMIT CHECK + INCREMENT (atomic) ──
-- Returns current usage counts and whether the request is allowed.
-- Limits: 25/day, 100/week, 300/month

-- The previous (UUID-parameter) signatures let any anon caller flood
-- chat_usage rows for any victim's user_id, locking them out of chat.
-- Drop them and recreate without the parameter; identity comes from auth.uid().
DROP FUNCTION IF EXISTS check_chat_rate_limit(UUID);
DROP FUNCTION IF EXISTS record_chat_usage(UUID, INTEGER, TEXT);

CREATE OR REPLACE FUNCTION check_chat_rate_limit()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_daily   INTEGER;
  v_weekly  INTEGER;
  v_monthly INTEGER;
  v_daily_max   INTEGER := 25;
  v_weekly_max  INTEGER := 100;
  v_monthly_max INTEGER := 300;
  v_allowed BOOLEAN := true;
  v_now     TIMESTAMPTZ := now();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_user_id::text || '_chat_rate'));

  SELECT count(*) INTO v_daily
    FROM chat_usage
   WHERE user_id = v_user_id
     AND created_at > v_now - interval '24 hours';

  SELECT count(*) INTO v_weekly
    FROM chat_usage
   WHERE user_id = v_user_id
     AND created_at > v_now - interval '7 days';

  SELECT count(*) INTO v_monthly
    FROM chat_usage
   WHERE user_id = v_user_id
     AND created_at > v_now - interval '30 days';

  IF v_daily >= v_daily_max OR v_weekly >= v_weekly_max OR v_monthly >= v_monthly_max THEN
    v_allowed := false;
  END IF;

  IF v_allowed THEN
    INSERT INTO chat_usage (user_id, tokens_used, model)
    VALUES (v_user_id, 0, 'glm-5.1');
    v_daily := v_daily + 1;
    v_weekly := v_weekly + 1;
    v_monthly := v_monthly + 1;
  END IF;

  RETURN jsonb_build_object(
    'allowed',      v_allowed,
    'daily_used',   v_daily,
    'daily_max',    v_daily_max,
    'weekly_used',  v_weekly,
    'weekly_max',   v_weekly_max,
    'monthly_used', v_monthly,
    'monthly_max',  v_monthly_max
  );
END;
$$;


-- ── 7c. RECORD USAGE (update token count after streaming completes) ──

CREATE OR REPLACE FUNCTION record_chat_usage(
  p_tokens  INTEGER,
  p_model   TEXT DEFAULT 'glm-5.1'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;
  UPDATE chat_usage
     SET tokens_used = p_tokens,
         model = p_model
   WHERE id = (
     SELECT id FROM chat_usage
      WHERE user_id = v_user_id
      ORDER BY created_at DESC
      LIMIT 1
   );
END;
$$;


-- ── 7d. CLEANUP: auto-delete records older than 90 days ──
-- Call this periodically (e.g., via pg_cron or a scheduled Vercel function)

CREATE OR REPLACE FUNCTION cleanup_old_chat_usage()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  DELETE FROM chat_usage
   WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;


-- ── 7e. GRANT EXECUTE to anon + authenticated roles ──

GRANT EXECUTE ON FUNCTION check_chat_rate_limit() TO authenticated;
GRANT EXECUTE ON FUNCTION record_chat_usage(INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_old_chat_usage() TO authenticated;
