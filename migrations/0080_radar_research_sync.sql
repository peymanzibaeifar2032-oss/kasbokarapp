-- Additive: per-Google-account research sync (Android <-> iPhone web). Revert: DROP TABLE radar_research_sync;
-- Never holds tasks, finance, or business customer data — only research reports the person chose to sync.
CREATE TABLE IF NOT EXISTS radar_research_sync (
  email TEXT NOT NULL,
  item_id TEXT NOT NULL,
  payload TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (email, item_id)
);
CREATE INDEX IF NOT EXISTS radar_research_sync_email_updated ON radar_research_sync (email, updated_at);
