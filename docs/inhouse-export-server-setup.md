# In-House Export Server: Production Setup and Operations Runbook

> Scope: this runbook starts when a trusted Tornado server sends an already-authorized export manifest to the new Export Server. It does not change the Tornado application, its database, or its schema.

## 1. Architecture

The Export Server is an isolated, private service for large, asynchronous course-content exports. Tornado remains the authority for browser authentication, tenant authorization, and reading its existing data. The Export Server never connects to the Tornado database.

~~~text
Angular browser
    | authenticated request
    v
Existing Tornado application
    | authenticate admin; authorize tenant/course; build manifest
    | signed server-to-server request
    v
In-House Export API (Node.js / Fastify)
    | idempotency, manifest validation, job metadata
    v
PostgreSQL <--------------------------> Redis / BullMQ
    |                                     |
    |                                     v
    |                              Node.js export worker
    |                                     |
    |                                     v
    |                              Dropbox Content API
    |                                     |
    v                                     v
Job/file state                     /data/exports (local storage)
                                          |
                                          v
                                  multipart ZIP packaging
                                          |
Browser <- Tornado auth/ticket <- Node authorization endpoint
                                          |
                                          v
                              Nginx X-Accel-Redirect
                                          |
                                          v
                              resumable large-file download
~~~

Responsibilities:

| Component | Responsibility |
|---|---|
| Angular | Requests creation/status/download through the existing Tornado routes. It never sends a tenant id as trusted authority. |
| Tornado | Authenticates the admin, proves course/client ownership, reads its existing tables, builds the manifest, and signs calls to this server. |
| Export API | Validates the trusted internal request, records an idempotent export job, queues it, exposes readiness checks, and issues no public storage paths. |
| PostgreSQL | Durable source of truth for jobs, files, package parts, errors, expiry, and client ownership. |
| Redis/BullMQ | Durable queue coordination, rate limiting, retries, locks, and worker wake-up. It is not the only record of export state. |
| Worker | Downloads bounded streams from Dropbox, verifies them, creates multipart archives, updates durable state, and cleans up safely. |
| Nginx | Transfers bytes from local disk after Node has authorized the request. It never exposes the export disk as a browsable static directory. |

The existing Tornado project is deliberately unchanged: it is already the trusted metadata provider and tenant authorization boundary. This design only consumes the signed manifest it sends.

<div style="page-break-after: always;"></div>

# Content Page: Inbound Manifest Contract

The deployed Tornado request should be reviewed against this contract. The repository inspected for this runbook contains a process-local demo handler, not a production Node Export Server request implementation, so its exact wire format was not available. This contract is the concrete V1 contract for the two teams to agree on; do not silently infer fields.

Endpoint: POST https://export.internal.example.com/internal/exports/create

Headers:

~~~text
Content-Type: application/json
Authorization: Bearer <current internal shared secret>
X-Internal-Export-Timestamp: 2026-10-01T12:00:00.000Z
X-Internal-Export-Nonce: UUIDv4
X-Internal-Export-Signature: hex(HMAC-SHA256(secret, timestamp + "." + nonce + "." + rawBody))
X-Request-Id: UUIDv4
~~~

Canonical body:

~~~json
{
  "request_id": "3b266c2d-4c99-4d4f-8536-092d46bf56bc",
  "client_id": 123,
  "requester_id": 456,
  "requester_name": "Institution Admin",
  "requester_access_level": "wl_admin",
  "requested_at": "2026-10-01T12:00:00.000Z",
  "dataset_key": "video_courses",
  "export_name": "Video courses",
  "files": [
    {
      "source_file_id": "video-991",
      "course_id": 88,
      "course_name": "Physics 2026",
      "folder_path": ["Physics 2026", "Chapter 1", "Videos"],
      "file_name": "Introduction.mp4",
      "dropbox_file_path": "/static/media/wl_client/123/...",
      "dropbox_file_id": "id:abc123",
      "file_size": 2147483648,
      "metadata": { "recording_available": true }
    }
  ]
}
~~~

Use a flat files array even if Tornado internally creates a nested data-set/course/file structure. Duplicate course names and duplicate file names are valid; object keys would overwrite them. The folder_path array reconstructs the desired hierarchy without trusting a filesystem path supplied by the client.

### Why the manifest is not a course-name/file-name dictionary

Do not send the following shape as the authoritative manifest:

~~~json
{
  "dataset_data": {
    "Physics": {
      "Introduction.mp4": ["/dropbox/path", "id:abc", 2147483648]
    }
  }
}
~~~

Although it is compact, course_name and file_name are display values, not stable identifiers. Two courses can have the same name, two files in different folders can share a name, and appending content_id to a duplicate dictionary key changes the eventual download filename. It also cannot represent course_id, source_file_id, recording state, or a hierarchy deeper than one course level without inventing conventions. A size of zero is likewise unsafe for disk preflight unless the actual source is genuinely empty.

Keep the proposed top-level fields from the Tornado implementation: request_id, client_id, requester_id, requester_name, requester_access_level, requested_at, dataset_key, and dataset_label. Replace only dataset_data with the files array above. Each source row maps to exactly one file object; course_id and source_file_id remain immutable values, while course_name and file_name remain presentation data. If a nested display tree is useful, send it as an optional non-authoritative field or reconstruct it at the Export Server from files.

For the HMAC shown in the Tornado implementation, retain the raw-body signature but add X-Internal-Export-Nonce. Sign timestamp + "." + nonce + "." + raw JSON, require a five-minute timestamp window, and save the nonce in Redis with SET NX EX 300. This prevents a captured valid request from being replayed. Keep an independent internal bearer token as a second control and use a distinct HMAC secret rather than treating a generic authentication token as both credentials.

The Export API rejects an empty request_id, non-positive client_id, invalid file size, absolute or traversal folder component, manifest over MAX_MANIFEST_FILES, and duplicate source_file_id within a manifest. Tornado must retry a failed submission with the same request_id. The unique database constraint then returns the original job rather than creating duplicate 712 GB work.

## 2. Hardware and Server Requirements

A 712 GB source set is not a small web workload. A 1 TB export disk is unsafe: the raw download alone can occupy 712 GB, packaging needs current-part workspace, retained downloadable parts occupy capacity, the filesystem needs free blocks, and cleanup cannot safely run if the disk is full.

Sizing example, using a 50 GiB multipart part and a 15 percent workspace margin:

| Scenario | Approximate required free export capacity before start |
|---|---:|
| One 712 GB export | 712 GB raw + 50 GiB package workspace + 107 GB margin + 200 GB reserve = about 1.07 TB |
| Two simultaneous 712 GB exports | about 1.94 TB temporary data plus retained parts and reserve |
| Three simultaneous exports | about 2.81 TB temporary data plus retained parts and reserve |

V1 intentionally runs one large export at a time. A production starting point is:

| Resource | Minimum pilot | Recommended production |
|---|---|---|
| CPU | 8 cores | 16 physical cores, server-grade/ECC where possible |
| RAM | 32 GB | 64 GB ECC |
| OS disk | 250 GB SSD | 500 GB mirrored SSD/NVMe |
| Export disk | 4 TB usable | 8 TB usable minimum; 12–16 TB preferred if retaining many exports |
| Network | 1 Gbps symmetric preferred | 1–10 Gbps LAN, 1 Gbps+ reliable Internet egress |
| Filesystem | ext4 or XFS | XFS/ext4 on RAID10 or resilient storage with monitoring |

CPU is used for ZIP metadata, optional compression, TLS, checksums, PostgreSQL, and concurrent streams. Video already compresses poorly, so do not spend CPU trying to recompress MP4/MKV files. Use compression only for suitable documents and metadata.

Use a separate mounted volume at /data/exports. It prevents a failed export from filling the root filesystem and makes capacity monitoring, expansion, and recovery practical. Enterprise SATA SSDs/NVMe provide better random IO and packaging performance. RAID10 HDDs can be economical for capacity but will reduce concurrent throughput; do not use a single consumer disk as production storage.

### Deployment profile: existing Ubuntu LVM data-lv

The supplied layout is compatible with this runbook without changing the export application architecture:

~~~text
4 TB NVMe -> ubuntu-vg -> ubuntu-lv mounted at / (100 GB)
                         -> data-lv mounted at /data (about 3.4 TB)
                                            -> /data/exports
~~~

All application data must remain below /data/exports. With the configured default 200 GiB hard reserve and 50 GiB part size, the approximately 3.4 TB data-lv is sufficient for one 712 GB export plus retention and operational workspace. V1 must retain MAX_EXPORT_WORKERS=1; do not enable parallel 712 GB jobs simply because the volume has nominal free capacity.

First inspect the existing server. These commands are read-only and must show data-lv mounted at /data before the service is started:

~~~bash
lsblk -o NAME,SIZE,FSTYPE,UUID,MOUNTPOINTS
sudo lvs -o vg_name,lv_name,lv_size,lv_attr,lv_path
findmnt -T /data -o TARGET,SOURCE,FSTYPE,UUID,OPTIONS
df -hT / /data /data/exports
df -i /data
~~~

Do not run mkfs, pvcreate, vgcreate, lvcreate, or a broad chown against this existing data-lv. If it is not mounted, repair its existing /etc/fstab entry and mount it before proceeding. Use the UUID reported by findmnt or blkid:

~~~text
UUID=<DATA_LV_UUID> /data xfs defaults,noatime,nofail 0 2
~~~

The systemd unit below additionally requires the mount, while the Node process verifies the UUID. Together they prevent an empty /data directory on the root filesystem from being used after a failed mount.

Transfer time for 712 GB is approximate and excludes Dropbox throttling, protocol overhead, filesystem work, retries, and packaging:

| Link | Theoretical minimum | Realistic planning estimate |
|---|---:|---:|
| 100 Mbps | 15.8 hours | 20–24+ hours |
| 500 Mbps | 3.2 hours | 4–5+ hours |
| 1 Gbps | 1.6 hours | 2.2–3+ hours |

