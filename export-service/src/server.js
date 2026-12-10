import { loadConfig } from './config.js';
import { createLog } from './log.js';
import { createDb } from './db.js';
import { createRedis, createQueue } from './queue.js';
import { Repositories } from './repositories.js';
import { buildApp } from './app.js';
import { releaseContract } from './release.js';
process.umask(0o027);
const config = loadConfig(), log = createLog(config), db = createDb(config), redis = createRedis(config), queue = createQueue(redis);
redis.on('error', () => log.error({ code: 'redis_unavailable' }, 'Redis unavailable'));
const app = buildApp({ config, log, db, redis, queue, repo: new Repositories(db, config, redis) });
await app.listen({ host: config.host, port: config.port });
log.info({ event: 'service_started', component: 'api', ...releaseContract() }, 'Export API ready to accept requests');
let shuttingDown = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  await app.close(); await queue.close(); await redis.quit(); await db.end();
});
