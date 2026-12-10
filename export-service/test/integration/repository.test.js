import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import pg from 'pg';
import { Repositories } from '../../src/repositories.js';
const databaseUrl = process.env.EXPORT_TEST_DATABASE_URL;
test('real PostgreSQL: migration, duplicate tabs, request/chunk idempotency, ownership and expiry',
  { skip: !databaseUrl ? 'Set EXPORT_TEST_DATABASE_URL to a disposable database ending in _export_test' : false }, async () => {
  if (!new URL(databaseUrl).pathname.endsWith('_export_test')) throw new Error('Refusing a non-test database');
  const schema = 'export_test_' + randomUUID().replaceAll('-', '');
  const admin = new pg.Pool({ connectionString: databaseUrl });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const db = new pg.Pool({ connectionString: databaseUrl, options: `-c search_path=${schema}`, max: 5 });
  const config = { maxFiles: 1000, maxSourceBytes: 10485760, artifactLimit: 131072, ttlHours: 72 };
  const repo = new Repositories(db, config), requestId = randomUUID();
  const context = { client_id: 123, requester_id: 456, requester_name: 'Test Admin', requester_access_level: 5 };
  const manifest = { ...context, request_id: requestId, requested_at: new Date().toISOString(),
    dataset_key: 'users', dataset_label: 'Users', files: [] };
  try {
    await db.query(await fs.readFile(new URL('../../migrations/001_initial.sql', import.meta.url), 'utf8'));
    const responses = await Promise.all([repo.create(manifest, requestId), repo.create(manifest, requestId)]);
    const first = responses[0];
    assert.equal(responses[1].job.id, first.job.id);
    assert.equal(first.created, true);
    assert.equal((await repo.create(manifest, requestId)).job.id, first.job.id);
    const duplicateId = randomUUID();
    assert.equal((await repo.create({ ...manifest, request_id: duplicateId }, duplicateId)).created, false);
    const jobs = (await db.query('SELECT count(*) FROM export_jobs')).rows[0]; assert.equal(Number(jobs.count), 1);
    const competing = await Promise.all([randomUUID(), randomUUID()].map(otherId =>
      repo.create({ ...manifest, client_id: 124, request_id: otherId }, otherId)));
    assert.equal(competing.filter(result => result.created).length, 1);
    const chunk = { ...context, sequence: 0, artifact_b64: Buffer.from('{"id":1}\n').toString('base64') };
    const raw = Buffer.from(JSON.stringify(chunk));
    await repo.chunk(first.job.id, chunk, requestId, raw);
    await repo.chunk(first.job.id, chunk, requestId, raw);
    await assert.rejects(repo.chunk(first.job.id, chunk, requestId, Buffer.from('{}')), { code: 'chunk_conflict' });
    await assert.rejects(repo.chunk(first.job.id, { ...chunk, client_id: 999 }, requestId, raw), { code: 'not_found' });
    await repo.finalize(first.job.id, { ...context, chunk_count: 1 }, requestId);
    await repo.finalize(first.job.id, { ...context, chunk_count: 1 }, requestId);
    const partId = randomUUID();
    await db.query(`UPDATE export_jobs SET status='completed' WHERE id=$1`, [first.job.id]);
    await db.query(`INSERT INTO export_parts(id,export_id,client_id,part_number,status,filename,relative_path,expires_at)
      VALUES($1,$2,123,1,'ready','part.zip','123/part.zip',now()+interval '1 hour')`, [partId, first.job.id]);
    assert.equal((await repo.authorizedPart(123, first.job.id, partId)).id, partId);
    await assert.rejects(repo.authorizedPart(999, first.job.id, partId), { code: 'part_unavailable' });
    await db.query("UPDATE export_parts SET expires_at=now()-interval '1 second' WHERE id=$1", [partId]);
    await assert.rejects(repo.authorizedPart(123, first.job.id, partId), { code: 'part_unavailable' });
    assert.equal((await repo.status(999)).previous_exports.length, 0);
  } finally {
    await db.end(); await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end();
  }
});
