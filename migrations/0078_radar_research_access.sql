-- RADAR Research access list (Google sign-in -> owner approves). NEW separate table, additive only;
-- touches no existing table. Holds only the person's Google email/name and RADAR usage counters
-- (no customer, booking or finance data). Reversible: drop table radar_research_access;
create table if not exists radar_research_access (
  id text primary key,
  email text not null unique,
  name text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'blocked')),
  daily_limit integer check (daily_limit is null or (daily_limit >= 0 and daily_limit <= 500)),
  logins integer not null default 0,
  created_at timestamptz not null default now(),
  last_login_at timestamptz,
  last_used_at timestamptz
);
create index if not exists radar_research_access_status_idx on radar_research_access (status, last_login_at desc);
