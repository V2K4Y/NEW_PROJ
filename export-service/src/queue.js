import Redis from 'ioredis';
import { Queue } from 'bullmq';
export const QUEUE = 'content-exports';
export function createRedis(config, worker = false) {
  return new Redis(config.redisUrl, { maxRetriesPerRequest: worker ? null : 1,
    connectTimeout: 5000, enableReadyCheck: true });
}
export function createQueue(redis) { return new Queue(QUEUE, { connection: redis }); }
export async function enqueue(queue, id) {
  // PostgreSQL queued state is the durable outbox. Redis can be rebuilt from it.
  const existing = await queue.getJob(id);
  if (existing && ['failed', 'completed'].includes(await existing.getState())) await existing.remove();
  await queue.add('export', { id }, { jobId: id, attempts: 4,
    backoff: { type: 'exponential', delay: 10000 }, removeOnComplete: 1000, removeOnFail: 1000 });
}
export async function recoverQueue(db, queue) {
  let cursor = '00000000-0000-0000-0000-000000000000';
  while (true) {
    const { rows } = await db.query("SELECT id FROM export_jobs WHERE status IN ('queued','downloading','packaging') AND id>$1 ORDER BY id LIMIT 500", [cursor]);
    if (!rows.length) return;
    for (const job of rows) await enqueue(queue, job.id);
    cursor = rows.at(-1).id;
  }
}