## 3. Ubuntu Initial Server Setup

Assume Ubuntu Server 24.04 LTS, a verified console/out-of-band recovery path, and an administrator currently logged in. Replace values in angle brackets.

~~~bash
sudo apt update
sudo apt -y full-upgrade
sudo timedatectl set-timezone Asia/Kolkata
sudo hostnamectl set-hostname export-01
sudo apt install -y ca-certificates curl gnupg git jq unzip \
  ufw fail2ban unattended-upgrades acl htop iotop sysstat
sudo adduser exportadmin
sudo usermod -aG sudo exportadmin
sudo adduser --system --group --home /opt/export-service --shell /usr/sbin/nologin exportsrv
~~~

Install the administrator public key before disabling passwords:

~~~bash
sudo install -d -m 700 -o exportadmin -g exportadmin /home/exportadmin/.ssh
sudo install -m 600 -o exportadmin -g exportadmin /dev/null /home/exportadmin/.ssh/authorized_keys
sudoedit /home/exportadmin/.ssh/authorized_keys
~~~

Open a second terminal and confirm that SSH key login as exportadmin works before the next step. Then set only these settings in a separate SSH configuration drop-in:

~~~bash
sudoedit /etc/ssh/sshd_config.d/50-export-server.conf
~~~

~~~text
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
PermitEmptyPasswords no
X11Forwarding no
MaxAuthTries 3
AllowUsers exportadmin
~~~

Validate first, then reload. Do not close the working SSH session until the new session has been tested.

~~~bash
sudo sshd -t
sudo systemctl reload ssh
~~~

Firewall rules: allow SSH only from the administration network if that address is stable. Allow HTTPS publicly only if browsers reach Nginx directly. Node, PostgreSQL, Redis, and the internal API port are never public.

~~~bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw limit 22/tcp
sudo ufw allow 443/tcp
sudo ufw allow 80/tcp
sudo ufw enable
sudo ufw status verbose
sudo systemctl enable --now fail2ban
sudo dpkg-reconfigure --priority=low unattended-upgrades
~~~

If SSH must be limited to an office CIDR, add that allow rule before enabling UFW, test it from the office, and only then remove the broad port-22 rule.

Attach and mount the separate export disk only after verifying its exact device with lsblk. The following assumes the newly attached empty disk is /dev/sdb. Do not run it against a disk containing data.

~~~bash
lsblk -o NAME,SIZE,FSTYPE,MOUNTPOINTS,SERIAL
sudo parted /dev/sdb --script mklabel gpt mkpart primary xfs 0% 100%
sudo mkfs.xfs -L export-data /dev/sdb1
sudo mkdir -p /data/exports
sudo blkid /dev/sdb1
sudoedit /etc/fstab
~~~

Add the UUID reported by blkid, not a guessed device name:

~~~text
UUID=<UUID_FROM_BLKID> /data <ACTUAL_FSTYPE> defaults,noatime,nofail 0 2
~~~

~~~bash
sudo mount -a
findmnt /data
getent group export-download >/dev/null || sudo groupadd --system export-download
sudo usermod -aG export-download exportsrv
sudo usermod -aG export-download www-data
sudo install -d -m 2750 -o exportsrv -g export-download /data/exports
sudo setfacl -m u:exportsrv:rwx,u:www-data:--x /data
namei -l /data/exports
sudo install -d -m 0750 -o exportsrv -g exportsrv /var/log/export-service
sudo install -d -m 0750 -o exportsrv -g exportsrv /opt/export-service
~~~

Replace ACTUAL_FSTYPE with the verified existing filesystem type, such as xfs or ext4. Never change an existing mounted data-lv fstab type or reformat it. The setgid bit in mode 2750 makes newly created client/export/parts directories inherit export-download. The worker writes files as exportsrv and Nginx runs as www-data; this gives Nginx read/traverse access only through the protected X-Accel-Redirect location. Restart the services after changing group membership. Do not make /data/exports world-readable or world-writable.

## 4. Install Node.js

Use an active Node.js LTS release. Node.js 24 LTS is the concrete V1 baseline for this runbook; verify the current supported LTS schedule before production deployment at the official Node release schedule. Do not automatically move to a newer Current release during an export window.

~~~bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs build-essential
node --version
npm --version
sudo npm config set fund false
sudo npm config set audit true
~~~

LTS reduces operational surprise and receives security maintenance. Run Node as exportsrv through systemd, not as root and not with a globally writable npm directory.

## 5. Install PostgreSQL and Redis

PostgreSQL and Redis are local-only services. They must not listen on public interfaces.

~~~bash
sudo apt install -y postgresql postgresql-contrib redis-server
sudo systemctl enable --now postgresql redis-server
sudo -u postgres psql
~~~

In psql:

~~~sql
CREATE ROLE export_app LOGIN PASSWORD 'replace-with-a-long-generated-secret';
CREATE DATABASE export_service OWNER export_app ENCODING 'UTF8';
\c export_service
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO export_app;
\q
~~~

Generate the secret in a password manager, not in shell history:

~~~bash
openssl rand -base64 48
sudoedit /etc/postgresql/*/main/postgresql.conf
sudoedit /etc/postgresql/*/main/pg_hba.conf
~~~

Ensure the following restrictive configuration exists:

~~~text
# postgresql.conf
listen_addresses = '127.0.0.1'
password_encryption = scram-sha-256

# pg_hba.conf
local   export_service   export_app                         scram-sha-256
host    export_service   export_app   127.0.0.1/32          scram-sha-256
host    export_service   export_app   ::1/128               scram-sha-256
~~~

~~~bash
sudo systemctl restart postgresql
PGPASSWORD='<secret>' psql -h 127.0.0.1 -U export_app -d export_service -c 'select now()'
sudoedit /etc/redis/redis.conf
~~~

Set Redis to local protected mode and use a password:

~~~text
bind 127.0.0.1 ::1
protected-mode yes
port 6379
requirepass <long-generated-redis-password>
appendonly yes
appendfsync everysec
~~~

~~~bash
sudo systemctl restart redis-server
redis-cli -a '<redis-password>' ping
~~~

PostgreSQL is the durable record. Redis persistence helps queues survive reboot, but recovery code must be able to requeue nonterminal PostgreSQL jobs if Redis is unavailable or lost.

## 6. Export Server Database Schema

Save this as /opt/export-service/migrations/001_initial.sql. It is an independent database migration; do not run it against the Tornado database.

~~~sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE export_job_status AS ENUM (
  'QUEUED','PREPARING','DOWNLOADING','PACKAGING','READY',
  'READY_WITH_WARNINGS','FAILED','CANCELLED','EXPIRED','INSUFFICIENT_STORAGE'
);
CREATE TYPE export_file_status AS ENUM (
  'PENDING','DOWNLOADING','RETRYING','COMPLETED','PACKAGED','FAILED','SKIPPED'
);
CREATE TYPE export_part_status AS ENUM ('PENDING','PACKAGING','READY','FAILED','DELETED');

CREATE TABLE export_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE,
  client_id bigint NOT NULL CHECK (client_id > 0),
  requester_id bigint NOT NULL CHECK (requester_id > 0),
  requester_name text,
  requester_role text,
  dataset_key text NOT NULL,
  export_name text NOT NULL,
  manifest jsonb NOT NULL,
  status export_job_status NOT NULL DEFAULT 'QUEUED',
  total_files integer NOT NULL DEFAULT 0 CHECK (total_files >= 0),
  completed_files integer NOT NULL DEFAULT 0 CHECK (completed_files >= 0),
  failed_files integer NOT NULL DEFAULT 0 CHECK (failed_files >= 0),
  total_bytes bigint NOT NULL DEFAULT 0 CHECK (total_bytes >= 0),
  downloaded_bytes bigint NOT NULL DEFAULT 0 CHECK (downloaded_bytes >= 0),
  storage_rel_dir text NOT NULL,
  queue_job_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  expires_at timestamptz,
  error_code text,
  error_message text,
  CHECK (completed_files + failed_files <= total_files)
);

CREATE TABLE export_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  export_job_id uuid NOT NULL REFERENCES export_jobs(id) ON DELETE CASCADE,
  source_file_id text NOT NULL,
  course_id bigint,
  course_name text,
  folder_path jsonb NOT NULL DEFAULT '[]'::jsonb,
  dropbox_file_id text,
  dropbox_file_path text NOT NULL,
  file_name text NOT NULL,
  relative_path text NOT NULL,
  file_size bigint NOT NULL CHECK (file_size >= 0),
  status export_file_status NOT NULL DEFAULT 'PENDING',
  downloaded_bytes bigint NOT NULL DEFAULT 0 CHECK (downloaded_bytes >= 0),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  local_path text,
  error_code text,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  UNIQUE (export_job_id, source_file_id),
  UNIQUE (export_job_id, relative_path)
);

CREATE TABLE export_parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  export_job_id uuid NOT NULL REFERENCES export_jobs(id) ON DELETE CASCADE,
  part_number integer NOT NULL CHECK (part_number > 0),
  relative_path text NOT NULL,
  bytes bigint NOT NULL DEFAULT 0 CHECK (bytes >= 0),
  checksum_sha256 text,
  status export_part_status NOT NULL DEFAULT 'PENDING',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  deleted_at timestamptz,
  error_code text,
  error_message text,
  UNIQUE (export_job_id, part_number),
  UNIQUE (export_job_id, relative_path)
);

