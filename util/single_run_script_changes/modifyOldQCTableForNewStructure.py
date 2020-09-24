import os
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
    print('>> Aggregated data of wl_clients')
    
    batch_size = 1000
    for wl_idx in range(0, len(wl_clients), batch_size):
        curr_batch_wl_clients = wl_clients[wl_idx : wl_idx + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                for wlc in curr_batch_wl_clients:
                    table_name = 'eg_%s_question_quality_check_tracking' % wlc['id']
                    q = 'ALTER TABLE %s RENAME COLUMN qc_status TO status;' % table_name
                    await connection.execute(q)
                    q = 'ALTER TABLE %s RENAME COLUMN qc_comment TO qc_review_fail_comment;' % table_name
                    await connection.execute(q)
                    q = 'ALTER TABLE %s RENAME COLUMN qc_screenshots TO qc_review_fail_screenshots;' % table_name
                    await connection.execute(q)
                    q = 'ALTER TABLE %s RENAME COLUMN qc_review_comment TO passed_qc_review_fail_comment;' % table_name
                    await connection.execute(q)
                    q = 'ALTER TABLE %s RENAME COLUMN qc_review_screenshots TO passed_qc_review_fail_screenshots;' % table_name
                    await connection.execute(q)
                    q = '''
                        ALTER TABLE %s
                        ADD COLUMN passed_qc_review_fail_user_id INTEGER,
                        ADD COlUMN passed_qc_review_fail_date TIMESTAMP WITH TIME ZONE,
                        ADD FOREIGN KEY (passed_qc_review_fail_user_id) REFERENCES eg_%s_users(ID);
                        ''' % (table_name, wlc['id'])
                    await connection.execute(q)
                    q = 'SELECT ID, qc_proof_reading_user_id, qc_proof_reading_date::TIMESTAMP WITHOUT TIME ZONE FROM %s WHERE status AND qc_proof_reading_user_id IS NOT NULL;' % table_name
                    res = await connection.fetch(q)
                    qc_proof_reading = [
                        [_['id'], _['qc_proof_reading_user_id'], _['qc_proof_reading_date']] for _ in res
                    ]
                    q = '''
                        UPDATE %s AS A
                        SET qc_review_user_id=B.qc_review_user_id,
                            qc_review_date=B.qc_review_date
                        FROM (VALUES ($1::INTEGER, $2::INTEGER, $3::timestamp without time zone)) AS B (ID, qc_review_user_id, qc_review_date)
                        WHERE B.ID=A.ID;
                        ''' % table_name
                    await connection.executemany(q, qc_proof_reading)
                    
                    q = 'SELECT ID, qc_proof_reading_user_id, qc_proof_reading_date::TIMESTAMP WITHOUT TIME ZONE FROM %s WHERE status IS NULL AND qc_proof_reading_user_id IS NULL;' % table_name
                    res = await connection.fetch(q)
                    qc_proof_reading = [
                        [_['id'], _['qc_proof_reading_user_id'], _['qc_proof_reading_date']] for _ in res
                    ]
                    q = '''
                        UPDATE %s AS A
                        SET passed_qc_review_fail_user_id=B.qc_review_user_id,
                            passed_qc_review_fail_date=B.qc_review_date
                        FROM (VALUES ($1::INTEGER, $2::INTEGER, $3::timestamp without time zone)) AS B (ID, qc_review_user_id, qc_review_date)
                        WHERE B.ID=A.ID;
                        ''' % table_name
                    await connection.executemany(q, qc_proof_reading)
                    q = '''
                        ALTER TABLE %s
                        DROP COLUMN fail_type,
                        DROP COLUMN qc_proof_reading_user_id,
                        DROP COLUMN qc_proof_reading_date
                        ''' % table_name
                    await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
