import pg from 'pg';
export function createDb(config) {
  // This URL must identify the independent export database only.
  return new pg.Pool({ connectionString: config.databaseUrl, max: 10,
    connectionTimeoutMillis: 5000, statement_timeout: 30000, idleTimeoutMillis: 30000 });
}
export async function transaction(db, fn) {
  const connection = await db.connect();
  try {
    await connection.query('BEGIN');
    const result = await fn(connection);
    await connection.query('COMMIT');
    return result;
  } catch (error) {
    await connection.query('ROLLBACK');
    throw error;
  } finally { connection.release(); }
}