CREATE INDEX export_jobs_client_created_idx ON export_jobs (client_id, created_at DESC);
CREATE INDEX export_jobs_status_created_idx ON export_jobs (status, created_at);
CREATE INDEX export_jobs_expiry_idx ON export_jobs (expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX export_files_job_status_idx ON export_files (export_job_id, status);
CREATE INDEX export_parts_job_status_idx ON export_parts (export_job_id, status);

-- V1 policy: one active export per tenant avoids unexpected multi-terabyte contention.
CREATE UNIQUE INDEX export_one_active_job_per_client_idx ON export_jobs (client_id)
WHERE status IN ('QUEUED','PREPARING','DOWNLOADING','PACKAGING');
~~~

Run the migration:

~~~bash
sudo -u exportsrv mkdir -p /opt/export-service/migrations
sudo -u exportsrv psql "$DATABASE_URL" -f /opt/export-service/migrations/001_initial.sql
~~~

Use a password file or systemd environment file for DATABASE_URL rather than exporting a secret interactively.

## 7. State Machine and Recovery

Job states:

~~~text
QUEUED -> PREPARING -> DOWNLOADING -> PACKAGING -> READY -> EXPIRED
                   \-> INSUFFICIENT_STORAGE
Any nonterminal state -> FAILED or CANCELLED
READY may become READY_WITH_WARNINGS when nonrequired source files failed.
~~~

File states:

~~~text
PENDING -> DOWNLOADING -> COMPLETED -> PACKAGED
                    \-> RETRYING -> DOWNLOADING
                    \-> FAILED
~~~

A restart or worker crash is safe because the worker reads PostgreSQL before action. A downloaded file is only marked COMPLETED after its temporary .part file was closed, atomically renamed, and verified. On recovery, stale DOWNLOADING records are moved to RETRYING; incomplete .part files are removed and downloaded again. V1 resumes at complete-file boundaries, not byte position within a Dropbox file. That is reliable and avoids corrupt range handling; add Dropbox byte-range resume only after validating it against the account/API behavior.

A disk-full error transitions the job to INSUFFICIENT_STORAGE and stops further downloads. Dropbox 429, 5xx, and network failures retry per file. A packaging failure leaves verified raw files intact for a retry and marks the part FAILED. A successful part is atomically renamed before its database row becomes READY.

## 8. Node.js Project Structure

~~~text
/opt/export-service
├── package.json
├── .env.example
├── migrations/001_initial.sql
├── src/
│   ├── app.js                 # Fastify API routes
│   ├── server.js              # API process entry point
│   ├── config.js              # validated environment
│   ├── db.js                  # PostgreSQL pool/queries
│   ├── log.js                 # redacted structured Pino logs
│   ├── auth.js                # internal HMAC and download JWT
│   ├── paths.js               # path traversal-safe paths
│   ├── storage.js             # space/preflight/storage helpers
│   ├── queue.js               # BullMQ queue and recovery
│   ├── dropbox.js             # auth, streamed Dropbox download, retry
│   ├── packaging.js           # multipart ZIP creation
│   ├── worker.js              # export worker entry point
│   ├── cleanup.js             # cleanup entry point
│   └── repositories.js        # durable job/file/part operations
├── systemd/
│   ├── export-api.service
│   ├── export-worker.service
│   ├── export-cleanup.service
│   └── export-cleanup.timer
└── nginx/export-service.conf
~~~

## 9. Application Code

Install dependencies:

~~~bash
sudo -u exportsrv git clone <private-repository-url> /opt/export-service
cd /opt/export-service
sudo -u exportsrv npm ci --omit=dev
~~~

package.json:

~~~json
{
  "name": "inhouse-export-service",
  "version": "1.0.0",
  "private": true,
  "type": "commonjs",
  "scripts": {
    "start": "node src/server.js",
    "worker": "node src/worker.js",
    "cleanup": "node src/cleanup.js",
    "migrate": "psql \"$DATABASE_URL\" -f migrations/001_initial.sql"
  },
  "dependencies": {
    "archiver": "7.0.1",
    "bullmq": "5.66.5",
    "dotenv": "16.6.1",
    "dropbox": "10.34.0",
    "fastify": "5.6.2",
    "ioredis": "5.8.0",
    "jsonwebtoken": "9.0.2",
    "pino": "9.9.4",
    "pg": "8.16.3",
    "undici": "7.16.0"
  }
}
~~~

.env.example:

~~~dotenv
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://export_app:CHANGE_ME@127.0.0.1:5432/export_service
REDIS_URL=redis://:CHANGE_ME@127.0.0.1:6379
EXPORT_ROOT=/data/exports
EXPORT_MOUNT_UUID=CHANGE_ME_TO_DATA_LV_UUID
TORNADO_INTERNAL_TOKEN_CURRENT=CHANGE_ME
TORNADO_INTERNAL_TOKEN_PREVIOUS=
INTERNAL_HMAC_CURRENT=CHANGE_ME
INTERNAL_HMAC_PREVIOUS=
DOWNLOAD_JWT_SECRET=CHANGE_ME
DROPBOX_APP_KEY=CHANGE_ME
DROPBOX_APP_SECRET=CHANGE_ME
DROPBOX_REFRESH_TOKEN=CHANGE_ME
MAX_MANIFEST_FILES=20000
MAX_EXPORT_BYTES_PER_JOB=1099511627776
MAX_EXPORT_WORKERS=1
DROPBOX_CONCURRENCY=3
DROPBOX_GLOBAL_RPS=4
MAX_RETRIES=5
MAX_PART_BYTES=53687091200
EXPORT_TTL_HOURS=48
DISK_RESERVE_BYTES=214748364800
API_BIND_HOST=127.0.0.1
~~~

Create /etc/export-service/export-service.env owned by root and readable only by exportsrv:

~~~bash
sudo install -d -m 0750 -o root -g exportsrv /etc/export-service
sudo install -m 0640 -o root -g exportsrv /dev/null /etc/export-service/export-service.env
sudoedit /etc/export-service/export-service.env
~~~

For the LVM deployment, obtain the UUID from the mounted data-lv and set it exactly as EXPORT_MOUNT_UUID. It is not the volume-group name or logical-volume path:

~~~bash
findmnt -n -o UUID --target /data/exports
sudoedit /etc/export-service/export-service.env
~~~

src/config.js:

~~~js
require('dotenv').config();
function required(name) {
  if (!process.env[name]) throw new Error('Missing required environment variable: ' + name);
  return process.env[name];
}
function integer(name, fallback) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isSafeInteger(value) || value < 1) throw new Error('Invalid integer: ' + name);
  return value;
}
module.exports = {
  nodeEnv: process.env.NODE_ENV || 'production',
  port: integer('PORT', 3000),
  apiBindHost: process.env.API_BIND_HOST || '127.0.0.1',
  databaseUrl: required('DATABASE_URL'),
  redisUrl: required('REDIS_URL'),
  exportRoot: required('EXPORT_ROOT'),
  exportMountUuid: required('EXPORT_MOUNT_UUID'),
  internalTokenCurrent: required('TORNADO_INTERNAL_TOKEN_CURRENT'),
  internalTokenPrevious: process.env.TORNADO_INTERNAL_TOKEN_PREVIOUS || '',
  hmacCurrent: required('INTERNAL_HMAC_CURRENT'),
  hmacPrevious: process.env.INTERNAL_HMAC_PREVIOUS || '',
  downloadJwtSecret: required('DOWNLOAD_JWT_SECRET'),
  dropboxAppKey: required('DROPBOX_APP_KEY'),
  dropboxAppSecret: required('DROPBOX_APP_SECRET'),
  dropboxRefreshToken: required('DROPBOX_REFRESH_TOKEN'),
  maxManifestFiles: integer('MAX_MANIFEST_FILES', 20000),
  maxExportBytes: integer('MAX_EXPORT_BYTES_PER_JOB', 1099511627776),
  maxExportWorkers: integer('MAX_EXPORT_WORKERS', 1),
  dropboxConcurrency: integer('DROPBOX_CONCURRENCY', 3),
  dropboxGlobalRps: integer('DROPBOX_GLOBAL_RPS', 4),
  maxRetries: integer('MAX_RETRIES', 5),
  maxPartBytes: integer('MAX_PART_BYTES', 53687091200),
  exportTtlHours: integer('EXPORT_TTL_HOURS', 48),
  diskReserveBytes: integer('DISK_RESERVE_BYTES', 214748364800)
};
~~~

src/log.js:

~~~js
const pino = require('pino');
module.exports = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: {
    paths: [
      'req.headers.authorization', 'req.headers.x-internal-export-signature',
      'dropboxToken', 'token', 'password', 'refreshToken'
    ],
    censor: '[REDACTED]'
  },
  base: { service: 'inhouse-export-service' }
});
~~~

src/db.js:

~~~js
const { Pool } = require('pg');
const config = require('./config');
const pool = new Pool({ connectionString: config.databaseUrl, max: 15, idleTimeoutMillis: 30000 });
pool.on('error', function (err) { require('./log').error({ err }, 'postgres pool error'); });
module.exports = {
  query: function (text, values) { return pool.query(text, values); },
  connect: function () { return pool.connect(); },
  end: function () { return pool.end(); }
};
~~~

src/paths.js:

