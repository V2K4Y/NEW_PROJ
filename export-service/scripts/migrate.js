import fs from 'node:fs/promises';
import { createDb } from '../src/db.js';
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must reference the independent export database');
const db = createDb({ databaseUrl });
try {
  // Operator invokes once on a new database; never run implicitly on API startup.
  await db.query(await fs.readFile(new URL('../migrations/001_initial.sql', import.meta.url), 'utf8'));
  console.log('Export database migration 001 applied');
} finally { await db.end(); }
