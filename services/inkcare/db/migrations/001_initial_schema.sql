-- INKCARE Independent PostgreSQL Schema (All 23 Required Entities)
-- Multi-tenant from day 1: every domain table is scoped to studio_id.

CREATE TABLE IF NOT EXISTS _inkcare_migrations (
  name TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. Studios
CREATE TABLE IF NOT EXISTS studios (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_fa TEXT NOT NULL,
  name_en TEXT NOT NULL,
  tagline_fa TEXT NOT NULL DEFAULT 'تاتوی تو. مراقبت تو. مسیر تو.',
  tagline_en TEXT NOT NULL DEFAULT 'Your Tattoo. Your Care. Your Journey.',
  logo_url TEXT DEFAULT '',
  primary_color TEXT NOT NULL DEFAULT '#10b981',
  accent_color TEXT NOT NULL DEFAULT '#d4af37',
  contact_phone TEXT DEFAULT '',
  contact_instagram TEXT DEFAULT '',
  contact_address_fa TEXT DEFAULT '',
  contact_address_en TEXT DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'Asia/Tehran',
  default_aftercare_days INT NOT NULL DEFAULT 30 CHECK (default_aftercare_days BETWEEN 7 AND 90),
  long_term_after_hours INT NOT NULL DEFAULT 96 CHECK (long_term_after_hours BETWEEN 24 AND 168),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. AdminUsers
CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'studio_owner' CHECK (role IN ('super_admin', 'studio_owner', 'artist', 'editor')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Customers
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  display_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  preferred_lang TEXT NOT NULL DEFAULT 'fa' CHECK (preferred_lang IN ('fa', 'en')),
  theme_mode TEXT NOT NULL DEFAULT 'dark' CHECK (theme_mode IN ('dark', 'light')),
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  haptics_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  animations_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  total_points INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_customers_studio ON customers(studio_id);

-- 4. GuestIdentities
CREATE TABLE IF NOT EXISTS guest_identities (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  recovery_code_hash TEXT UNIQUE NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_guest_customer ON guest_identities(customer_id);

-- 5. ContentCategories
CREATE TABLE IF NOT EXISTS content_categories (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title_fa TEXT NOT NULL,
  title_en TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE(studio_id, code)
);

-- 6. CarePlanTemplates
CREATE TABLE IF NOT EXISTS care_plan_templates (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name_fa TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_fa TEXT DEFAULT '',
  description_en TEXT DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(studio_id, code)
);

-- 7. CarePlanVersions
CREATE TABLE IF NOT EXISTS care_plan_versions (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL REFERENCES care_plan_templates(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'approved', 'published', 'inactive')),
  notes TEXT DEFAULT '',
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(template_id, version_number)
);

-- 8. Sessions
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  session_number INT NOT NULL DEFAULT 1,
  title TEXT NOT NULL DEFAULT '',
  session_type TEXT NOT NULL DEFAULT 'new_tattoo' CHECK (session_type IN ('new_tattoo', 'touch_up', 'cover_up', 'multi_part')),
  placement TEXT DEFAULT '',
  session_date DATE NOT NULL,
  plan_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  session_ended_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_aftercare', 'completed', 'cancelled')),
  dressing_type TEXT NOT NULL DEFAULT 'standard' CHECK (dressing_type IN ('standard', 'second_skin', 'plastic_wrap', 'custom')),
  dressing_notes TEXT DEFAULT '',
  custom_artist_notes TEXT DEFAULT '',
  aftercare_days INT NOT NULL DEFAULT 30 CHECK (aftercare_days BETWEEN 7 AND 90),
  notification_hour INT NOT NULL DEFAULT 10 CHECK (notification_hour BETWEEN 6 AND 22),
  session_points INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_customer ON sessions(studio_id, customer_id, session_date);

-- 9. CarePlans (one independent plan per session, pinned to a template version unless explicitly updated)
CREATE TABLE IF NOT EXISTS care_plans (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  session_id TEXT UNIQUE NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL REFERENCES care_plan_templates(id),
  plan_version_id TEXT NOT NULL REFERENCES care_plan_versions(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. CareTasks (all daily stages: pre_day -30..-1, night_before, tattoo_day 0, after_day_1..4, long_term +5..+30, warning)
CREATE TABLE IF NOT EXISTS care_tasks (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL REFERENCES care_plan_templates(id) ON DELETE CASCADE,
  stage_type TEXT NOT NULL CHECK (stage_type IN ('pre_day', 'night_before', 'tattoo_day', 'after_day_1', 'after_day_2', 'after_day_3', 'after_day_4', 'long_term', 'warning')),
  day_offset INT NOT NULL, -- -30..-1 for pre_day, -1 for night_before, 0 for tattoo_day, 1..4 for after_day_1..4, 5..30 for long_term
  domain TEXT NOT NULL CHECK (domain IN ('skin_care', 'nutrition', 'tip', 'warning')),
  title_fa TEXT NOT NULL,
  title_en TEXT NOT NULL,
  body_fa TEXT NOT NULL,
  body_en TEXT NOT NULL,
  importance_fa TEXT DEFAULT '',
  importance_en TEXT DEFAULT '',
  checklist_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  warning_fa TEXT DEFAULT '',
  warning_en TEXT DEFAULT '',
  media_asset_id TEXT,
  display_time TEXT DEFAULT '09:00',
  notification_title_fa TEXT DEFAULT '',
  notification_title_en TEXT DEFAULT '',
  notification_body_fa TEXT DEFAULT '',
  notification_body_en TEXT DEFAULT '',
  has_notification BOOLEAN NOT NULL DEFAULT TRUE,
  points INT NOT NULL DEFAULT 10 CHECK (points >= 0),
  weight INT NOT NULL DEFAULT 1 CHECK (weight >= 1),
  is_educational_only BOOLEAN NOT NULL DEFAULT FALSE,
  session_types_json JSONB NOT NULL DEFAULT '["all"]'::jsonb,
  repeat_interval_days INT DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'approved', 'published', 'inactive')),
  current_version INT NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  updated_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_care_tasks_lookup ON care_tasks(studio_id, template_id, stage_type, day_offset, status);

-- 11. CareTaskVersions (immutable history for versioning & rollback)
CREATE TABLE IF NOT EXISTS care_task_versions (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL REFERENCES care_tasks(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  snapshot_json JSONB NOT NULL,
  status TEXT NOT NULL,
  change_summary TEXT DEFAULT '',
  edited_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  edited_by_name TEXT DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(task_id, version_number)
);

-- 12. TaskCompletions (DB-enforced idempotency: once per task per plan per day)
CREATE TABLE IF NOT EXISTS task_completions (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  care_plan_id TEXT NOT NULL REFERENCES care_plans(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL REFERENCES care_tasks(id) ON DELETE CASCADE,
  task_day_key TEXT NOT NULL, -- e.g. "pre:-15", "night:-1", "day:0", "after:1", "long:12"
  points_awarded INT NOT NULL DEFAULT 0,
  completed_offline BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(care_plan_id, task_id, task_day_key)
);
CREATE INDEX IF NOT EXISTS idx_completions_session ON task_completions(session_id, completed_at DESC);

-- 13. EducationalContents
CREATE TABLE IF NOT EXISTS educational_contents (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES content_categories(id) ON DELETE CASCADE,
  title_fa TEXT NOT NULL,
  title_en TEXT NOT NULL,
  summary_fa TEXT NOT NULL,
  summary_en TEXT NOT NULL,
  body_fa TEXT NOT NULL,
  body_en TEXT NOT NULL,
  media_asset_id TEXT,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'review', 'approved', 'published', 'inactive')),
  view_count INT NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. ResearchSources
CREATE TABLE IF NOT EXISTS research_sources (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'health_org' CHECK (source_type IN ('health_org', 'medical_journal', 'dermatology_guide', 'tattoo_safety', 'professional_artist')),
  credibility_score INT NOT NULL DEFAULT 90 CHECK (credibility_score BETWEEN 1 AND 100),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. ResearchSuggestions (never auto-published; admin must review/approve/publish)
CREATE TABLE IF NOT EXISTS research_suggestions (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  source_id TEXT REFERENCES research_sources(id) ON DELETE SET NULL,
  title_fa TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  suggested_text_fa TEXT NOT NULL,
  suggested_text_en TEXT NOT NULL DEFAULT '',
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  reviewed_date DATE NOT NULL DEFAULT CURRENT_DATE,
  rationale_fa TEXT NOT NULL DEFAULT '',
  credibility_level TEXT NOT NULL DEFAULT 'high' CHECK (credibility_level IN ('high', 'medium', 'needs_verification')),
  cautions_fa TEXT NOT NULL DEFAULT '',
  category_code TEXT NOT NULL DEFAULT 'general',
  target_stage TEXT NOT NULL DEFAULT 'pre_day',
  target_day_offset INT NOT NULL DEFAULT -7,
  target_domain TEXT NOT NULL DEFAULT 'skin_care' CHECK (target_domain IN ('skin_care', 'nutrition', 'tip', 'warning')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'published')),
  published_task_id TEXT REFERENCES care_tasks(id) ON DELETE SET NULL,
  reviewed_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES sessions(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'daily_care',
  title_fa TEXT NOT NULL,
  title_en TEXT NOT NULL,
  body_fa TEXT NOT NULL,
  body_en TEXT NOT NULL,
  deep_link TEXT NOT NULL DEFAULT '/inkcare/',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_customer ON notifications(customer_id, scheduled_for DESC);

-- 17. NotificationSchedules
CREATE TABLE IF NOT EXISTS notification_schedules (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  dedupe_key TEXT UNIQUE NOT NULL,
  stage_type TEXT NOT NULL,
  day_offset INT NOT NULL,
  title_fa TEXT NOT NULL,
  title_en TEXT NOT NULL,
  body_fa TEXT NOT NULL,
  body_en TEXT NOT NULL,
  deep_link TEXT NOT NULL,
  fire_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'sent', 'cancelled', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notif_sched_session ON notification_schedules(session_id, status, fire_at);

-- 18. Rewards (badges & milestones)
CREATE TABLE IF NOT EXISTS rewards (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title_fa TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  description_en TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'sparkles',
  bonus_points INT NOT NULL DEFAULT 25,
  rule_type TEXT NOT NULL,
  rule_threshold INT NOT NULL DEFAULT 1,
  UNIQUE(studio_id, code)
);

-- 19. RewardTransactions (idempotent points ledger)
CREATE TABLE IF NOT EXISTS reward_transactions (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
  reward_id TEXT REFERENCES rewards(id) ON DELETE SET NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('task_completion', 'stage_bonus', 'badge_unlock', 'adjustment')),
  points INT NOT NULL,
  description_fa TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reward_tx_customer ON reward_transactions(customer_id, created_at DESC);

-- 20. Devices
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  platform TEXT NOT NULL DEFAULT 'web' CHECK (platform IN ('web', 'android', 'ios_pwa')),
  push_token TEXT DEFAULT '',
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  timezone TEXT NOT NULL DEFAULT 'Asia/Tehran',
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. MediaAssets
CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  uploaded_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  kind TEXT NOT NULL DEFAULT 'image' CHECK (kind IN ('image', 'video', 'document')),
  mime_type TEXT NOT NULL,
  byte_size INT NOT NULL CHECK (byte_size > 0 AND byte_size <= 26214400),
  original_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  consent_given BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. AuditLogs
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('admin', 'customer', 'system')),
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_studio ON audit_logs(studio_id, created_at DESC);

-- 23. AppSettings
CREATE TABLE IF NOT EXISTS app_settings (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  setting_key TEXT NOT NULL,
  setting_value_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(studio_id, setting_key)
);

ALTER TABLE studios ADD COLUMN IF NOT EXISTS contact_telegram TEXT DEFAULT 'Peyman_ART';

UPDATE studios SET contact_phone = '09216812852' WHERE contact_phone IS NULL OR contact_phone = '';
UPDATE studios SET contact_instagram = 'peyman_zibaeifar_tattoo' WHERE contact_instagram IS NULL OR contact_instagram = '';
UPDATE studios SET contact_telegram = 'Peyman_ART' WHERE contact_telegram IS NULL OR contact_telegram = '';

ALTER TABLE customers ADD COLUMN IF NOT EXISTS share_consent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS care_journal_notes (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
  client_id TEXT,
  note_date DATE NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS care_journal_notes_client ON care_journal_notes (customer_id, client_id) WHERE client_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS healing_photos (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
  client_id TEXT,
  photo_date DATE NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INT NOT NULL,
  storage_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS healing_photos_client ON healing_photos (customer_id, client_id) WHERE client_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS care_codes (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  disabled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS care_codes_customer ON care_codes (customer_id);

CREATE TABLE IF NOT EXISTS booking_links (
  booking_id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
