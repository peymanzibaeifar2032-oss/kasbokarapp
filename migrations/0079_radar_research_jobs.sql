-- Additive: checkpoint table for paused RADAR research. Revert: DROP TABLE radar_research_jobs;
CREATE TABLE IF NOT EXISTS radar_research_jobs (
  id TEXT PRIMARY KEY,
  token_key TEXT NOT NULL,
  stage TEXT NOT NULL,
  request_json TEXT NOT NULL,
  partial_json TEXT NOT NULL,
  status TEXT NOT NULL,
  resume_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS radar_research_jobs_resume ON radar_research_jobs (status, resume_at);