~~~js
const path = require('node:path');
const config = require('./config');
function safeName(value, fallback) {
  const original = String(value || '');
  const name = original.normalize('NFKC')
    .replace(/[\\/\0]/g, '_')
    .replace(/[<>:"|?*\x00-\x1F]/g, '_')
    .replace(/^\.+$/, '_')
    .trim()
    .slice(0, 180);
  return name || fallback || 'unnamed';
}
function safeComponent(value) {
  const clean = safeName(value, 'unnamed');
  if (clean === '.' || clean === '..') throw new Error('unsafe path component');
  return clean;
}
function jobRoot(clientId, exportId) {
  if (!Number.isSafeInteger(Number(clientId)) || !exportId) throw new Error('invalid job path identifiers');
  return path.join(config.exportRoot, 'client-' + Number(clientId), 'export-' + String(exportId));
}
function safeJoin(root) {
  const candidate = path.resolve.apply(path, [root].concat(Array.prototype.slice.call(arguments, 1)));
  const expected = path.resolve(root) + path.sep;
  if (!candidate.startsWith(expected)) throw new Error('path traversal rejected');
  return candidate;
}
function relativeFromParts(folderPath, fileName) {
  if (!Array.isArray(folderPath)) throw new Error('folder_path must be an array');
  const components = folderPath.map(safeComponent);
  components.push(safeName(fileName, 'file'));
  return components.join('/');
}
module.exports = { safeName, safeComponent, jobRoot, safeJoin, relativeFromParts };
~~~

src/storage.js:

~~~js
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const fs = require('node:fs/promises');
const path = require('node:path');
const config = require('./config');
const { jobRoot, safeJoin } = require('./paths');
const execFileAsync = promisify(execFile);

async function assertExportMount() {
  const output = await execFileAsync('findmnt', ['-n', '-o', 'UUID', '--target', config.exportRoot], { maxBuffer: 1024 * 1024 });
  const mountedUuid = output.stdout.trim();
  if (!mountedUuid || mountedUuid !== config.exportMountUuid) {
    throw new Error('EXPORT_ROOT is not mounted from the expected data-lv UUID');
  }
}
async function availableBytes(directory) {
  await assertExportMount();
  const output = await execFileAsync('df', ['-Pk', directory], { maxBuffer: 1024 * 1024 });
  const lines = output.stdout.trim().split('\n');
  const fields = lines[lines.length - 1].trim().split(/\s+/);
  const availableKiB = Number(fields[3]);
  if (!Number.isFinite(availableKiB)) throw new Error('cannot parse df output');
  return availableKiB * 1024;
}
function estimateRequired(totalBytes) {
  return totalBytes + Math.min(totalBytes, config.maxPartBytes) +
    Math.ceil(totalBytes * 0.15) + config.diskReserveBytes;
}
async function createJobDirectories(clientId, exportId) {
  const root = jobRoot(clientId, exportId);
  await fs.mkdir(safeJoin(root, 'files'), { recursive: true, mode: 0o750 });
  await fs.mkdir(safeJoin(root, 'parts'), { recursive: true, mode: 0o750 });
  await fs.mkdir(safeJoin(root, 'logs'), { recursive: true, mode: 0o750 });
  return root;
}
async function verifySpace(totalBytes) {
  const free = await availableBytes(config.exportRoot);
  const needed = estimateRequired(totalBytes);
  return { free: free, needed: needed, ok: free >= needed };
}
module.exports = { assertExportMount, availableBytes, estimateRequired, createJobDirectories, verifySpace };
~~~

src/auth.js:

~~~js
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const config = require('./config');
function safeEqual(left, right) {
  const a = Buffer.from(String(left || ''));
  const b = Buffer.from(String(right || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function validBearer(value) {
  const match = /^Bearer\s+(.+)$/.exec(value || '');
  return match ? match[1] : '';
}
function verifyInternalToken(request) {
  const token = validBearer(request.headers.authorization);
  return safeEqual(token, config.internalTokenCurrent) || safeEqual(token, config.internalTokenPrevious);
}
function signature(secret, timestamp, nonce, rawBody) {
  return crypto.createHmac('sha256', secret).update(timestamp + '.' + nonce + '.' + rawBody).digest('hex');
}
async function verifySignedRequest(request, redis) {
  if (!verifyInternalToken(request)) throw new Error('internal bearer token rejected');
  const timestamp = request.headers['x-internal-export-timestamp'];
  const nonce = request.headers['x-internal-export-nonce'];
  const supplied = request.headers['x-internal-export-signature'];
  const skew = Math.abs(Date.now() - Date.parse(timestamp));
  if (!timestamp || !nonce || !supplied || !Number.isFinite(skew) || skew > 300000) throw new Error('expired internal signature');
  const raw = request.rawBody || '';
  const current = signature(config.hmacCurrent, timestamp, nonce, raw);
  const previous = config.hmacPrevious ? signature(config.hmacPrevious, timestamp, nonce, raw) : '';
  if (!safeEqual(supplied, current) && !safeEqual(supplied, previous)) throw new Error('internal HMAC rejected');
  const accepted = await redis.set('export-nonce:' + nonce, '1', 'EX', 300, 'NX');
  if (accepted !== 'OK') throw new Error('replayed internal request');
}
function signDownloadTicket(claims) {
  return jwt.sign(claims, config.downloadJwtSecret, { algorithm: 'HS256', expiresIn: '15m', issuer: 'export-service', audience: 'export-download' });
}
function verifyDownloadTicket(token) {
  return jwt.verify(token, config.downloadJwtSecret, { algorithms: ['HS256'], issuer: 'export-service', audience: 'export-download' });
}
module.exports = { verifySignedRequest, signDownloadTicket, verifyDownloadTicket };
~~~

## 10. Authentication and 11. Authorization

The server-to-server bearer token and HMAC keys are generated with openssl rand -hex 48, stored in root-managed /etc/export-service/export-service.env, and never committed. Rotate by setting both CURRENT and PREVIOUS keys, deploy/restart API and Tornado within a short overlap, then remove PREVIOUS. HMAC covers raw bytes, timestamp, and nonce. Redis nonce SET NX prevents replay for five minutes. Also keep the internal endpoint private: Nginx only allows the Tornado private IP/VPN address.

The browser never calls the internal create endpoint. The authorization chain is:

~~~text
Admin browser -> Tornado session authorization -> Tornado proves client/course ownership
-> signed manifest contains client_id/requester_id -> Export Server stores immutable ownership
-> browser asks Tornado for a part -> Tornado rechecks session and ownership
-> signed ticket request to Export Server -> Export Server checks client_id, requester_id,
READY status, part ownership, expiry -> short lived ticket -> Node rechecks ticket and DB
-> Nginx serves only the authorized internal file.
~~~

Random export IDs and secret paths are not authorization. Every ticket and every database lookup includes client ownership and expiry.

src/queue.js:

~~~js
const { Queue, QueueEvents } = require('bullmq');
const IORedis = require('ioredis');
const config = require('./config');
const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null, enableReadyCheck: true });
const queue = new Queue('export-jobs', { connection: connection, defaultJobOptions: {
  attempts: 3, backoff: { type: 'exponential', delay: 30000 }, removeOnComplete: 1000, removeOnFail: 5000
}});
const events = new QueueEvents('export-jobs', { connection: connection.duplicate() });
async function enqueueExport(exportId) {
  return queue.add('export', { exportId: exportId }, { jobId: exportId, attempts: 3, backoff: { type: 'exponential', delay: 30000 } });
}
module.exports = { connection, queue, events, enqueueExport };
~~~

src/repositories.js:

~~~js
const db = require('./db');
async function createJob(manifest, relDir) {
  const files = manifest.files;
  const totalBytes = files.reduce(function (sum, f) { return sum + Number(f.file_size); }, 0);
  const result = await db.query(
    'INSERT INTO export_jobs (request_id,client_id,requester_id,requester_name,requester_role,dataset_key,export_name,manifest,total_files,total_bytes,storage_rel_dir) ' +
    'VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (request_id) DO NOTHING RETURNING *',
    [manifest.request_id, manifest.client_id, manifest.requester_id, manifest.requester_name || null, manifest.requester_access_level || null,
      manifest.dataset_key, manifest.export_name, manifest, files.length, totalBytes, relDir]
  );
  if (result.rows[0]) return { job: result.rows[0], created: true };
  const existing = await db.query('SELECT * FROM export_jobs WHERE request_id=$1', [manifest.request_id]);
  return { job: existing.rows[0], created: false };
}
async function insertFiles(exportId, files) {
  for (const file of files) {
    await db.query(
      'INSERT INTO export_files (export_job_id,source_file_id,course_id,course_name,folder_path,dropbox_file_id,dropbox_file_path,file_name,relative_path,file_size) ' +
      'VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (export_job_id,source_file_id) DO NOTHING',
      [exportId, file.source_file_id, file.course_id || null, file.course_name || null, file.folder_path,
        file.dropbox_file_id || null, file.dropbox_file_path, file.file_name, file.relative_path, file.file_size]
    );
  }
}
async function getJob(id) { return (await db.query('SELECT * FROM export_jobs WHERE id=$1', [id])).rows[0]; }
async function getJobForClient(id, clientId) { return (await db.query('SELECT * FROM export_jobs WHERE id=$1 AND client_id=$2', [id, clientId])).rows[0]; }
async function listPendingFiles(id) { return (await db.query("SELECT * FROM export_files WHERE export_job_id=$1 AND status IN ('PENDING','RETRYING') ORDER BY course_id NULLS LAST, file_name", [id])).rows; }
async function updateJob(id, status, fields) {
  const patch = fields || {};
  await db.query('UPDATE export_jobs SET status=$2, started_at=COALESCE(started_at, CASE WHEN $2 IN (\'PREPARING\',\'DOWNLOADING\') THEN now() END), completed_at=CASE WHEN $2 IN (\'READY\',\'READY_WITH_WARNINGS\',\'FAILED\',\'CANCELLED\',\'INSUFFICIENT_STORAGE\') THEN now() ELSE completed_at END, error_code=$3, error_message=$4 WHERE id=$1', [id, status, patch.errorCode || null, patch.errorMessage || null]);
}
async function updateFile(id, status, values) {
  const data = values || {};
  await db.query('UPDATE export_files SET status=$2, downloaded_bytes=COALESCE($3,downloaded_bytes), local_path=COALESCE($4,local_path), attempt_count=attempt_count+$5, error_code=$6, error_message=$7, started_at=CASE WHEN $2=\'DOWNLOADING\' THEN now() ELSE started_at END, completed_at=CASE WHEN $2 IN (\'COMPLETED\',\'PACKAGED\',\'FAILED\') THEN now() ELSE completed_at END WHERE id=$1', [id, status, data.downloadedBytes || null, data.localPath || null, data.incrementAttempt || 0, data.errorCode || null, data.errorMessage || null]);
}
module.exports = { createJob, insertFiles, getJob, getJobForClient, listPendingFiles, updateJob, updateFile };
~~~

src/app.js:

~~~js
const Fastify = require('fastify');
const { randomUUID } = require('node:crypto');
const db = require('./db');
const config = require('./config');
const { relativeFromParts } = require('./paths');
const { verifySignedRequest, signDownloadTicket, verifyDownloadTicket } = require('./auth');
const { enqueueExport, connection } = require('./queue');
const repo = require('./repositories');
const { assertExportMount } = require('./storage');
const log = require('./log');

function validateManifest(body) {
  if (!body || !Array.isArray(body.files) || body.files.length < 1 || body.files.length > config.maxManifestFiles) throw new Error('invalid files manifest');
  if (!Number.isSafeInteger(Number(body.client_id)) || Number(body.client_id) < 1) throw new Error('invalid client_id');
  if (!Number.isSafeInteger(Number(body.requester_id)) || Number(body.requester_id) < 1) throw new Error('invalid requester_id');
  if (!body.request_id || !body.dataset_key || !body.export_name) throw new Error('missing job fields');
  let bytes = 0;
  const seen = new Set();
  body.files.forEach(function (file) {
    if (!file.source_file_id || seen.has(file.source_file_id) || !file.dropbox_file_path || !file.file_name) throw new Error('invalid or duplicate file');
    seen.add(file.source_file_id);
    file.file_size = Number(file.file_size);
    if (!Number.isSafeInteger(file.file_size) || file.file_size < 0) throw new Error('invalid file_size');
    bytes += file.file_size;
    file.relative_path = relativeFromParts(file.folder_path || [], file.file_name);
  });
  if (bytes > config.maxExportBytes) throw new Error('manifest exceeds MAX_EXPORT_BYTES_PER_JOB');
}
function app() {
  const server = Fastify({ loggerInstance: log, bodyLimit: 25 * 1024 * 1024 });
  server.addContentTypeParser('application/json', { parseAs: 'string' }, function (request, body, done) {
    request.rawBody = body;
    try { done(null, JSON.parse(body)); } catch (err) { done(err); }
  });
  server.get('/health', async function () { return { ok: true, service: 'export-api' }; });
  server.get('/ready', async function (request, reply) {
    try { await db.query('SELECT 1'); await connection.ping(); return { ready: true }; }
    catch (err) { reply.code(503); return { ready: false }; }
  });
  server.post('/internal/exports/create', async function (request, reply) {
    try {
      await verifySignedRequest(request, connection);
      validateManifest(request.body);
      const manifest = request.body;
      const created = await repo.createJob(manifest, 'client-' + manifest.client_id + '/export-pending');
      if (!created.created) return reply.code(200).send({ export_id: created.job.id, status: created.job.status, duplicate: true });
      const exportId = created.job.id;
      await db.query('UPDATE export_jobs SET storage_rel_dir=$2 WHERE id=$1', [exportId, 'client-' + manifest.client_id + '/export-' + exportId]);
      await repo.insertFiles(exportId, manifest.files);
      await enqueueExport(exportId);
      log.info({ request_id: manifest.request_id, export_id: exportId, client_id: manifest.client_id }, 'export queued');
      return reply.code(202).send({ export_id: exportId, status: 'QUEUED', request_id: manifest.request_id });
    } catch (err) {
      log.warn({ err }, 'export creation rejected');
      return reply.code(400).send({ error: 'invalid_export_request' });
    }
  });
  server.post('/internal/v1/exports/:id/download-ticket', async function (request, reply) {
    try {
      await verifySignedRequest(request, connection);
      const body = request.body || {};
      const job = await repo.getJobForClient(request.params.id, Number(body.client_id));
      if (!job || !['READY','READY_WITH_WARNINGS'].includes(job.status) || new Date(job.expires_at) <= new Date()) return reply.code(404).send({ error: 'export_not_available' });
      const part = await db.query('SELECT * FROM export_parts WHERE id=$1 AND export_job_id=$2 AND status=\'READY\'', [body.part_id, job.id]);
      if (!part.rows[0]) return reply.code(404).send({ error: 'part_not_available' });
      const ticket = signDownloadTicket({ jti: randomUUID(), export_id: job.id, client_id: job.client_id, requester_id: Number(body.requester_id), part_id: part.rows[0].id });
      return { url: '/api/v1/download/' + ticket, expires_in_seconds: 900 };
    } catch (err) {
      log.warn({ err }, 'download ticket rejected');
      return reply.code(403).send({ error: 'download_forbidden' });
    }
  });
  server.get('/api/v1/download/:ticket', async function (request, reply) {
    try {
      const claims = verifyDownloadTicket(request.params.ticket);
      await assertExportMount();
      const result = await db.query('SELECT j.client_id,j.status,j.expires_at,p.relative_path,p.bytes FROM export_jobs j JOIN export_parts p ON p.export_job_id=j.id WHERE j.id=$1 AND p.id=$2 AND p.status=\'READY\'', [claims.export_id, claims.part_id]);
      const row = result.rows[0];
      if (!row || Number(row.client_id) !== Number(claims.client_id) || !['READY','READY_WITH_WARNINGS'].includes(row.status) || new Date(row.expires_at) <= new Date()) return reply.code(404).send();
      reply.header('X-Accel-Redirect', '/__protected_exports/' + row.relative_path);
      reply.header('Content-Type', 'application/zip');
      reply.header('Content-Disposition', 'attachment; filename="export-' + claims.export_id + '-part.zip"');
      reply.header('X-Content-Type-Options', 'nosniff');
      reply.header('Cache-Control', 'private, no-store');
      return reply.code(200).send();
    } catch (err) {
      return reply.code(403).send({ error: 'invalid_or_expired_download_ticket' });
    }
  });
  return server;
}
module.exports = app;
~~~

src/server.js:

~~~js
const config = require('./config');
const app = require('./app')();
async function start() {
  await app.listen({ port: config.port, host: config.apiBindHost });
}
start().catch(function (err) { require('./log').fatal({ err }, 'api startup failed'); process.exit(1); });
process.on('SIGTERM', function () { app.close().then(function () { process.exit(0); }); });
~~~

## 12. Dropbox Integration and 13. Streaming Downloads

Create a Dropbox scoped app for the dedicated export service account. Request only the scopes needed to read the existing export paths, normally files.content.read and files.metadata.read. Keep the Dropbox app key, secret, and refresh token only in /etc/export-service/export-service.env. Rotate refresh credentials during a controlled maintenance window and test with a small file before resuming large exports.

The official Dropbox Node SDK supplies DropboxAuth for OAuth refresh. The content endpoint is deliberately requested with Undici so the response is piped directly to a filesystem stream. Do not call a helper that buffers a 10 GB response into memory.

src/dropbox.js:

~~~js
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { request } = require('undici');
const { DropboxAuth } = require('dropbox');
const config = require('./config');
const log = require('./log');

const auth = new DropboxAuth({
  clientId: config.dropboxAppKey,
  clientSecret: config.dropboxAppSecret,
  refreshToken: config.dropboxRefreshToken
});
let lastWindow = 0;
let requestsInWindow = 0;

async function rateLimit() {
  const now = Date.now();
  if (now - lastWindow >= 1000) { lastWindow = now; requestsInWindow = 0; }
  if (requestsInWindow >= config.dropboxGlobalRps) {
    await new Promise(function (resolve) { setTimeout(resolve, 1000 - (now - lastWindow)); });
    return rateLimit();
  }
  requestsInWindow += 1;
}
function delay(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
function retryDelay(attempt, retryAfter) {
  if (retryAfter && Number.isFinite(Number(retryAfter))) return Number(retryAfter) * 1000;
  return Math.min(60000, 1000 * Math.pow(2, attempt) + Math.floor(Math.random() * 500));
}
async function downloadFile(file, destination) {
  const partial = destination + '.part';
  for (let attempt = 1; attempt <= config.maxRetries; attempt += 1) {
    await rateLimit();
    try {
      await fsp.rm(partial, { force: true });
      const token = await auth.getAccessToken();
      const response = await request('https://content.dropboxapi.com/2/files/download', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + token.result.access_token,
          'dropbox-api-arg': JSON.stringify({ path: file.dropbox_file_id || file.dropbox_file_path })
        },
        headersTimeout: 60000,
        bodyTimeout: 0
      });
      if (response.statusCode === 429 || response.statusCode >= 500) {
        response.body.resume();
        await delay(retryDelay(attempt, response.headers['retry-after']));
        continue;
      }
      if (response.statusCode === 409 || response.statusCode === 404) {
        response.body.resume();
        const err = new Error('Dropbox file unavailable or moved');
        err.permanent = true;
        throw err;
      }
      if (response.statusCode < 200 || response.statusCode >= 300) {
        response.body.resume();
        throw new Error('Dropbox HTTP status ' + response.statusCode);
      }
      await fsp.mkdir(path.dirname(destination), { recursive: true, mode: 0o750 });
      await pipeline(response.body, fs.createWriteStream(partial, { flags: 'w', mode: 0o640 }));
      const stat = await fsp.stat(partial);
      if (Number(stat.size) !== Number(file.file_size)) throw new Error('downloaded size mismatch');
      await fsp.rename(partial, destination);
      return { bytes: stat.size, dropboxRequestId: response.headers['x-dropbox-request-id'] || null };
    } catch (err) {
      await fsp.rm(partial, { force: true });
      if (err.permanent || attempt === config.maxRetries) throw err;
      log.warn({ export_id: file.export_job_id, file_id: file.id, attempt: attempt, err }, 'Dropbox download retry');
      await delay(retryDelay(attempt));
    }
  }
}
module.exports = { downloadFile };
~~~

Backpressure is supplied by stream.pipeline: when the filesystem write stream cannot accept more bytes, the Dropbox HTTP stream pauses. Memory is bounded to stream buffers rather than file size. A .part file is never exposed as complete; it is deleted before a full retry and renamed only after its expected size is verified.

For Dropbox 429, honor Retry-After when supplied; otherwise exponential backoff with jitter applies. Persist Dropbox request IDs in structured logs for support. 409/404 are permanent source failures unless Tornado sends refreshed metadata in a new export request.

## 14. Worker Architecture, 15. Concurrency, and 16. Disk Protection

A web request must never perform a 712 GB export. It only writes/queues a durable job. The BullMQ worker is a separate long-lived process. Its queue lock/stalled-job detection offers at-least-once delivery, therefore every worker operation checks PostgreSQL state and is idempotent.

V1 uses MAX_EXPORT_WORKERS=1, DROPBOX_CONCURRENCY=3, DROPBOX_GLOBAL_RPS=4, MAX_RETRIES=5, and MAX_PART_BYTES=50 GiB. Tune only after measuring Dropbox rate limits, disk IO, CPU, and network. Multiple tenants collectively cannot exceed the global rate limiter. Do not use an unbounded Promise.all across 2,603 files. A bounded pool launches only three runners.

Before downloading, required bytes are source total plus the current part workspace (up to MAX_PART_BYTES), 15 percent margin, and 200 GiB hard reserve. The worker refuses start if df reports less available space. Recheck capacity before each large download and before packaging; stop with INSUFFICIENT_STORAGE before the OS disk is endangered.

src/worker.js:

~~~js
const fs = require('node:fs/promises');
const path = require('node:path');
const { Worker } = require('bullmq');
const config = require('./config');
const { connection } = require('./queue');
const repo = require('./repositories');
const db = require('./db');
const { assertExportMount, createJobDirectories, verifySpace } = require('./storage');
const { jobRoot, safeJoin } = require('./paths');
const { downloadFile } = require('./dropbox');
const { packageExport } = require('./packaging');
const log = require('./log');

let stopping = false;
async function mapLimit(items, limit, mapper) {
  let next = 0;
  async function runner() {
    while (!stopping) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      await mapper(items[index]);
    }
  }
  const runners = Array.from({ length: Math.min(limit, items.length) }, runner);
  await Promise.all(runners);
}
async function processExport(queueJob) {
  const exportId = queueJob.data.exportId;
  const job = await repo.getJob(exportId);
  if (!job || ['READY','READY_WITH_WARNINGS','FAILED','CANCELLED','EXPIRED'].includes(job.status)) return;
  await assertExportMount();
  const space = await verifySpace(Number(job.total_bytes));
  if (!space.ok) {
    await repo.updateJob(exportId, 'INSUFFICIENT_STORAGE', { errorCode: 'INSUFFICIENT_STORAGE', errorMessage: 'Need ' + space.needed + ', free ' + space.free });
    return;
  }
  await repo.updateJob(exportId, 'PREPARING');
  const root = await createJobDirectories(job.client_id, exportId);
  await repo.updateJob(exportId, 'DOWNLOADING');
  const files = await repo.listPendingFiles(exportId);
  await mapLimit(files, config.dropboxConcurrency, async function (file) {
    if (stopping) return;
    const latestSpace = await verifySpace(Number(file.file_size));
    if (!latestSpace.ok) throw new Error('INSUFFICIENT_STORAGE');
    const local = safeJoin(root, 'files', file.relative_path);
    await repo.updateFile(file.id, 'DOWNLOADING', { incrementAttempt: 1 });
    try {
      const result = await downloadFile(file, local);
      await repo.updateFile(file.id, 'COMPLETED', { downloadedBytes: result.bytes, localPath: path.relative(root, local) });
      await db.query('UPDATE export_jobs SET completed_files=completed_files+1, downloaded_bytes=downloaded_bytes+$2 WHERE id=$1', [exportId, result.bytes]);
      log.info({ export_id: exportId, client_id: job.client_id, file_id: file.id, bytes: result.bytes }, 'file completed');
    } catch (err) {
      await repo.updateFile(file.id, 'FAILED', { errorCode: err.permanent ? 'DROPBOX_SOURCE_MISSING' : 'DROPBOX_DOWNLOAD_FAILED', errorMessage: err.message });
      await db.query('UPDATE export_jobs SET failed_files=failed_files+1 WHERE id=$1', [exportId]);
      if (!err.permanent) throw err;
      log.warn({ export_id: exportId, file_id: file.id, err }, 'source file unavailable');
    }
  });
  if (stopping) throw new Error('worker shutdown requested');
  await assertExportMount();
  await repo.updateJob(exportId, 'PACKAGING');
  await packageExport(job, root);
  const failures = await db.query("SELECT count(*)::int AS count FROM export_files WHERE export_job_id=$1 AND status='FAILED'", [exportId]);
  const status = failures.rows[0].count ? 'READY_WITH_WARNINGS' : 'READY';
  await db.query('UPDATE export_jobs SET status=$2, completed_at=now(), expires_at=now() + ($3 || \' hours\')::interval WHERE id=$1', [exportId, status, String(config.exportTtlHours)]);
  log.info({ export_id: exportId, client_id: job.client_id, status: status }, 'export ready');
}
const worker = new Worker('export-jobs', processExport, {
  connection: connection,
  concurrency: config.maxExportWorkers,
  lockDuration: 600000,
  stalledInterval: 120000
});
worker.on('failed', function (job, err) { log.error({ export_id: job && job.data.exportId, err }, 'queue job failed'); });
worker.on('error', function (err) { log.error({ err }, 'worker error'); });
async function shutdown() {
  stopping = true;
  await worker.close();
  await connection.quit();
  await db.end();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
~~~

At boot, run a recovery query before accepting jobs:

~~~sql
UPDATE export_files
SET status='RETRYING', error_code='WORKER_INTERRUPTED', error_message='Recovered after worker restart'
WHERE status='DOWNLOADING';

UPDATE export_jobs
SET status='QUEUED', queue_job_id=NULL
WHERE status IN ('PREPARING','DOWNLOADING','PACKAGING');
~~~

Then enqueue each QUEUED job with its export_jobs.id as BullMQ jobId. A deployment should add a small recovery script using this exact logic before starting the worker.

## 17. Directory Structure and 18. Path Traversal Protection

~~~text
/data/exports/
└── client-123/
    └── export-EXP-10001/
        ├── files/                  # temporary verified source files
        ├── parts/
        │   ├── part-001.zip
        │   └── part-002.zip
        └── logs/
~~~

Run as exportsrv; root owns configuration. Directory mode 0750 and file mode 0640 stop ordinary OS accounts from reading exports. Browser isolation is enforced again at application and Nginx layers.

Do not concatenate Dropbox paths or filenames to local paths. src/paths.js normalizes Unicode, removes separators/control characters/reserved Windows characters, rejects traversal through resolved-path containment, and uses a database-generated job root. The stored relative path is the only path Nginx later receives.

## 19. Multipart ZIP Packaging Strategy

Do not create a single 712 GB ZIP. A failed final archive is expensive, one part is hard to retry/download, and a single huge artifact concentrates disk and transfer failure risk.

V1 choice: download verified files, then sequentially create ZIP64 parts capped at 50 GiB. Keep course/chapter boundaries where the next group fits; otherwise split at a file boundary. A source file larger than the cap goes alone in one part. Store already-compressed formats (mp4, mkv, mov, mp3, zip, pdf, jpg, png) without compression; deflate text/CSV/JSON/HTML/document formats. After a part is atomically renamed and recorded READY, delete the raw files included in it to recover space.

Option A, one ZIP, is rejected. Option C, direct Dropbox-to-ZIP streaming, may reduce disk use but complicates retry, source verification, part boundaries, and crash recovery. It is a later optimization after V1 operations are stable.

src/packaging.js:

~~~js
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const archiver = require('archiver');
const db = require('./db');
const config = require('./config');
const { safeJoin } = require('./paths');

const STORE_EXTENSIONS = new Set(['.mp4','.mkv','.mov','.avi','.webm','.mp3','.aac','.zip','.gz','.7z','.pdf','.jpg','.jpeg','.png','.webp']);
function archiveOne(files, target) {
  return new Promise(function (resolve, reject) {
    const output = fs.createWriteStream(target + '.part', { mode: 0o640 });
    const archive = archiver('zip', { forceZip64: true, zlib: { level: 6 } });
    output.on('close', resolve);
    archive.on('warning', reject);
    archive.on('error', reject);
    archive.pipe(output);
    files.forEach(function (file) {
      const ext = path.extname(file.relative_path).toLowerCase();
      archive.file(file.absolute, { name: file.relative_path, store: STORE_EXTENSIONS.has(ext) });
    });
    archive.finalize();
  });
}
async function checksum(filePath) {
  const hash = crypto.createHash('sha256');
  await new Promise(function (resolve, reject) {
    const input = fs.createReadStream(filePath);
    input.on('data', function (chunk) { hash.update(chunk); });
    input.on('error', reject);
    input.on('end', resolve);
  });
  return hash.digest('hex');
}
async function packageExport(job, root) {
  const result = await db.query("SELECT * FROM export_files WHERE export_job_id=$1 AND status='COMPLETED' ORDER BY relative_path", [job.id]);
  let partNumber = 1;
  let bucket = [];
  let bucketBytes = 0;
  async function finishBucket() {
    if (!bucket.length) return;
    const rel = 'client-' + job.client_id + '/export-' + job.id + '/parts/part-' + String(partNumber).padStart(3, '0') + '.zip';
    const absolute = safeJoin(config.exportRoot, rel);
    await fsp.mkdir(path.dirname(absolute), { recursive: true, mode: 0o750 });
    await archiveOne(bucket, absolute);
    await fsp.rename(absolute + '.part', absolute);
    const stat = await fsp.stat(absolute);
    const digest = await checksum(absolute);
    await db.query('INSERT INTO export_parts (export_job_id,part_number,relative_path,bytes,checksum_sha256,status,expires_at) VALUES ($1,$2,$3,$4,$5,\'READY\',now() + ($6 || \' hours\')::interval)', [job.id, partNumber, rel, stat.size, digest, String(config.exportTtlHours)]);
    for (const file of bucket) {
      await db.query("UPDATE export_files SET status='PACKAGED' WHERE id=$1", [file.id]);
      await fsp.rm(file.absolute, { force: true });
    }
    partNumber += 1; bucket = []; bucketBytes = 0;
  }
  for (const row of result.rows) {
    const absolute = safeJoin(root, 'files', row.relative_path);
    const item = Object.assign({}, row, { absolute: absolute });
    if (bucket.length && bucketBytes + Number(item.file_size) > config.maxPartBytes) await finishBucket();
    bucket.push(item); bucketBytes += Number(item.file_size);
    if (Number(item.file_size) >= config.maxPartBytes) await finishBucket();
  }
  await finishBucket();
}
module.exports = { packageExport };
~~~

## 20. Secure Download Architecture, 21. Nginx, 22. Exact Download Flow, and 23. Resume

Browser download requests go through Tornado first. Tornado must authenticate the current admin and revalidate client/export/part ownership; it calls the internal ticket endpoint using the same signed server-to-server scheme. Node issues a 15-minute ticket. The browser requests that URL. Node verifies the ticket and database state, then returns only X-Accel-Redirect. Nginx serves disk bytes; Node is not held open for a 100 GB transfer.

Install Nginx and Certbot:

~~~bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo mkdir -p /etc/nginx/tls
sudoedit /etc/nginx/sites-available/export-service
sudo ln -s /etc/nginx/sites-available/export-service /etc/nginx/sites-enabled/export-service
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d exports.example.com
~~~

/etc/nginx/sites-available/export-service:

~~~nginx
server {
    listen 80;
    server_name exports.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name exports.example.com;

    ssl_certificate /etc/letsencrypt/live/exports.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/exports.example.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_timeout 1d;
    ssl_session_cache shared:TLS:10m;

    server_tokens off;
    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options DENY always;
    add_header Referrer-Policy no-referrer always;
    add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    access_log /var/log/nginx/export-access.log combined;
    error_log /var/log/nginx/export-error.log warn;
    client_max_body_size 25m;
    sendfile on;
    tcp_nopush on;
    aio threads;
    proxy_read_timeout 70s;
    proxy_send_timeout 70s;

    location /internal/ {
        allow <TORNADO_PRIVATE_IP_OR_VPN_CIDR>;
        allow 127.0.0.1;
        deny all;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Request-Id $request_id;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Request-Id $request_id;
        proxy_read_timeout 70s;
    }

    location /__protected_exports/ {
        internal;
        alias /data/exports/;
        disable_symlinks on from=/data/exports;
        sendfile on;
        aio threads;
        tcp_nopush on;
        types { application/zip zip; }
        default_type application/octet-stream;
        add_header Accept-Ranges bytes always;
        add_header Cache-Control "private, no-store" always;
    }

    location = /health {
        proxy_pass http://127.0.0.1:3000/health;
    }
}
~~~

The internal directive makes direct requests to /__protected_exports/ return 404; it is reachable only by Nginx's internal redirect after Node authorization. Never add a public location alias for /data/exports.

For the Ubuntu LVM layout, the alias is intentionally /data/exports/ and needs no change: it resolves to data-lv because /data is the data-lv mount. It must never be changed to a public location such as location /exports/ or autoindex on. Verify the Nginx worker account can traverse the protected tree but cannot write it:

~~~bash
namei -l /data/exports
sudo -u www-data test -x /data && echo 'www-data can traverse /data'
sudo -u www-data test -w /data/exports && echo 'ERROR: Nginx must not be writable' || true
sudo nginx -t
sudo systemctl reload nginx
~~~

The export-download group/setgid directory configuration earlier gives Nginx read access to generated ZIP parts. Application authorization remains mandatory: filesystem group access alone never creates an HTTP route, and the internal Nginx location still rejects direct public requests.

Concrete example for export EXP-10001, client 123, part path /data/exports/client-123/export-EXP-10001/parts/part-001.zip:

1. Admin clicks Download in Angular.
2. Browser sends its normal authenticated request to Tornado, not to disk/Nginx.
3. Tornado verifies session, admin role, client 123, export ID, and desired part against its own authorized context.
4. Tornado sends signed server-to-server ticket request carrying client_id 123, requester_id, export ID, and part ID.
5. Export API confirms export_jobs.client_id=123, job is READY/READY_WITH_WARNINGS, part belongs to job, and expires_at is future.
6. It returns a 15-minute signed URL such as /api/v1/download/<JWT>.
7. Browser requests it through Nginx; Nginx proxies only this authorization request to Node.
8. Node verifies JWT signature/expiry and rechecks PostgreSQL ownership/status/part expiry.
9. Node sends X-Accel-Redirect: /__protected_exports/client-123/export-EXP-10001/parts/part-001.zip plus Content-Disposition.
10. Nginx resolves its internal alias and transfers file bytes directly from disk to browser. Node is no longer in the data path.
11. Nginx access logs the request/status/bytes; Node logs ticket authorization with export/client/part IDs, never the whole ticket.
12. A paused browser connection just remains a normal Nginx client connection subject to network timeout policy.
13. If interrupted, the browser reuses HTTP Range with a still-valid ticket; Nginx returns 206 Partial Content. If the 15-minute ticket expired, Angular obtains a new ticket through Tornado.
14. Cleanup never deletes READY data before expires_at; a request after expiry gets no ticket.

Range verification:

~~~bash
curl -I -H "Authorization: Bearer <test-browser-flow-token-not-an-internal-secret>" https://exports.example.com/api/v1/download/<valid-ticket>
curl -i -H "Range: bytes=0-1023" https://exports.example.com/api/v1/download/<valid-ticket>
~~~

Expect Accept-Ranges: bytes, status 206 for the second request, Content-Range, and exactly 1024 response bytes. Test with a new ticket if the first test consumes significant time.

## 24. Cleanup

READY exports expire after EXPORT_TTL_HOURS (48 by default). Cleanup transitions a job to EXPIRED, calculates the target only from its stored client_id/export id, verifies resolved containment under EXPORT_ROOT, removes it, then records part deletion. It must never accept a path from an HTTP request.

src/cleanup.js:

~~~js
const fs = require('node:fs/promises');
const db = require('./db');
const config = require('./config');
const { jobRoot } = require('./paths');
const { assertExportMount } = require('./storage');
const log = require('./log');
async function run() {
  await assertExportMount();
  const jobs = await db.query("SELECT id,client_id FROM export_jobs WHERE status IN ('READY','READY_WITH_WARNINGS','EXPIRED') AND expires_at < now() ORDER BY expires_at LIMIT 20");
  for (const job of jobs.rows) {
    try {
      await db.query("UPDATE export_jobs SET status='EXPIRED' WHERE id=$1 AND status IN ('READY','READY_WITH_WARNINGS')", [job.id]);
      const root = jobRoot(job.client_id, job.id);
      const resolvedRoot = require('node:path').resolve(root);
      const resolvedBase = require('node:path').resolve(config.exportRoot) + require('node:path').sep;
      if (!resolvedRoot.startsWith(resolvedBase)) throw new Error('cleanup path containment failed');
      await fs.rm(resolvedRoot, { recursive: true, force: true, maxRetries: 3, retryDelay: 1000 });
      await db.query("UPDATE export_parts SET status='DELETED', deleted_at=now() WHERE export_job_id=$1 AND status <> 'DELETED'", [job.id]);
      log.info({ export_id: job.id, client_id: job.client_id }, 'expired export removed');
    } catch (err) {
      log.error({ export_id: job.id, client_id: job.client_id, err }, 'cleanup failed');
    }
  }
  await db.end();
}
run().catch(function (err) { log.fatal({ err }, 'cleanup fatal'); process.exit(1); });
~~~

Use systemd timer rather than cron so failures are visible in journalctl.

## 25. Process Management

Use systemd rather than PM2: it integrates with Ubuntu startup, least-privilege accounts, log journaling, restart policies, and dependency order.

systemd/export-api.service:

~~~ini
[Unit]
Description=In-House Export API
After=network-online.target postgresql.service redis-server.service
Wants=network-online.target
RequiresMountsFor=/data/exports

[Service]
Type=simple
User=exportsrv
Group=exportsrv
WorkingDirectory=/opt/export-service
EnvironmentFile=/etc/export-service/export-service.env
ExecStart=/usr/bin/node /opt/export-service/src/server.js
Restart=on-failure
RestartSec=5
TimeoutStopSec=60
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/data/exports /var/log/export-service
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
~~~

systemd/export-worker.service:

~~~ini
[Unit]
Description=In-House Export Worker
After=network-online.target postgresql.service redis-server.service export-api.service
Wants=network-online.target
RequiresMountsFor=/data/exports

[Service]
Type=simple
User=exportsrv
Group=exportsrv
WorkingDirectory=/opt/export-service
EnvironmentFile=/etc/export-service/export-service.env
ExecStart=/usr/bin/node /opt/export-service/src/worker.js
Restart=always
RestartSec=10
TimeoutStopSec=180
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/data/exports /var/log/export-service
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
~~~

systemd/export-cleanup.service:

~~~ini
[Unit]
Description=In-House Export Cleanup
After=postgresql.service
RequiresMountsFor=/data/exports

[Service]
Type=oneshot
User=exportsrv
Group=exportsrv
WorkingDirectory=/opt/export-service
EnvironmentFile=/etc/export-service/export-service.env
ExecStart=/usr/bin/node /opt/export-service/src/cleanup.js
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/data/exports /var/log/export-service
~~~

systemd/export-cleanup.timer:

~~~ini
[Unit]
Description=Run export cleanup every hour

[Timer]
OnCalendar=hourly
Persistent=true
RandomizedDelaySec=5m

[Install]
WantedBy=timers.target
~~~

Install/start:

~~~bash
sudo cp systemd/*.service systemd/*.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now export-api export-worker export-cleanup.timer
sudo systemctl status export-api export-worker export-cleanup.timer
journalctl -u export-worker -f
~~~

SIGTERM makes BullMQ stop taking new jobs and waits up to 180 seconds. The next worker recovers incomplete state from PostgreSQL. Do not use kill -9 except when the host itself is unrecoverable.

## 26. Logging

Use JSON/Pino logs and include request_id, export_id, client_id, course_id, source_file_id, part number, state, byte count, duration, and Dropbox request ID. Do not log Authorization headers, HMACs, JWTs, Dropbox access/refresh tokens, database URLs, or pre-signed-style URLs.

Useful operations:

~~~bash
journalctl -u export-api --since "1 hour ago"
journalctl -u export-worker -f
sudo tail -f /var/log/nginx/export-access.log /var/log/nginx/export-error.log
sudo -u postgres psql -d export_service -c "select status,count(*) from export_jobs group by status;"
~~~

## 27. Monitoring

Health answers process liveness: GET /health returns 200 when the API process can reply. Readiness answers dependency usability: GET /ready verifies PostgreSQL and Redis and returns 503 otherwise. Put readiness behind internal monitoring if it reveals topology.

Minimum checks:

~~~bash
free -h
df -h /data/exports
df -i /data/exports
iostat -xz 1
vmstat 1
sudo ss -lntp
redis-cli -a '<secret>' info memory
redis-cli -a '<secret>' info persistence
sudo -u postgres psql -d export_service -c "select now(), count(*) filter (where status='FAILED') as failed, count(*) filter (where status in ('QUEUED','PREPARING','DOWNLOADING','PACKAGING')) as active from export_jobs;"
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3000/ready
~~~

Alert on free disk below required reserve, inode usage above 80 percent, worker unavailable, queue depth growing, failed job rate, 429 rate, sustained disk IO wait, PostgreSQL connection saturation, Redis memory pressure, and export duration/throughput outside expected ranges. Add node_exporter, postgres_exporter, redis_exporter, and Prometheus/Grafana when the pilot becomes production-critical.

## 28. Security Checklist

- SSH: key-only, root disabled, test access before enforcing changes.
- Network: UFW permits 22/80/443 only; PostgreSQL, Redis, and Node are loopback-only.
- Internal endpoint: private network/VPN plus Nginx allow-list plus bearer/HMAC/timestamp/nonce validation.
- TLS: use a valid certificate, TLS 1.2/1.3, automatic renewal test.
- Secrets: root-managed environment file, no source control, rotation runbook, redacted logs.
- DB: separate export_service database/user; no Tornado DB credentials or network route required.
- Redis: protected mode, local binding, password, persistence, no public port.
- Filesystem: separate export disk, exportsrv ownership, root configuration, no public aliases.
- Tenant isolation: client_id/requester_id are immutable job attributes supplied only by signed Tornado requests; all ticket/download queries filter client ownership.
- Paths: safe component sanitizer and resolved containment before every filesystem operation.
- Downloads: short-lived JWTs, recheck job/part expiry, Nginx internal location, no permanent public URL.
- Dependencies: npm ci from lockfile; run npm audit; patch OS/Node on a maintenance schedule.
- Backups: encrypted/off-host database/config backups; test restoration.
- Auditing: retain structured logs according to organization policy without secrets.

## 29. Backup and Disaster Recovery

Back up PostgreSQL daily and test restore. Export ZIPs are temporary and ordinarily should not be backed up; protecting them like permanent data greatly increases cost. Back up Nginx/systemd configuration, source revision/lockfile, encrypted secret manager records, and disk/mount configuration.

~~~bash
sudo -u postgres pg_dump -Fc export_service > /var/backups/export_service-$(date +%F).dump
sudo -u postgres createdb export_service_restore_test
sudo -u postgres pg_restore -d export_service_restore_test /var/backups/export_service-YYYY-MM-DD.dump
~~~

Keep the dump directory protected and replicate it off-host using the organization-approved encrypted backup system. Redis is recoverable cache/queue coordination: preserve AOF, but requeue durable PostgreSQL nonterminal jobs after Redis loss.

If the server dies during a 712 GB export, provision replacement storage/server, restore PostgreSQL/configuration, install the app, and requeue QUEUED/nonterminal jobs. Verified completed raw files may be reused only if the export disk survived and their size/path verification passes; otherwise redownload. Never mark an incomplete .part as valid.

## 30. Test Plan

Run all tests in a nonproduction client namespace first.

1. One small Dropbox file: submit manifest; expect QUEUED, READY, one part, exact checksum.
2. Ten files: verify folder hierarchy and filenames after ZIP extraction.
3. One hundred files: confirm bounded worker concurrency and no event-loop memory growth.
4. Five to ten GB: monitor RSS, disk, throughput; Node RSS must not approach source size.
5. One hundred GB plus: verify disk calculation, multipart boundaries, and restart recovery.
6. Dropbox network failure: block outbound Dropbox briefly; expect RETRYING/backoff then recovery.
7. Dropbox 429: use a controlled test/stub or temporarily low rate; expect Retry-After/backoff and no request storm.
8. Kill worker: sudo systemctl kill -s SIGKILL export-worker during a download; restart; expect .part removal and RETRYING.
9. Reboot: sudo reboot during a queued/in-progress test; expect systemd services restart and durable recovery.
10. Disk space: set a temporary high DISK_RESERVE_BYTES or fill a disposable test volume; expect INSUFFICIENT_STORAGE before download.
11. Unauthorized tenant: ask Tornado for client B export as client A; expect its authorization rejection; direct internal request from browser IP gets 403.
12. Expiry: set short TTL in test; run cleanup; ticket and download must return unavailable after deletion.
13. Resume: interrupt curl then request a valid new ticket and use curl -C -; expect 206 and final checksum.
14. Traversal: send folder_path containing .., slash, backslash, and NUL-equivalent; expect 400 and no outside file creation.

Commands for archive verification:

~~~bash
unzip -l /data/exports/client-123/export-<id>/parts/part-001.zip
sha256sum /data/exports/client-123/export-<id>/parts/part-001.zip
curl -L -C - -o test-part.zip 'https://exports.example.com/api/v1/download/<valid-ticket>'
~~~

## 31. Production Deployment Checklist

1. Provision Ubuntu server and out-of-band recovery.
2. Attach and verify the dedicated export volume.
3. Configure DNS for exports.example.com.
4. Update Ubuntu and set timezone/hostname.
5. Create exportadmin and exportsrv accounts.
6. Install/test SSH key access.
7. Harden SSH without closing the tested session.
8. Configure UFW and fail2ban.
9. Install Node LTS.
10. Install PostgreSQL and Redis.
11. Restrict PostgreSQL/Redis to localhost.
12. Create export_service database and export_app user.
13. Mount /data/exports and set permissions.
14. Create and store Dropbox service credentials.
15. Generate internal bearer/HMAC/JWT secrets.
16. Clone the application as exportsrv.
17. Run npm ci --omit=dev.
18. Create root-managed environment file.
19. Run the independent export-service migration.
20. Install API/worker/cleanup systemd units.
21. Start and inspect API, worker, Redis, PostgreSQL services.
22. Configure Nginx internal/public locations.
23. Obtain/test TLS certificate renewal.
24. Test /health and /ready locally and through expected monitoring route.
25. Submit a one-file signed manifest from a controlled Tornado environment.
26. Verify Dropbox stream, database rows, and ZIP part.
27. Verify secure ticket/X-Accel download path.
28. Verify HTTP Range/resume.
29. Verify expiry/cleanup and recovery after worker restart.
30. Establish alerting, backup, restore test, and on-call ownership before go-live.

# Decisions / Assumptions

1. No Tornado files, routes, templates, database tables, or migrations are changed by this runbook.
2. Repository inspection found a process-local Tornado demo export handler rather than the described deployed Tornado-to-Node request contract. The Content Page defines the contract that must be confirmed with the Tornado team before deployment.
3. Tornado remains the sole browser-facing authentication and authorization authority; the Export Server trusts only signed, private server-to-server Tornado requests.
4. The export service has a separate PostgreSQL database and does not have access to the Tornado database.
5. A canonical files array is used because nested object keys cannot safely represent duplicate course/file names. folder_path preserves the required hierarchy.
6. V1 permits one active large export per client and one large export worker globally. Increase only after disk/network/Dropbox measurements.
7. V1 uses complete-file retry, not intra-file byte-range recovery from Dropbox. Browser downloads do support HTTP Range through Nginx.
8. V1 uses 50 GiB ZIP64 multipart parts and 48-hour retention; both are environment settings to validate with stakeholders.
9. Dropbox credentials are for a dedicated service account/app with read-only scopes sufficient for the existing shared Dropbox paths.
10. The server has a dedicated, monitored local export volume. In-house storage avoids object-storage charges but requires the organization to own hardware redundancy, backups for metadata, physical/network reliability, monitoring, and capacity expansion.
11. The in-house versus AWS/DigitalOcean choice does not change the application’s trust boundary, state machine, streaming, or authorization design. It changes operational responsibility: cloud block volumes/object storage improve durability/expansion but add cost and vendor setup; in-house storage demands RAID, spare hardware, off-host backups, bandwidth, and an outage plan.
12. Replace all example domains, IPs, secrets, and credential placeholders before deployment.
