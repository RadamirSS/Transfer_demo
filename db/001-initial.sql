BEGIN;
CREATE TABLE IF NOT EXISTS service_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS telegram_session (
  user_id bigint PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS processed_telegram_update (
  update_id bigint PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS processed_telegram_update_created_idx ON processed_telegram_update(created_at);
CREATE TABLE IF NOT EXISTS notification_preference (
  user_id bigint NOT NULL,
  route text NOT NULL CHECK (route ~ '^(UA-(IT|DE|PL|FR|AT|CZ|ES)|(IT|DE|PL|FR|AT|CZ|ES)-UA)$'),
  lang text NOT NULL CHECK (lang IN ('uk','ru','it')),
  PRIMARY KEY (user_id, route)
);
CREATE TABLE IF NOT EXISTS notification_job (
  id text PRIMARY KEY,
  chat_id bigint NOT NULL,
  payload jsonb NOT NULL,
  route text,
  due_at timestamptz NOT NULL DEFAULT now(),
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','claimed','sent','failed','skipped')),
  claimed_at timestamptz
);
CREATE INDEX IF NOT EXISTS notification_due_idx ON notification_job(due_at) WHERE state='queued';
CREATE INDEX IF NOT EXISTS notification_route_idx ON notification_job(chat_id,route) WHERE state='queued';
CREATE TABLE IF NOT EXISTS web_rate_limit (
  key text PRIMARY KEY,
  hits integer NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS web_rate_expiry_idx ON web_rate_limit(expires_at);
CREATE TABLE IF NOT EXISTS contact_inquiry (
  id uuid PRIMARY KEY,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
