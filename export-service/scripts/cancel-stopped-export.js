// Close one abandoned export after the worker has stopped, preserving its files
// and history for normal expiry cleanup. Requires export.env via node --env-file.
import { spawnSync } from 'node:child_process';
import { loadConfig } from '../src/config.js';
import { createDb } from '../src/db.js';
import { UUID } from '../src/auth.js';

const [id, clientArg] = process.argv.slice(2);
const clientId = Number(clientArg);
if (!UUID.test(id || '') || !Number.isSafeInteger(clientId) || clientId < 0) {
  throw new Error('Usage: cancel-stopped-export.js JOB_UUID CLIENT_ID');
}
const worker = spawnSync('systemctl', ['is-active', 'export-worker.service'], { encoding: 'utf8' });
if (worker.status === 0 || worker.stdout?.trim() === 'activating' || worker.stdout?.trim() === 'deactivating') {
  throw new Error('Wait until export-worker.service is fully stopped');
}
const db = createDb(loadConfig());
const connection = await db.connect();
try {
  await connection.query('BEGIN');
  const { rows } = await connection.query(`SELECT id,dataset_key,status FROM export_jobs
    WHERE id=$1 AND client_id=$2 FOR UPDATE`, [id, clientId]);
  const job = rows[0];
  if (!job || job.dataset_key !== 'video_courses') throw new Error('Expected video course job not found');
  if (!['queued', 'downloading', 'packaging'].includes(job.status)) {
    throw new Error('Job is not an active worker job: ' + job.status);
  }
  await connection.query(`UPDATE export_jobs SET status='failed',error_code='operator_cancelled',
    updated_at=now() WHERE id=$1`, [id]);
  await connection.query('COMMIT');
  console.log(`CLOSED ${id} client=${clientId} previous_status=${job.status}`);
} catch (error) {
  await connection.query('ROLLBACK');
  throw error;
} finally {
  connection.release();
  await db.end();
}
