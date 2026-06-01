


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."_client_ip"() RETURNS "text"
    LANGUAGE "plpgsql" STABLE
    AS $$
BEGIN
  RETURN COALESCE(
    split_part(current_setting('request.headers', true)::json->>'x-forwarded-for', ',', 1),
    'unknown'
  );
END;
$$;


ALTER FUNCTION "public"."_client_ip"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."add_review_comment"("p_token" "text", "p_reviewer" "text", "p_comment_text" "text", "p_paragraph_index" integer) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."add_review_comment"("p_token" "text", "p_reviewer" "text", "p_comment_text" "text", "p_paragraph_index" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."add_to_reading_list"("p_list_id" "uuid", "p_article_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."add_to_reading_list"("p_list_id" "uuid", "p_article_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."batch_insert_events"("p_events" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  INSERT INTO public.article_events (session_id, article_id, event_type, event_data, mood, created_at)
  SELECT
    e->>'session_id',
    CASE WHEN e->>'article_id' IS NOT NULL AND e->>'article_id' != '' THEN (e->>'article_id')::uuid ELSE NULL END,
    e->>'event_type',
    COALESCE((e->'event_data')::jsonb, '{}'),
    e->>'mood',
    COALESCE((e->>'created_at')::timestamptz, now())
  FROM jsonb_array_elements(p_events) AS e;
END;
$$;


ALTER FUNCTION "public"."batch_insert_events"("p_events" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_chat_rate_limit"("p_user_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_daily   INTEGER;
  v_weekly  INTEGER;
  v_monthly INTEGER;
  v_daily_max   INTEGER := 25;
  v_weekly_max  INTEGER := 100;
  v_monthly_max INTEGER := 300;
  v_allowed BOOLEAN := true;
  v_now     TIMESTAMPTZ := now();
BEGIN
  -- Advisory lock per user to prevent race conditions
  PERFORM pg_advisory_xact_lock(hashtext(p_user_id::text || '_chat_rate'));

  -- Count messages in each window
  SELECT count(*) INTO v_daily
    FROM chat_usage
   WHERE user_id = p_user_id
     AND created_at > v_now - interval '24 hours';

  SELECT count(*) INTO v_weekly
    FROM chat_usage
   WHERE user_id = p_user_id
     AND created_at > v_now - interval '7 days';

  SELECT count(*) INTO v_monthly
    FROM chat_usage
   WHERE user_id = p_user_id
     AND created_at > v_now - interval '30 days';

  -- Check limits
  IF v_daily >= v_daily_max OR v_weekly >= v_weekly_max OR v_monthly >= v_monthly_max THEN
    v_allowed := false;
  END IF;

  -- If allowed, insert usage record (atomic check-and-insert)
  IF v_allowed THEN
    INSERT INTO chat_usage (user_id, tokens_used, model)
    VALUES (p_user_id, 0, 'glm-5.1');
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


ALTER FUNCTION "public"."check_chat_rate_limit"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_rate_limit"("p_key" "text", "p_max" integer, "p_window_seconds" integer) RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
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
$$;


ALTER FUNCTION "public"."check_rate_limit"("p_key" "text", "p_max" integer, "p_window_seconds" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."cleanup_old_chat_usage"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."cleanup_old_chat_usage"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."confirm_newsletter"("p_token" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.newsletter_subscribers
  SET confirmed = true
  WHERE confirmation_token = p_token AND confirmed = false AND unsubscribed_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$;


ALTER FUNCTION "public"."confirm_newsletter"("p_token" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."count_distinct_countries"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN (SELECT COUNT(DISTINCT country) FROM public.site_visits WHERE country IS NOT NULL);
END;
$$;


ALTER FUNCTION "public"."count_distinct_countries"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."count_unique_visitors"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN (SELECT COUNT(DISTINCT session_id) FROM public.site_visits);
END;
$$;


ALTER FUNCTION "public"."count_unique_visitors"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_bulletin_log"("p_article_count" integer, "p_recipient_count" integer, "p_batch_remaining" integer, "p_articles_since" timestamp with time zone, "p_status" "text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO public.bulletin_log (article_count, recipient_count, batch_remaining, articles_since, status)
  VALUES (p_article_count, p_recipient_count, p_batch_remaining, p_articles_since, p_status)
  RETURNING bulletin_log.id INTO v_id;
  RETURN v_id;
END;
$$;


ALTER FUNCTION "public"."create_bulletin_log"("p_article_count" integer, "p_recipient_count" integer, "p_batch_remaining" integer, "p_articles_since" timestamp with time zone, "p_status" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_reading_list"("p_name" "text", "p_emoji" "text" DEFAULT '📑'::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."create_reading_list"("p_name" "text", "p_emoji" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_review_link"("p_article_id" "uuid", "p_token" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  INSERT INTO public.article_reviews (article_id, review_token, expires_at)
  VALUES (p_article_id, p_token, now() + interval '7 days');
END;
$$;


ALTER FUNCTION "public"."create_review_link"("p_article_id" "uuid", "p_token" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."decrement_likes"("post_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  PERFORM check_rate_limit('dec_likes:' || _client_ip(), 10, 60);
  UPDATE public.microblog
  SET likes = GREATEST(0, likes - 1)
  WHERE id = post_id;
END;
$$;


ALTER FUNCTION "public"."decrement_likes"("post_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."delete_annotation"("p_annotation_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  DELETE FROM public.reader_annotations
  WHERE id = p_annotation_id AND user_id = auth.uid();
END;
$$;


ALTER FUNCTION "public"."delete_annotation"("p_annotation_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."delete_article_comment"("p_comment_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  DELETE FROM public.article_comments WHERE id = p_comment_id;
END;
$$;


ALTER FUNCTION "public"."delete_article_comment"("p_comment_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."delete_reading_list"("p_list_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  DELETE FROM public.reading_lists
  WHERE id = p_list_id AND user_id = auth.uid();
END;
$$;


ALTER FUNCTION "public"."delete_reading_list"("p_list_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."flag_article_comment"("p_comment_id" "uuid", "p_flagged" boolean) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  IF auth.uid()::text != '82dd079f-de7b-477b-84eb-6d34d9eded05' THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  UPDATE public.article_comments SET flagged = p_flagged WHERE id = p_comment_id;
END;
$$;


ALTER FUNCTION "public"."flag_article_comment"("p_comment_id" "uuid", "p_flagged" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_admin_site_visits"("p_since" timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS TABLE("created_at" timestamp with time zone, "country" "text", "device" "text", "browser" "text", "is_mobile" boolean, "referrer" "text", "page_url" "text", "session_id" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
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
$$;


ALTER FUNCTION "public"."get_admin_site_visits"("p_since" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_aggregate_reading_stats"() RETURNS TABLE("article_id" "uuid", "progress" real, "time_spent" integer, "completed" boolean)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  IF auth.uid()::text != '82dd079f-de7b-477b-84eb-6d34d9eded05' THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY
    SELECT rh.article_id, rh.progress, rh.time_spent, rh.completed
    FROM public.reading_history rh;
END;
$$;


ALTER FUNCTION "public"."get_aggregate_reading_stats"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_blocked_domains"() RETURNS "text"[]
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN (SELECT COALESCE(array_agg(domain), '{}') FROM public.blocked_email_domains);
END;
$$;


ALTER FUNCTION "public"."get_blocked_domains"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_bulletin_articles"("p_since" timestamp with time zone) RETURNS TABLE("title" "text", "slug" "text", "excerpt" "text", "cover_image" "text", "created_at" timestamp with time zone, "tags" "text"[])
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN QUERY
    SELECT la.title, la.slug, la.excerpt, la.cover_image, la.created_at, la.tags
    FROM public.longform_articles la
    WHERE la.published = true AND la.created_at >= p_since
    ORDER BY la.created_at DESC;
END;
$$;


ALTER FUNCTION "public"."get_bulletin_articles"("p_since" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_bulletin_subscribers"() RETURNS TABLE("email" "text", "unsubscribe_token" "uuid", "job_title" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN QUERY
    SELECT ns.email, ns.unsubscribe_token, ns.job_title
    FROM public.newsletter_subscribers ns
    WHERE ns.confirmed = true AND ns.unsubscribed_at IS NULL
    ORDER BY ns.created_at ASC;
END;
$$;


ALTER FUNCTION "public"."get_bulletin_subscribers"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_last_bulletin"("p_status" "text" DEFAULT NULL::"text") RETURNS TABLE("id" "uuid", "sent_at" timestamp with time zone, "article_count" integer, "recipient_count" integer, "batch_remaining" integer, "articles_since" timestamp with time zone, "status" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN QUERY
    SELECT bl.id, bl.sent_at, bl.article_count, bl.recipient_count, bl.batch_remaining, bl.articles_since, bl.status
    FROM public.bulletin_log bl
    WHERE (p_status IS NULL OR bl.status = p_status)
    ORDER BY bl.sent_at DESC
    LIMIT 1;
END;
$$;


ALTER FUNCTION "public"."get_last_bulletin"("p_status" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_newsletter_count"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN (SELECT COUNT(*)::INTEGER FROM public.newsletter_subscribers WHERE confirmed = true AND unsubscribed_at IS NULL);
END;
$$;


ALTER FUNCTION "public"."get_newsletter_count"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_article_views"("article_slug" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  PERFORM check_rate_limit('inc_art_views:' || _client_ip(), 10, 60);
  UPDATE public.longform_articles
  SET views = views + 1
  WHERE slug = article_slug AND published = true;
END;
$$;


ALTER FUNCTION "public"."increment_article_views"("article_slug" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_likes"("post_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  PERFORM check_rate_limit('inc_likes:' || _client_ip(), 10, 60);
  UPDATE public.microblog
  SET likes = likes + 1
  WHERE id = post_id;
END;
$$;


ALTER FUNCTION "public"."increment_likes"("post_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_views"("post_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  PERFORM check_rate_limit('inc_views:' || _client_ip(), 20, 60);
  UPDATE public.microblog
  SET views = views + 1
  WHERE id = post_id;
END;
$$;


ALTER FUNCTION "public"."increment_views"("post_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."like_article_comment"("p_comment_id" "uuid", "p_delta" integer) RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."like_article_comment"("p_comment_id" "uuid", "p_delta" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."publish_scheduled_posts"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  UPDATE public.longform_articles
  SET published = true
  WHERE published = false
    AND scheduled_at IS NOT NULL
    AND scheduled_at <= now();
END;
$$;


ALTER FUNCTION "public"."publish_scheduled_posts"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."record_chat_usage"("p_user_id" "uuid", "p_tokens" integer, "p_model" "text" DEFAULT 'glm-5.1'::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Update the most recent record for this user (the one created by check_chat_rate_limit)
  UPDATE chat_usage
     SET tokens_used = p_tokens,
         model = p_model
   WHERE id = (
     SELECT id FROM chat_usage
      WHERE user_id = p_user_id
      ORDER BY created_at DESC
      LIMIT 1
   );
END;
$$;


ALTER FUNCTION "public"."record_chat_usage"("p_user_id" "uuid", "p_tokens" integer, "p_model" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."remove_from_reading_list"("p_list_id" "uuid", "p_article_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  DELETE FROM public.reading_list_items
  WHERE list_id = p_list_id AND article_id = p_article_id
    AND EXISTS (SELECT 1 FROM public.reading_lists WHERE id = p_list_id AND user_id = auth.uid());
END;
$$;


ALTER FUNCTION "public"."remove_from_reading_list"("p_list_id" "uuid", "p_article_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rename_reading_list"("p_list_id" "uuid", "p_name" "text", "p_emoji" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  UPDATE public.reading_lists
  SET name = p_name, emoji = p_emoji, updated_at = now()
  WHERE id = p_list_id AND user_id = auth.uid();
END;
$$;


ALTER FUNCTION "public"."rename_reading_list"("p_list_id" "uuid", "p_name" "text", "p_emoji" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."save_article_version"("p_article_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  next_version INTEGER;
BEGIN
  SELECT COALESCE(MAX(version_number), 0) + 1 INTO next_version
  FROM public.article_versions WHERE article_id = p_article_id;

  INSERT INTO public.article_versions (article_id, version_number, title, content, excerpt, tags)
  SELECT p_article_id, next_version, title, content, excerpt, tags
  FROM public.longform_articles WHERE id = p_article_id;
END;
$$;


ALTER FUNCTION "public"."save_article_version"("p_article_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."search_articles"("query" "text") RETURNS TABLE("id" "uuid", "title" "text", "slug" "text", "excerpt" "text", "created_at" timestamp with time zone, "tags" "text"[], "views" integer, "headline" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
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
$$;


ALTER FUNCTION "public"."search_articles"("query" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."subscribe_newsletter"("p_email" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  PERFORM check_rate_limit('newsletter:' || _client_ip(), 3, 60);
  INSERT INTO public.newsletter_subscribers (email)
  VALUES (lower(trim(p_email)))
  ON CONFLICT (email) DO NOTHING;
END;
$$;


ALTER FUNCTION "public"."subscribe_newsletter"("p_email" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."subscribe_newsletter"("p_email" "text", "p_job_title" "text" DEFAULT NULL::"text", "p_phone" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."subscribe_newsletter"("p_email" "text", "p_job_title" "text", "p_phone" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."unsubscribe_newsletter"("p_token" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.newsletter_subscribers
  SET unsubscribed_at = now()
  WHERE unsubscribe_token = p_token AND unsubscribed_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$;


ALTER FUNCTION "public"."unsubscribe_newsletter"("p_token" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_annotation_note"("p_annotation_id" "uuid", "p_note" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  UPDATE public.reader_annotations
  SET note = p_note
  WHERE id = p_annotation_id AND user_id = auth.uid();
END;
$$;


ALTER FUNCTION "public"."update_annotation_note"("p_annotation_id" "uuid", "p_note" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_article_reactions"("p_article_id" "uuid", "p_reaction_key" "text", "p_delta" integer) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."update_article_reactions"("p_article_id" "uuid", "p_reaction_key" "text", "p_delta" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_article_search_vector"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(NEW.excerpt, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(NEW.content, '')), 'C');
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_article_search_vector"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_bulletin_log"("p_id" "uuid", "p_batch_remaining" integer, "p_status" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  UPDATE public.bulletin_log
  SET batch_remaining = p_batch_remaining, status = p_status
  WHERE id = p_id;
END;
$$;


ALTER FUNCTION "public"."update_bulletin_log"("p_id" "uuid", "p_batch_remaining" integer, "p_status" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_microblog_reactions"("p_post_id" "uuid", "p_reaction_key" "text", "p_delta" integer) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."update_microblog_reactions"("p_post_id" "uuid", "p_reaction_key" "text", "p_delta" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."upsert_annotation"("p_article_id" "uuid", "p_text" "text", "p_note" "text", "p_color" "text", "p_start" integer, "p_end" integer) RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  result_id UUID;
BEGIN
  INSERT INTO public.reader_annotations (user_id, article_id, highlighted_text, note, color, start_offset, end_offset)
  VALUES (auth.uid(), p_article_id, p_text, p_note, p_color, p_start, p_end)
  RETURNING id INTO result_id;
  RETURN result_id;
END;
$$;


ALTER FUNCTION "public"."upsert_annotation"("p_article_id" "uuid", "p_text" "text", "p_note" "text", "p_color" "text", "p_start" integer, "p_end" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."upsert_reading_progress"("p_article_id" "uuid", "p_progress" real, "p_time_spent" integer, "p_completed" boolean) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."upsert_reading_progress"("p_article_id" "uuid", "p_progress" real, "p_time_spent" integer, "p_completed" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."vote_microblog_poll"("p_post_id" "uuid", "p_option_idx" integer) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."vote_microblog_poll"("p_post_id" "uuid", "p_option_idx" integer) OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."arcade_scores" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "player_name" "text" NOT NULL,
    "game_id" "text" NOT NULL,
    "score" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid"
);


ALTER TABLE "public"."arcade_scores" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."article_comments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "article_id" "uuid" NOT NULL,
    "parent_id" "uuid",
    "author_name" "text" DEFAULT 'Anonymous'::"text" NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "likes" integer DEFAULT 0,
    "flagged" boolean DEFAULT false
);


ALTER TABLE "public"."article_comments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."article_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "session_id" "text" NOT NULL,
    "article_id" "uuid",
    "event_type" "text" NOT NULL,
    "event_data" "jsonb" DEFAULT '{}'::"jsonb",
    "mood" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."article_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."article_reviews" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "article_id" "uuid" NOT NULL,
    "review_token" "text" NOT NULL,
    "reviewer_name" "text",
    "comments" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "expires_at" timestamp with time zone
);


ALTER TABLE "public"."article_reviews" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."article_versions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "article_id" "uuid" NOT NULL,
    "version_number" integer NOT NULL,
    "title" "text",
    "content" "text",
    "excerpt" "text",
    "tags" "text"[],
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."article_versions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."blocked_email_domains" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "domain" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."blocked_email_domains" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."bulletin_log" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "sent_at" timestamp with time zone DEFAULT "now"(),
    "article_count" integer DEFAULT 0,
    "recipient_count" integer DEFAULT 0,
    "batch_remaining" integer DEFAULT 0,
    "articles_since" timestamp with time zone,
    "status" "text" DEFAULT 'sent'::"text"
);


ALTER TABLE "public"."bulletin_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."chat_usage" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "tokens_used" integer DEFAULT 0,
    "model" "text" DEFAULT 'glm-5.1'::"text"
);


ALTER TABLE "public"."chat_usage" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."gamification_profiles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "player_name" "text" NOT NULL,
    "xp" integer DEFAULT 0,
    "level" integer DEFAULT 1,
    "prestige" integer DEFAULT 0,
    "achievements_count" integer DEFAULT 0,
    "total_arcade_score" integer DEFAULT 0,
    "daily_streak" integer DEFAULT 0,
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid"
);


ALTER TABLE "public"."gamification_profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guestbook_entries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "emoji" "text" NOT NULL,
    "name" "text" NOT NULL,
    "msg" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "lat" double precision,
    "lng" double precision,
    "user_id" "uuid"
);


ALTER TABLE "public"."guestbook_entries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."longform_articles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "title" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "excerpt" "text" DEFAULT ''::"text",
    "content" "text" DEFAULT ''::"text",
    "cover_image" "text" DEFAULT ''::"text",
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "published" boolean DEFAULT false,
    "views" integer DEFAULT 0,
    "reactions" "jsonb" DEFAULT '{}'::"jsonb",
    "scheduled_at" timestamp with time zone,
    "linkedin_posted" boolean DEFAULT false,
    "search_vector" "tsvector",
    "series_name" "text",
    "series_order" integer DEFAULT 0
);


ALTER TABLE "public"."longform_articles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."microblog" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "content" "text" NOT NULL,
    "likes" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "image_url" "text",
    "pinned" boolean DEFAULT false,
    "reactions" "jsonb" DEFAULT '{}'::"jsonb",
    "views" integer DEFAULT 0,
    "poll" "jsonb",
    "published" boolean DEFAULT true,
    "scheduled_at" timestamp with time zone,
    "linkedin_posted" boolean DEFAULT false
);


ALTER TABLE "public"."microblog" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."microblog_comments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "post_id" "uuid",
    "author" "text" DEFAULT 'Visitor'::"text" NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL
);


ALTER TABLE "public"."microblog_comments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."newsletter_subscribers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "email" "text" NOT NULL,
    "job_title" "text",
    "phone" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "confirmed" boolean DEFAULT false,
    "confirmation_token" "uuid" DEFAULT "gen_random_uuid"(),
    "unsubscribe_token" "uuid" DEFAULT "gen_random_uuid"(),
    "unsubscribed_at" timestamp with time zone
);


ALTER TABLE "public"."newsletter_subscribers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."nft_lazy_mints" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "visitor_id" "text" NOT NULL,
    "token_hash" "text" NOT NULL,
    "achievement_id" "text" NOT NULL,
    "rarity" "text" NOT NULL,
    "earned_at" bigint NOT NULL,
    "minted_at" bigint NOT NULL,
    "materialized" boolean DEFAULT false,
    "tx_hash" "text",
    "chain" "text",
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid"
);


ALTER TABLE "public"."nft_lazy_mints" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."passkey_profiles" (
    "cred_id" "text" NOT NULL,
    "display_name" "text",
    "player_name" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "authenticator_type" "text",
    "algorithm" "text"
);


ALTER TABLE "public"."passkey_profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rate_limits" (
    "key" "text" NOT NULL,
    "window_start" timestamp with time zone DEFAULT "now"() NOT NULL,
    "count" integer DEFAULT 1 NOT NULL
);


ALTER TABLE "public"."rate_limits" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reader_annotations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "article_id" "uuid" NOT NULL,
    "highlighted_text" "text" NOT NULL,
    "note" "text",
    "color" "text" DEFAULT 'yellow'::"text",
    "start_offset" integer NOT NULL,
    "end_offset" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."reader_annotations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reading_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "article_id" "uuid" NOT NULL,
    "last_read_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "progress" real DEFAULT 0,
    "time_spent" integer DEFAULT 0,
    "completed" boolean DEFAULT false
);


ALTER TABLE "public"."reading_history" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reading_list_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "list_id" "uuid" NOT NULL,
    "article_id" "uuid" NOT NULL,
    "position" integer DEFAULT 0,
    "added_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."reading_list_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reading_lists" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "emoji" "text" DEFAULT '📑'::"text",
    "position" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."reading_lists" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."site_visits" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "session_id" "text" NOT NULL,
    "lat" double precision,
    "lng" double precision,
    "city" "text",
    "country" "text",
    "continent" "text",
    "device" "text",
    "browser" "text",
    "os" "text",
    "screen_w" integer,
    "screen_h" integer,
    "referrer" "text",
    "page_url" "text",
    "is_mobile" boolean DEFAULT false
);


ALTER TABLE "public"."site_visits" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."visitor_profiles" (
    "id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "xp" integer DEFAULT 0,
    "level" integer DEFAULT 1,
    "prestige" integer DEFAULT 0,
    "unlocked" "jsonb" DEFAULT '{}'::"jsonb",
    "trophies_count" integer DEFAULT 0,
    "nft_vault" "jsonb" DEFAULT '{}'::"jsonb",
    "daily_streak" integer DEFAULT 0,
    "total_arcade_score" integer DEFAULT 0,
    "player_name" "text",
    "device" "text",
    "visits" integer DEFAULT 0,
    "is_anonymous" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."visitor_profiles" OWNER TO "postgres";


ALTER TABLE ONLY "public"."arcade_scores"
    ADD CONSTRAINT "arcade_scores_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."article_comments"
    ADD CONSTRAINT "article_comments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."article_events"
    ADD CONSTRAINT "article_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."article_reviews"
    ADD CONSTRAINT "article_reviews_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."article_reviews"
    ADD CONSTRAINT "article_reviews_review_token_key" UNIQUE ("review_token");



ALTER TABLE ONLY "public"."article_versions"
    ADD CONSTRAINT "article_versions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."blocked_email_domains"
    ADD CONSTRAINT "blocked_email_domains_domain_key" UNIQUE ("domain");



ALTER TABLE ONLY "public"."blocked_email_domains"
    ADD CONSTRAINT "blocked_email_domains_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bulletin_log"
    ADD CONSTRAINT "bulletin_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."chat_usage"
    ADD CONSTRAINT "chat_usage_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."gamification_profiles"
    ADD CONSTRAINT "gamification_profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."gamification_profiles"
    ADD CONSTRAINT "gamification_profiles_player_name_key" UNIQUE ("player_name");



ALTER TABLE ONLY "public"."guestbook_entries"
    ADD CONSTRAINT "guestbook_entries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."longform_articles"
    ADD CONSTRAINT "longform_articles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."longform_articles"
    ADD CONSTRAINT "longform_articles_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."microblog_comments"
    ADD CONSTRAINT "microblog_comments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."microblog"
    ADD CONSTRAINT "microblog_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."newsletter_subscribers"
    ADD CONSTRAINT "newsletter_subscribers_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."newsletter_subscribers"
    ADD CONSTRAINT "newsletter_subscribers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nft_lazy_mints"
    ADD CONSTRAINT "nft_lazy_mints_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nft_lazy_mints"
    ADD CONSTRAINT "nft_lazy_mints_token_hash_key" UNIQUE ("token_hash");



ALTER TABLE ONLY "public"."passkey_profiles"
    ADD CONSTRAINT "passkey_profiles_pkey" PRIMARY KEY ("cred_id");



ALTER TABLE ONLY "public"."rate_limits"
    ADD CONSTRAINT "rate_limits_pkey" PRIMARY KEY ("key");



ALTER TABLE ONLY "public"."reader_annotations"
    ADD CONSTRAINT "reader_annotations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reading_history"
    ADD CONSTRAINT "reading_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reading_history"
    ADD CONSTRAINT "reading_history_user_id_article_id_key" UNIQUE ("user_id", "article_id");



ALTER TABLE ONLY "public"."reading_list_items"
    ADD CONSTRAINT "reading_list_items_list_id_article_id_key" UNIQUE ("list_id", "article_id");



ALTER TABLE ONLY "public"."reading_list_items"
    ADD CONSTRAINT "reading_list_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reading_lists"
    ADD CONSTRAINT "reading_lists_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."site_visits"
    ADD CONSTRAINT "site_visits_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."visitor_profiles"
    ADD CONSTRAINT "visitor_profiles_pkey" PRIMARY KEY ("id");



CREATE INDEX "idx_article_comments_article" ON "public"."article_comments" USING "btree" ("article_id");



CREATE INDEX "idx_article_comments_parent" ON "public"."article_comments" USING "btree" ("parent_id");



CREATE INDEX "idx_article_events_article" ON "public"."article_events" USING "btree" ("article_id");



CREATE INDEX "idx_article_events_created" ON "public"."article_events" USING "btree" ("created_at");



CREATE INDEX "idx_article_events_session" ON "public"."article_events" USING "btree" ("session_id");



CREATE INDEX "idx_article_events_type" ON "public"."article_events" USING "btree" ("event_type");



CREATE INDEX "idx_article_reviews_token" ON "public"."article_reviews" USING "btree" ("review_token");



CREATE INDEX "idx_article_versions_article" ON "public"."article_versions" USING "btree" ("article_id", "version_number");



CREATE INDEX "idx_articles_search_vector" ON "public"."longform_articles" USING "gin" ("search_vector");



CREATE INDEX "idx_chat_usage_user_date" ON "public"."chat_usage" USING "btree" ("user_id", "created_at" DESC);



CREATE INDEX "idx_gp_xp" ON "public"."gamification_profiles" USING "btree" ("xp");



CREATE UNIQUE INDEX "idx_newsletter_confirm_token" ON "public"."newsletter_subscribers" USING "btree" ("confirmation_token");



CREATE INDEX "idx_newsletter_email" ON "public"."newsletter_subscribers" USING "btree" ("email");



CREATE UNIQUE INDEX "idx_newsletter_unsub_token" ON "public"."newsletter_subscribers" USING "btree" ("unsubscribe_token");



CREATE INDEX "idx_reader_annotations_user_article" ON "public"."reader_annotations" USING "btree" ("user_id", "article_id");



CREATE INDEX "idx_reading_history_user" ON "public"."reading_history" USING "btree" ("user_id", "last_read_at" DESC);



CREATE INDEX "idx_reading_list_items_list" ON "public"."reading_list_items" USING "btree" ("list_id", "position");



CREATE INDEX "idx_reading_lists_user" ON "public"."reading_lists" USING "btree" ("user_id", "position");



CREATE INDEX "idx_site_visits_country" ON "public"."site_visits" USING "btree" ("country");



CREATE INDEX "idx_site_visits_created" ON "public"."site_visits" USING "btree" ("created_at");



CREATE INDEX "idx_site_visits_session" ON "public"."site_visits" USING "btree" ("session_id");



CREATE OR REPLACE TRIGGER "articles_search_vector_update" BEFORE INSERT OR UPDATE ON "public"."longform_articles" FOR EACH ROW EXECUTE FUNCTION "public"."update_article_search_vector"();



CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."longform_articles" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "set_visitor_profiles_updated_at" BEFORE UPDATE ON "public"."visitor_profiles" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



ALTER TABLE ONLY "public"."arcade_scores"
    ADD CONSTRAINT "arcade_scores_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."article_comments"
    ADD CONSTRAINT "article_comments_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "public"."longform_articles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."article_comments"
    ADD CONSTRAINT "article_comments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."article_comments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."article_events"
    ADD CONSTRAINT "article_events_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "public"."longform_articles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."article_reviews"
    ADD CONSTRAINT "article_reviews_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "public"."longform_articles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."article_versions"
    ADD CONSTRAINT "article_versions_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "public"."longform_articles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."gamification_profiles"
    ADD CONSTRAINT "gamification_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."guestbook_entries"
    ADD CONSTRAINT "guestbook_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."microblog_comments"
    ADD CONSTRAINT "microblog_comments_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "public"."microblog"("id");



ALTER TABLE ONLY "public"."nft_lazy_mints"
    ADD CONSTRAINT "nft_lazy_mints_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."reader_annotations"
    ADD CONSTRAINT "reader_annotations_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "public"."longform_articles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reader_annotations"
    ADD CONSTRAINT "reader_annotations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reading_history"
    ADD CONSTRAINT "reading_history_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "public"."longform_articles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reading_history"
    ADD CONSTRAINT "reading_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reading_list_items"
    ADD CONSTRAINT "reading_list_items_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "public"."longform_articles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reading_list_items"
    ADD CONSTRAINT "reading_list_items_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "public"."reading_lists"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reading_lists"
    ADD CONSTRAINT "reading_lists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Admin can create reviews" ON "public"."article_reviews" FOR INSERT WITH CHECK ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can delete blocked domains" ON "public"."blocked_email_domains" FOR DELETE USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can delete subscribers" ON "public"."newsletter_subscribers" FOR DELETE USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can insert blocked domains" ON "public"."blocked_email_domains" FOR INSERT WITH CHECK ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can insert bulletin log" ON "public"."bulletin_log" FOR INSERT WITH CHECK ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can manage article versions" ON "public"."article_versions" USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text")) WITH CHECK ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can manage microblog" ON "public"."microblog" USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text")) WITH CHECK ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can read all reviews" ON "public"."article_reviews" FOR SELECT USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can read blocked domains" ON "public"."blocked_email_domains" FOR SELECT USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can read bulletin log" ON "public"."bulletin_log" FOR SELECT USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can read drafts" ON "public"."longform_articles" FOR SELECT USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can read events" ON "public"."article_events" FOR SELECT USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can read subscribers" ON "public"."newsletter_subscribers" FOR SELECT USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin can update subscribers" ON "public"."newsletter_subscribers" FOR UPDATE USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text")) WITH CHECK ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Admin full access" ON "public"."longform_articles" USING ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text")) WITH CHECK ((("auth"."uid"())::"text" = '82dd079f-de7b-477b-84eb-6d34d9eded05'::"text"));



CREATE POLICY "Anyone can add review comments" ON "public"."article_reviews" FOR UPDATE USING (("expires_at" > "now"())) WITH CHECK (("expires_at" > "now"()));



CREATE POLICY "Anyone can insert passkey profiles" ON "public"."passkey_profiles" FOR INSERT WITH CHECK (true);



CREATE POLICY "Anyone can insert site visits" ON "public"."site_visits" FOR INSERT WITH CHECK (true);



CREATE POLICY "Anyone can post comments" ON "public"."microblog_comments" FOR INSERT WITH CHECK (true);



CREATE POLICY "Anyone can subscribe to newsletter" ON "public"."newsletter_subscribers" FOR INSERT WITH CHECK (true);



CREATE POLICY "Arcade scores are publicly readable" ON "public"."arcade_scores" FOR SELECT USING (true);



CREATE POLICY "Article comments are publicly readable" ON "public"."article_comments" FOR SELECT USING (true);



CREATE POLICY "Authenticated users can insert own NFT mints" ON "public"."nft_lazy_mints" FOR INSERT WITH CHECK ((("auth"."uid"() IS NOT NULL) AND ("auth"."uid"() = "user_id")));



CREATE POLICY "Authenticated users can insert own scores" ON "public"."arcade_scores" FOR INSERT WITH CHECK ((("auth"."uid"() IS NOT NULL) AND ("auth"."uid"() = "user_id")));



CREATE POLICY "Authenticated users can post article comments" ON "public"."article_comments" FOR INSERT WITH CHECK (("auth"."uid"() IS NOT NULL));



CREATE POLICY "Authenticated users can sign guestbook" ON "public"."guestbook_entries" FOR INSERT WITH CHECK ((("auth"."uid"() IS NOT NULL) AND ("auth"."uid"() = "user_id")));



CREATE POLICY "Comments are publicly readable" ON "public"."microblog_comments" FOR SELECT USING (true);



CREATE POLICY "Events are publicly insertable" ON "public"."article_events" FOR INSERT WITH CHECK (true);



CREATE POLICY "Gamification profiles are publicly readable" ON "public"."gamification_profiles" FOR SELECT USING (true);



CREATE POLICY "Guestbook entries are publicly readable" ON "public"."guestbook_entries" FOR SELECT USING (true);



CREATE POLICY "Microblog posts are publicly readable" ON "public"."microblog" FOR SELECT USING ((("published" = true) AND (("scheduled_at" IS NULL) OR ("scheduled_at" <= "now"()))));



CREATE POLICY "NFT mints are publicly readable" ON "public"."nft_lazy_mints" FOR SELECT USING (true);



CREATE POLICY "Passkey profiles are publicly readable" ON "public"."passkey_profiles" FOR SELECT USING (true);



CREATE POLICY "Public can read reviews by token" ON "public"."article_reviews" FOR SELECT USING (("expires_at" > "now"()));



CREATE POLICY "Published articles are public" ON "public"."longform_articles" FOR SELECT USING (("published" = true));



CREATE POLICY "Site visits are publicly readable" ON "public"."site_visits" FOR SELECT USING (true);



CREATE POLICY "Users can delete own annotations" ON "public"."reader_annotations" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete own list items" ON "public"."reading_list_items" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."reading_lists" "rl"
  WHERE (("rl"."id" = "reading_list_items"."list_id") AND ("rl"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can delete own reading lists" ON "public"."reading_lists" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert own annotations" ON "public"."reader_annotations" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert own list items" ON "public"."reading_list_items" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."reading_lists" "rl"
  WHERE (("rl"."id" = "reading_list_items"."list_id") AND ("rl"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can insert own profile" ON "public"."visitor_profiles" FOR INSERT WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "Users can insert own reading history" ON "public"."reading_history" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert own reading lists" ON "public"."reading_lists" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can read own annotations" ON "public"."reader_annotations" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can read own list items" ON "public"."reading_list_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."reading_lists" "rl"
  WHERE (("rl"."id" = "reading_list_items"."list_id") AND ("rl"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can read own profile" ON "public"."visitor_profiles" FOR SELECT USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can read own reading history" ON "public"."reading_history" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can read own reading lists" ON "public"."reading_lists" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own NFT mints" ON "public"."nft_lazy_mints" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own annotations" ON "public"."reader_annotations" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own gamification profile" ON "public"."gamification_profiles" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own profile" ON "public"."visitor_profiles" FOR UPDATE USING (("auth"."uid"() = "id")) WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "Users can update own reading history" ON "public"."reading_history" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own reading lists" ON "public"."reading_lists" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can upsert own gamification profile" ON "public"."gamification_profiles" FOR INSERT WITH CHECK ((("auth"."uid"() IS NOT NULL) AND ("auth"."uid"() = "user_id")));



ALTER TABLE "public"."arcade_scores" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."article_comments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."article_events" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."article_reviews" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."article_versions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."blocked_email_domains" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."bulletin_log" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."chat_usage" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."gamification_profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."guestbook_entries" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."longform_articles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."microblog" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."microblog_comments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."newsletter_subscribers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."nft_lazy_mints" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."passkey_profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."rate_limits" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."reader_annotations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."reading_history" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."reading_list_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."reading_lists" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."site_visits" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."visitor_profiles" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";






ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."article_events";



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";






















































































































































GRANT ALL ON FUNCTION "public"."_client_ip"() TO "anon";
GRANT ALL ON FUNCTION "public"."_client_ip"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."_client_ip"() TO "service_role";



GRANT ALL ON FUNCTION "public"."add_review_comment"("p_token" "text", "p_reviewer" "text", "p_comment_text" "text", "p_paragraph_index" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."add_review_comment"("p_token" "text", "p_reviewer" "text", "p_comment_text" "text", "p_paragraph_index" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_review_comment"("p_token" "text", "p_reviewer" "text", "p_comment_text" "text", "p_paragraph_index" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."add_to_reading_list"("p_list_id" "uuid", "p_article_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."add_to_reading_list"("p_list_id" "uuid", "p_article_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_to_reading_list"("p_list_id" "uuid", "p_article_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."batch_insert_events"("p_events" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."batch_insert_events"("p_events" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."batch_insert_events"("p_events" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."check_chat_rate_limit"("p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."check_chat_rate_limit"("p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_chat_rate_limit"("p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."check_rate_limit"("p_key" "text", "p_max" integer, "p_window_seconds" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."check_rate_limit"("p_key" "text", "p_max" integer, "p_window_seconds" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_rate_limit"("p_key" "text", "p_max" integer, "p_window_seconds" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."cleanup_old_chat_usage"() TO "anon";
GRANT ALL ON FUNCTION "public"."cleanup_old_chat_usage"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."cleanup_old_chat_usage"() TO "service_role";



GRANT ALL ON FUNCTION "public"."confirm_newsletter"("p_token" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."confirm_newsletter"("p_token" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."confirm_newsletter"("p_token" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."count_distinct_countries"() TO "anon";
GRANT ALL ON FUNCTION "public"."count_distinct_countries"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."count_distinct_countries"() TO "service_role";



GRANT ALL ON FUNCTION "public"."count_unique_visitors"() TO "anon";
GRANT ALL ON FUNCTION "public"."count_unique_visitors"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."count_unique_visitors"() TO "service_role";



GRANT ALL ON FUNCTION "public"."create_bulletin_log"("p_article_count" integer, "p_recipient_count" integer, "p_batch_remaining" integer, "p_articles_since" timestamp with time zone, "p_status" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."create_bulletin_log"("p_article_count" integer, "p_recipient_count" integer, "p_batch_remaining" integer, "p_articles_since" timestamp with time zone, "p_status" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_bulletin_log"("p_article_count" integer, "p_recipient_count" integer, "p_batch_remaining" integer, "p_articles_since" timestamp with time zone, "p_status" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_reading_list"("p_name" "text", "p_emoji" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."create_reading_list"("p_name" "text", "p_emoji" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_reading_list"("p_name" "text", "p_emoji" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_review_link"("p_article_id" "uuid", "p_token" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."create_review_link"("p_article_id" "uuid", "p_token" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_review_link"("p_article_id" "uuid", "p_token" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."decrement_likes"("post_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."decrement_likes"("post_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."decrement_likes"("post_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."delete_annotation"("p_annotation_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."delete_annotation"("p_annotation_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."delete_annotation"("p_annotation_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."delete_article_comment"("p_comment_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."delete_article_comment"("p_comment_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."delete_article_comment"("p_comment_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."delete_reading_list"("p_list_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."delete_reading_list"("p_list_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."delete_reading_list"("p_list_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."flag_article_comment"("p_comment_id" "uuid", "p_flagged" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."flag_article_comment"("p_comment_id" "uuid", "p_flagged" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."flag_article_comment"("p_comment_id" "uuid", "p_flagged" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_admin_site_visits"("p_since" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."get_admin_site_visits"("p_since" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_admin_site_visits"("p_since" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_aggregate_reading_stats"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_aggregate_reading_stats"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_aggregate_reading_stats"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_blocked_domains"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_blocked_domains"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_blocked_domains"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_bulletin_articles"("p_since" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."get_bulletin_articles"("p_since" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_bulletin_articles"("p_since" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_bulletin_subscribers"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_bulletin_subscribers"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_bulletin_subscribers"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_last_bulletin"("p_status" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_last_bulletin"("p_status" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_last_bulletin"("p_status" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_newsletter_count"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_newsletter_count"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_newsletter_count"() TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_article_views"("article_slug" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_article_views"("article_slug" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_article_views"("article_slug" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_likes"("post_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_likes"("post_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_likes"("post_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_views"("post_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_views"("post_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_views"("post_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."like_article_comment"("p_comment_id" "uuid", "p_delta" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."like_article_comment"("p_comment_id" "uuid", "p_delta" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."like_article_comment"("p_comment_id" "uuid", "p_delta" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."publish_scheduled_posts"() TO "anon";
GRANT ALL ON FUNCTION "public"."publish_scheduled_posts"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."publish_scheduled_posts"() TO "service_role";



GRANT ALL ON FUNCTION "public"."record_chat_usage"("p_user_id" "uuid", "p_tokens" integer, "p_model" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."record_chat_usage"("p_user_id" "uuid", "p_tokens" integer, "p_model" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."record_chat_usage"("p_user_id" "uuid", "p_tokens" integer, "p_model" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."remove_from_reading_list"("p_list_id" "uuid", "p_article_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."remove_from_reading_list"("p_list_id" "uuid", "p_article_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."remove_from_reading_list"("p_list_id" "uuid", "p_article_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."rename_reading_list"("p_list_id" "uuid", "p_name" "text", "p_emoji" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."rename_reading_list"("p_list_id" "uuid", "p_name" "text", "p_emoji" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."rename_reading_list"("p_list_id" "uuid", "p_name" "text", "p_emoji" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."save_article_version"("p_article_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."save_article_version"("p_article_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."save_article_version"("p_article_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."search_articles"("query" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."search_articles"("query" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."search_articles"("query" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."subscribe_newsletter"("p_email" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."subscribe_newsletter"("p_email" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."subscribe_newsletter"("p_email" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."subscribe_newsletter"("p_email" "text", "p_job_title" "text", "p_phone" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."subscribe_newsletter"("p_email" "text", "p_job_title" "text", "p_phone" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."subscribe_newsletter"("p_email" "text", "p_job_title" "text", "p_phone" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."unsubscribe_newsletter"("p_token" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."unsubscribe_newsletter"("p_token" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."unsubscribe_newsletter"("p_token" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_annotation_note"("p_annotation_id" "uuid", "p_note" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."update_annotation_note"("p_annotation_id" "uuid", "p_note" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_annotation_note"("p_annotation_id" "uuid", "p_note" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_article_reactions"("p_article_id" "uuid", "p_reaction_key" "text", "p_delta" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."update_article_reactions"("p_article_id" "uuid", "p_reaction_key" "text", "p_delta" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_article_reactions"("p_article_id" "uuid", "p_reaction_key" "text", "p_delta" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."update_article_search_vector"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_article_search_vector"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_article_search_vector"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_bulletin_log"("p_id" "uuid", "p_batch_remaining" integer, "p_status" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."update_bulletin_log"("p_id" "uuid", "p_batch_remaining" integer, "p_status" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_bulletin_log"("p_id" "uuid", "p_batch_remaining" integer, "p_status" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_microblog_reactions"("p_post_id" "uuid", "p_reaction_key" "text", "p_delta" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."update_microblog_reactions"("p_post_id" "uuid", "p_reaction_key" "text", "p_delta" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_microblog_reactions"("p_post_id" "uuid", "p_reaction_key" "text", "p_delta" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."upsert_annotation"("p_article_id" "uuid", "p_text" "text", "p_note" "text", "p_color" "text", "p_start" integer, "p_end" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."upsert_annotation"("p_article_id" "uuid", "p_text" "text", "p_note" "text", "p_color" "text", "p_start" integer, "p_end" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."upsert_annotation"("p_article_id" "uuid", "p_text" "text", "p_note" "text", "p_color" "text", "p_start" integer, "p_end" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."upsert_reading_progress"("p_article_id" "uuid", "p_progress" real, "p_time_spent" integer, "p_completed" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."upsert_reading_progress"("p_article_id" "uuid", "p_progress" real, "p_time_spent" integer, "p_completed" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."upsert_reading_progress"("p_article_id" "uuid", "p_progress" real, "p_time_spent" integer, "p_completed" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vote_microblog_poll"("p_post_id" "uuid", "p_option_idx" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vote_microblog_poll"("p_post_id" "uuid", "p_option_idx" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vote_microblog_poll"("p_post_id" "uuid", "p_option_idx" integer) TO "service_role";


















GRANT ALL ON TABLE "public"."arcade_scores" TO "anon";
GRANT ALL ON TABLE "public"."arcade_scores" TO "authenticated";
GRANT ALL ON TABLE "public"."arcade_scores" TO "service_role";



GRANT ALL ON TABLE "public"."article_comments" TO "anon";
GRANT ALL ON TABLE "public"."article_comments" TO "authenticated";
GRANT ALL ON TABLE "public"."article_comments" TO "service_role";



GRANT ALL ON TABLE "public"."article_events" TO "anon";
GRANT ALL ON TABLE "public"."article_events" TO "authenticated";
GRANT ALL ON TABLE "public"."article_events" TO "service_role";



GRANT ALL ON TABLE "public"."article_reviews" TO "anon";
GRANT ALL ON TABLE "public"."article_reviews" TO "authenticated";
GRANT ALL ON TABLE "public"."article_reviews" TO "service_role";



GRANT ALL ON TABLE "public"."article_versions" TO "anon";
GRANT ALL ON TABLE "public"."article_versions" TO "authenticated";
GRANT ALL ON TABLE "public"."article_versions" TO "service_role";



GRANT ALL ON TABLE "public"."blocked_email_domains" TO "anon";
GRANT ALL ON TABLE "public"."blocked_email_domains" TO "authenticated";
GRANT ALL ON TABLE "public"."blocked_email_domains" TO "service_role";



GRANT ALL ON TABLE "public"."bulletin_log" TO "anon";
GRANT ALL ON TABLE "public"."bulletin_log" TO "authenticated";
GRANT ALL ON TABLE "public"."bulletin_log" TO "service_role";



GRANT ALL ON TABLE "public"."chat_usage" TO "anon";
GRANT ALL ON TABLE "public"."chat_usage" TO "authenticated";
GRANT ALL ON TABLE "public"."chat_usage" TO "service_role";



GRANT ALL ON TABLE "public"."gamification_profiles" TO "anon";
GRANT ALL ON TABLE "public"."gamification_profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."gamification_profiles" TO "service_role";



GRANT ALL ON TABLE "public"."guestbook_entries" TO "anon";
GRANT ALL ON TABLE "public"."guestbook_entries" TO "authenticated";
GRANT ALL ON TABLE "public"."guestbook_entries" TO "service_role";



GRANT ALL ON TABLE "public"."longform_articles" TO "anon";
GRANT ALL ON TABLE "public"."longform_articles" TO "authenticated";
GRANT ALL ON TABLE "public"."longform_articles" TO "service_role";



GRANT ALL ON TABLE "public"."microblog" TO "anon";
GRANT ALL ON TABLE "public"."microblog" TO "authenticated";
GRANT ALL ON TABLE "public"."microblog" TO "service_role";



GRANT ALL ON TABLE "public"."microblog_comments" TO "anon";
GRANT ALL ON TABLE "public"."microblog_comments" TO "authenticated";
GRANT ALL ON TABLE "public"."microblog_comments" TO "service_role";



GRANT ALL ON TABLE "public"."newsletter_subscribers" TO "anon";
GRANT ALL ON TABLE "public"."newsletter_subscribers" TO "authenticated";
GRANT ALL ON TABLE "public"."newsletter_subscribers" TO "service_role";



GRANT ALL ON TABLE "public"."nft_lazy_mints" TO "anon";
GRANT ALL ON TABLE "public"."nft_lazy_mints" TO "authenticated";
GRANT ALL ON TABLE "public"."nft_lazy_mints" TO "service_role";



GRANT ALL ON TABLE "public"."passkey_profiles" TO "anon";
GRANT ALL ON TABLE "public"."passkey_profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."passkey_profiles" TO "service_role";



GRANT ALL ON TABLE "public"."rate_limits" TO "anon";
GRANT ALL ON TABLE "public"."rate_limits" TO "authenticated";
GRANT ALL ON TABLE "public"."rate_limits" TO "service_role";



GRANT ALL ON TABLE "public"."reader_annotations" TO "anon";
GRANT ALL ON TABLE "public"."reader_annotations" TO "authenticated";
GRANT ALL ON TABLE "public"."reader_annotations" TO "service_role";



GRANT ALL ON TABLE "public"."reading_history" TO "anon";
GRANT ALL ON TABLE "public"."reading_history" TO "authenticated";
GRANT ALL ON TABLE "public"."reading_history" TO "service_role";



GRANT ALL ON TABLE "public"."reading_list_items" TO "anon";
GRANT ALL ON TABLE "public"."reading_list_items" TO "authenticated";
GRANT ALL ON TABLE "public"."reading_list_items" TO "service_role";



GRANT ALL ON TABLE "public"."reading_lists" TO "anon";
GRANT ALL ON TABLE "public"."reading_lists" TO "authenticated";
GRANT ALL ON TABLE "public"."reading_lists" TO "service_role";



GRANT ALL ON TABLE "public"."site_visits" TO "anon";
GRANT ALL ON TABLE "public"."site_visits" TO "authenticated";
GRANT ALL ON TABLE "public"."site_visits" TO "service_role";



GRANT ALL ON TABLE "public"."visitor_profiles" TO "anon";
GRANT ALL ON TABLE "public"."visitor_profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."visitor_profiles" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































drop extension if exists "pg_net";


  create policy "Admin can delete images"
  on "storage"."objects"
  as permissive
  for delete
  to authenticated
using (((bucket_id = 'microblog-images'::text) AND ((auth.uid())::text = '82dd079f-de7b-477b-84eb-6d34d9eded05'::text)));



  create policy "Admin can update images"
  on "storage"."objects"
  as permissive
  for update
  to authenticated
using (((bucket_id = 'microblog-images'::text) AND ((auth.uid())::text = '82dd079f-de7b-477b-84eb-6d34d9eded05'::text)));



  create policy "Admin can upload images"
  on "storage"."objects"
  as permissive
  for insert
  to authenticated
with check (((bucket_id = 'microblog-images'::text) AND ((auth.uid())::text = '82dd079f-de7b-477b-84eb-6d34d9eded05'::text)));



  create policy "Public can read images"
  on "storage"."objects"
  as permissive
  for select
  to public
using ((bucket_id = 'microblog-images'::text));



