CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE "user" (
  id text PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE, email_verified boolean NOT NULL DEFAULT false, image text,
  blocked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE session (
  id text PRIMARY KEY, expires_at timestamptz NOT NULL, token text NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  ip_address text, user_agent text, user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
);
CREATE INDEX session_owner ON session(user_id);
CREATE TABLE account (
  id text PRIMARY KEY, account_id text NOT NULL, provider_id text NOT NULL, user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  access_token text, refresh_token text, id_token text, access_token_expires_at timestamptz, refresh_token_expires_at timestamptz, scope text, password text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX account_owner ON account(user_id);
CREATE TABLE verification (
  id text PRIMARY KEY, identifier text NOT NULL, value text NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX verification_identifier ON verification(identifier);
CREATE TABLE auth_rate_limit (id text PRIMARY KEY, key text NOT NULL UNIQUE, count integer NOT NULL, last_request bigint NOT NULL);
CREATE TABLE rate_limit (key text PRIMARY KEY, window_start timestamptz NOT NULL, count integer NOT NULL);

-- `seq` numbers the events of one district. Its row lock also puts approvals in order.
CREATE TABLE district (id text PRIMARY KEY, seq integer NOT NULL DEFAULT 0);
CREATE TABLE anchor (id text PRIMARY KEY, district_id text NOT NULL REFERENCES district(id), spot text NOT NULL, pos point NOT NULL, y real NOT NULL);
CREATE INDEX anchor_pos ON anchor USING gist (pos);

CREATE TABLE media (
  id uuid PRIMARY KEY, user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, kind text NOT NULL CHECK (kind IN ('photo','sound')),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','uploaded','ready','failed')),
  bytes integer NOT NULL, mime text NOT NULL, width integer, height integer, seconds real, peaks jsonb,
  -- True while copies may exist under the public address.
  published boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
-- Files still to be deleted. Written together with the row that owned them, so a crash cannot leave files behind.
CREATE TABLE file_trash (media_id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE memory (
  id text PRIMARY KEY, district_id text NOT NULL REFERENCES district(id), anchor_id text NOT NULL REFERENCES anchor(id),
  user_id text REFERENCES "user"(id) ON DELETE CASCADE, media_id uuid UNIQUE REFERENCES media(id) ON DELETE SET NULL,
  sample boolean NOT NULL DEFAULT false, featured boolean NOT NULL DEFAULT false,
  status text NOT NULL CHECK (status IN ('received','checking','live','needs_change','hidden','rejected')), reason text,
  title text NOT NULL, body text NOT NULL CHECK (char_length(body) <= 600), place text NOT NULL, year integer, feeling text, language text NOT NULL, display_name text,
  checks jsonb NOT NULL DEFAULT '[]', search_words tsvector, search_text text NOT NULL DEFAULT '', embedding vector(1024),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), live_at timestamptz,
  CHECK (sample = (user_id IS NULL))
);
-- Two lanterns never share an anchor. Only a rejected memory gives its place up.
CREATE UNIQUE INDEX memory_anchor ON memory(anchor_id) WHERE status <> 'rejected';
CREATE INDEX memory_live ON memory(district_id, live_at DESC) WHERE status = 'live';
CREATE INDEX memory_owner ON memory(user_id);
CREATE INDEX memory_words ON memory USING gin (search_words);
CREATE INDEX memory_trigram ON memory USING gin (search_text gin_trgm_ops);

CREATE TABLE thread (id text PRIMARY KEY, title_en text NOT NULL, title_bn text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE thread_memory (thread_id text NOT NULL REFERENCES thread(id) ON DELETE CASCADE, memory_id text NOT NULL REFERENCES memory(id) ON DELETE CASCADE, position integer NOT NULL, PRIMARY KEY (thread_id, memory_id));
CREATE TABLE report (
  id text PRIMARY KEY, memory_id text NOT NULL REFERENCES memory(id) ON DELETE CASCADE, reason text NOT NULL, detail text NOT NULL DEFAULT '', reporter text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (memory_id, reporter)
);
-- The log keeps no foreign keys, so it survives deletions.
CREATE TABLE moderation_event (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor text NOT NULL, action text NOT NULL, target text NOT NULL, detail jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, district_id text NOT NULL REFERENCES district(id), seq integer NOT NULL, payload jsonb NOT NULL,
  attempts integer NOT NULL DEFAULT 0, next_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (district_id, seq)
);
CREATE INDEX outbox_waiting ON outbox(next_at) WHERE sent_at IS NULL;
CREATE TABLE pipeline_step (
  memory_id text NOT NULL REFERENCES memory(id) ON DELETE CASCADE, step text NOT NULL, status text NOT NULL CHECK (status IN ('running','done','failed','gave_up')),
  attempts integer NOT NULL DEFAULT 0, error text, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (memory_id, step)
);
