import fs from 'node:fs/promises';
import { loadConfig } from './config.js';
import { createDb } from './db.js';
import { createLog } from './log.js';
import { verifyMount } from './storage.js';
import { jobRelative, resolveWithin, assertNoSymlinks } from './paths.js';
import { cleanupManifests } from './manifests.js';
export async function cleanup(config, db, log) {
  await verifyMount(config);
  const { rows } = await db.query('SELECT id,client_id FROM export_jobs WHERE expires_at<=now() AND cleanup_at IS NULL ORDER BY expires_at LIMIT 100');
  for (const job of rows) {
    const lock = await db.connect();
    let locked = false;
    try {
      locked = (await lock.query('SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS locked', ['export-job:' + job.id])).rows[0].locked;
      if (!locked) continue;
      const fresh = (await db.query('SELECT expires_at FROM export_jobs WHERE id=$1', [job.id])).rows[0];
      if (!fresh || new Date(fresh.expires_at) > new Date()) continue;
      await verifyMount(config);
      await db.query("UPDATE export_jobs SET status='expired',updated_at=now() WHERE id=$1", [job.id]);
      await db.query("UPDATE export_parts SET status='expired' WHERE export_id=$1", [job.id]);
      const relative = jobRelative(Number(job.client_id), job.id);
      const directory = resolveWithin(config.root, relative);
      try { await assertNoSymlinks(config.root, relative); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      // Target is generated from DB tenant/id, contained in verified mount, and protected by worker lock.
      await fs.rm(directory, { recursive: true, force: true });
      await db.query('UPDATE export_files SET artifact=NULL,local_path=NULL WHERE export_id=$1', [job.id]);
      await db.query('DELETE FROM export_chunks WHERE export_id=$1', [job.id]);
      await db.query('UPDATE export_jobs SET cleanup_at=now() WHERE id=$1', [job.id]);
      log.info({ exportId: job.id }, 'Expired export removed');
    } finally {
      if (locked) await lock.query('SELECT pg_advisory_unlock(hashtextextended($1,0))', ['export-job:' + job.id]);
      lock.release();
    }
  }
  await cleanupManifests(config, db, log);
}
async function start() {
  process.umask(0o027);
  const config = loadConfig(), db = createDb(config), log = createLog(config);
  try { await cleanup(config, db, log); } finally { await db.end(); }
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) await start();
