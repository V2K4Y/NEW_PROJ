import { loadConfig } from '../src/config.js';
import { createDb } from '../src/db.js';
import { createRedis } from '../src/queue.js';
import { UUID } from '../src/auth.js';
import { Repositories } from '../src/repositories.js';
import fs from 'node:fs/promises';
import { manifestRelative } from '../src/manifests.js';
import { resolveWithin } from '../src/paths.js';
const id = process.argv[2];
if (id && !UUID.test(id)) throw new Error('Supply a valid job UUID or no argument');
const config = loadConfig(), db = createDb(config), redis = createRedis(config);
const repo = new Repositories(db, config, redis);
try {
  const { rows } = await db.query(`SELECT id,request_id,client_id,dataset_key,status,chunk_count,file_count,
    downloaded_count,failed_count,total_bytes,downloaded_bytes,attempts,created_at,updated_at,
    completed_at,expires_at,error_code FROM export_jobs
    WHERE ${id ? 'id=$1' : "status IN ('manifest_building','queued','downloading','packaging')"}
    ORDER BY created_at`, id ? [id] : []);
  for (const job of rows) {
    const files = await db.query(`SELECT status,error_code,count(*) AS entries,coalesce(sum(file_size),0) AS bytes
      FROM export_files WHERE export_id=$1 GROUP BY status,error_code`, [job.id]);
    const parts = await db.query(`SELECT id,part_number,status,size_bytes,expires_at
      FROM export_parts WHERE export_id=$1 ORDER BY part_number`, [job.id]);
    let telemetry = null;
    try { telemetry = JSON.parse(await redis.get(`export-progress:${job.id}`) || 'null'); } catch {}
    const progress = await repo.serialize(job);
    let manifest = null;
    const receipt = (await db.query('SELECT sha256 FROM export_chunks WHERE export_id=$1 AND sequence=0', [job.id])).rows[0];
    if (receipt) {
      const filename = resolveWithin(config.root, manifestRelative(job.request_id, receipt.sha256));
      try { const stat = await fs.stat(filename); manifest = { filename, sha256: receipt.sha256, bytes: stat.size }; }
      catch (error) { if (error.code !== 'ENOENT') throw error; manifest = { filename, available: false }; }
    }
    console.log(JSON.stringify({ job, progress_percent: progress.progress_percent,
      estimated_remaining_seconds: progress.estimated_remaining_seconds,
      files: files.rows, parts: parts.rows, telemetry, manifest }, null, 2));
  }
  if (!rows.length) console.log('No matching export jobs. Tornado preparation is local until upload acceptance.');
} finally { await redis.quit(); await db.end(); }
