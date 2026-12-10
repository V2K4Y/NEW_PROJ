// Permanently remove failed export job directories and their database rows.
// The API and worker must be stopped before this operator command runs.
import fs from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { loadConfig } from '../src/config.js';
import { createDb } from '../src/db.js';
import { verifyMount } from '../src/storage.js';
import { jobRelative, resolveWithin, assertNoSymlinks } from '../src/paths.js';
import { manifestRelative } from '../src/manifests.js';

for (const unit of ['export-api.service', 'export-worker.service']) {
  const state = spawnSync('systemctl', ['is-active', unit], { encoding: 'utf8' }).stdout?.trim();
  if (['active', 'activating', 'deactivating', 'reloading'].includes(state)) {
    throw new Error(`${unit} must be fully stopped; current state=${state}`);
  }
}

const config = loadConfig();
const db = createDb(config);
let removed = 0;
try {
  await verifyMount(config);
  const jobs = (await db.query(`SELECT id,client_id,request_id FROM export_jobs
    WHERE status='failed' ORDER BY created_at,id`)).rows;
  console.log(`FAILED_EXPORTS=${jobs.length}`);
  for (const job of jobs) {
    const lock = await db.connect();
    let locked = false;
    try {
      locked = (await lock.query(
        'SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS locked',
        ['export-job:' + job.id])).rows[0].locked;
      if (!locked) throw new Error(`Could not lock failed export ${job.id}`);
      await lock.query('BEGIN');
      const current = (await lock.query(`SELECT id,client_id,request_id FROM export_jobs
        WHERE id=$1 AND status='failed' FOR UPDATE`, [job.id])).rows[0];
      if (!current) { await lock.query('ROLLBACK'); continue; }
      const relative = jobRelative(Number(current.client_id), current.id);
      const directory = resolveWithin(config.root, relative);
      try { await assertNoSymlinks(config.root, relative); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
      await fs.rm(directory, { recursive: true, force: true });
      const receipt = (await lock.query(`SELECT sha256 FROM export_chunks
        WHERE export_id=$1 AND sequence=0`, [current.id])).rows[0];
      if (receipt) {
        const manifest = manifestRelative(current.request_id, receipt.sha256);
        try { await assertNoSymlinks(config.root, manifest); }
        catch (error) { if (error.code !== 'ENOENT') throw error; }
        await fs.rm(resolveWithin(config.root, manifest), { force: true });
      }
      await lock.query("DELETE FROM export_jobs WHERE id=$1 AND status='failed'", [current.id]);
      await lock.query('COMMIT');
      removed += 1;
      console.log(`REMOVED ${current.id} client=${current.client_id}`);
    } catch (error) {
      await lock.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      if (locked) await lock.query(
        'SELECT pg_advisory_unlock(hashtextextended($1,0))',
        ['export-job:' + job.id]).catch(() => {});
      lock.release();
    }
  }
  console.log(`REMOVED_FAILED_EXPORTS=${removed}`);
} finally {
  await db.end();
}
