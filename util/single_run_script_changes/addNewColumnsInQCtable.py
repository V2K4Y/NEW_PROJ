import os, json
from dotenv import load_dotenv
import asyncpg, asyncio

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

    async with pool.acquire() as connection:
        async with connection.transaction():
            for wlc in wl_clients:
                q = 'ALTER TABLE eg_%s_question_quality_check_tracking RENAME COLUMN qc_date_created TO qc_date;' % wlc['id']
                await connection.execute(q)
                q = 'ALTER TABLE eg_%s_question_quality_check_tracking RENAME COLUMN status TO qc_status;' % wlc['id']
                await connection.execute(q)
                q = 'ALTER TABLE eg_%s_question_quality_check_tracking RENAME COLUMN review_user_id TO qc_review_user_id;' % wlc['id']
                await connection.execute(q)
                q = 'ALTER TABLE eg_%s_question_quality_check_tracking RENAME COLUMN review_comment TO qc_review_comment;' % wlc['id']
                await connection.execute(q)
                q = 'ALTER TABLE eg_%s_question_quality_check_tracking RENAME COLUMN review_date TO qc_review_date;' % wlc['id']
                await connection.execute(q)
                q = '''
                    ALTER TABLE eg_%s_question_quality_check_tracking
                    ADD COLUMN fail_type NUMERIC(1),
                    ADD COLUMN qc_comment TEXT,
                    ADD COLUMN qc_screenshots TEXT,
                    ADD COLUMN qc_review_screenshots TEXT;
                    ''' % wlc['id']
                await connection.execute(q)
                q = '''
                    UPDATE eg_%s_question_quality_check_tracking SET fail_type=$1 WHERE ID IN (
                        SELECT ID FROM eg_%s_question_quality_check_tracking WHERE qc_status IS NULL AND qc_review_date IS NOT NULL
                    )
                    ''' % (wlc['id'], wlc['id'])
                await connection.execute(q, 2)
                print(">> Table altered for: %s" % wlc['domain'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())