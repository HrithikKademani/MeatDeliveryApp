-- ============================================================
-- DISABLE EMAIL CONFIRMATION IN SUPABASE
-- Run this in: Supabase Dashboard → SQL Editor
-- ============================================================

-- Option 1: Disable email confirmation via auth config
-- This makes new users active immediately without verifying email
UPDATE auth.config
SET mailer_autoconfirm = true;

-- Option 2 (if above fails, try this):
-- UPDATE auth.config SET enable_confirmations = false;

-- ============================================================
-- ALSO: Auto-confirm all existing unconfirmed users
-- ============================================================
UPDATE auth.users
SET email_confirmed_at = now(),
    confirmation_token = null,
    confirmation_sent_at = null
WHERE email_confirmed_at IS NULL;

-- ============================================================
-- VERIFICATION: Check the current config
-- ============================================================
SELECT mailer_autoconfirm FROM auth.config LIMIT 1;
