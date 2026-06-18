-- Fix: chatbot "not responding" — chat rate-limit RPC signature mismatch.
--
-- api/chat.js calls these RPCs WITHOUT a p_user_id argument and relies on the
-- function reading auth.uid() from the end-user's JWT (this is deliberate: a
-- client/server-supplied user id was the "F1 DoS vector"). But the deployed
-- functions still required a p_user_id parameter, so PostgREST could not resolve
-- the no-argument call and returned 404 / PGRST202. api/chat.js then fails closed
-- (allowed=false) → 429, and the client shows "you've reached your message limit"
-- without falling back to the KB — i.e. the chatbot never answers.
--
-- This migration redefines both functions to derive the user from auth.uid()
-- (matching the code and the existing auth.uid() pattern used across this schema)
-- and drops the old p_user_id overloads, which also closes the DoS vector
-- (anon/authenticated had been granted EXECUTE on the arbitrary-user-id versions).

-- Drop the old parameterised overloads (and their broad grants).
DROP FUNCTION IF EXISTS "public"."check_chat_rate_limit"("uuid");
DROP FUNCTION IF EXISTS "public"."record_chat_usage"("uuid", integer, "text");

-- ── check_chat_rate_limit(): no args, user comes from auth.uid() ──
CREATE OR REPLACE FUNCTION "public"."check_chat_rate_limit"() RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_user_id uuid := auth.uid();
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
    RAISE EXCEPTION 'not authenticated' USING errcode = '28000';
  END IF;

  -- Advisory lock per user to prevent race conditions
  PERFORM pg_advisory_xact_lock(hashtext(v_user_id::text || '_chat_rate'));

  -- Count messages in each window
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

  -- Check limits
  IF v_daily >= v_daily_max OR v_weekly >= v_weekly_max OR v_monthly >= v_monthly_max THEN
    v_allowed := false;
  END IF;

  -- If allowed, insert usage record (atomic check-and-insert)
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

ALTER FUNCTION "public"."check_chat_rate_limit"() OWNER TO "postgres";

-- ── record_chat_usage(p_tokens, p_model): user comes from auth.uid() ──
CREATE OR REPLACE FUNCTION "public"."record_chat_usage"("p_tokens" integer, "p_model" "text" DEFAULT 'glm-5.1'::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;
  -- Update the most recent record for this user (the one created by check_chat_rate_limit)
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

ALTER FUNCTION "public"."record_chat_usage"("p_tokens" integer, "p_model" "text") OWNER TO "postgres";

-- Grants: only the end user (authenticated; anonymous sign-ins are role
-- 'authenticated' too) and service_role. No anon grant — there is nothing to
-- call without a JWT now, and this keeps the DoS-vector overload gone.
-- NOTE: Supabase default privileges auto-grant EXECUTE to anon/authenticated on
-- newly created functions, so an explicit REVOKE FROM anon is required (a
-- REVOKE FROM PUBLIC alone does not remove the per-role anon grant).
REVOKE ALL ON FUNCTION "public"."check_chat_rate_limit"() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION "public"."check_chat_rate_limit"() FROM "anon";
GRANT EXECUTE ON FUNCTION "public"."check_chat_rate_limit"() TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."check_chat_rate_limit"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."record_chat_usage"("p_tokens" integer, "p_model" "text") FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION "public"."record_chat_usage"("p_tokens" integer, "p_model" "text") FROM "anon";
GRANT EXECUTE ON FUNCTION "public"."record_chat_usage"("p_tokens" integer, "p_model" "text") TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."record_chat_usage"("p_tokens" integer, "p_model" "text") TO "service_role";
