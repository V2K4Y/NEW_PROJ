-- Execute ONLY against the separate export database. Never against Shaman.
BEGIN;
CREATE TABLE export_jobs (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL UNIQUE,
  client_id bigint NOT NULL CHECK (client_id >= 0),
  requester_id bigint NOT NULL CHECK (requester_id > 0),
  requester_name text NOT NULL,
  requester_access_level integer NOT NULL CHECK (requester_access_level BETWEEN 0 AND 5),
  dataset_key text NOT NULL CHECK (dataset_key IN ('users','video_courses','live_classes','e_library','test_series')),
  dataset_label text NOT NULL,
  status text NOT NULL DEFAULT 'manifest_building' CHECK (status IN ('manifest_building','queued','downloading','packaging','completed','completed_with_warnings','failed','expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  requested_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  expires_at timestamptz NOT NULL,
  file_count bigint NOT NULL DEFAULT 0,
  downloaded_count bigint NOT NULL DEFAULT 0,
  failed_count bigint NOT NULL DEFAULT 0,
  total_bytes bigint NOT NULL DEFAULT 0,
  downloaded_bytes bigint NOT NULL DEFAULT 0,
  chunk_count integer NOT NULL DEFAULT 0,
  attempts integer NOT NULL DEFAULT 0,
  error_code text,
  cleanup_at timestamptz,
  UNIQUE(id,client_id)
);
CREATE UNIQUE INDEX export_one_active_client ON export_jobs(client_id)
  WHERE status IN ('manifest_building','queued','downloading','packaging');
CREATE INDEX export_jobs_history ON export_jobs(client_id,created_at DESC);
CREATE INDEX export_jobs_expiry ON export_jobs(expires_at) WHERE cleanup_at IS NULL;
CREATE TABLE export_files (
  id uuid PRIMARY KEY,
  export_id uuid NOT NULL,
  client_id bigint NOT NULL,
  source_file_id text NOT NULL,
  source_kind text NOT NULL CHECK (source_kind IN ('dropbox','artifact')),
  course_id bigint,
  course_name text,
  folder_path jsonb NOT NULL,
  file_name text NOT NULL,
  dropbox_file_path text,
  dropbox_file_id text,
  file_size bigint NOT NULL CHECK (file_size >= 0),
  metadata jsonb NOT NULL DEFAULT '{}',
  artifact bytea,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','ready','failed')),
  local_path text,
  attempts integer NOT NULL DEFAULT 0,
  error_code text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(export_id,client_id) REFERENCES export_jobs(id,client_id) ON DELETE CASCADE,
  UNIQUE(export_id,source_file_id)
);
CREATE INDEX export_files_progress ON export_files(export_id,status,id);
CREATE TABLE export_parts (
  id uuid PRIMARY KEY,
  export_id uuid NOT NULL,
  client_id bigint NOT NULL,
  part_number integer NOT NULL CHECK (part_number > 0),
  status text NOT NULL DEFAULT 'building' CHECK (status IN ('building','ready','expired')),
  filename text NOT NULL,
  relative_path text NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0,
  sha256 text,
  expires_at timestamptz NOT NULL,
  FOREIGN KEY(export_id,client_id) REFERENCES export_jobs(id,client_id) ON DELETE CASCADE,
  UNIQUE(export_id,part_number)
);
-- Idempotent transfer receipts, atomically committed alongside their files.
CREATE TABLE export_chunks (
  export_id uuid NOT NULL REFERENCES export_jobs(id) ON DELETE CASCADE,
  sequence integer NOT NULL CHECK (sequence >= 0),
  sha256 text NOT NULL,
  PRIMARY KEY(export_id,sequence)
);
COMMIT;
