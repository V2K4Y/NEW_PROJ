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
                constrain_name = 'eg_%s_question_quality_check_' % wlc['id']
                constrain_name += '%'
                q = '''
                    SELECT conname FROM pg_constraint
                    WHERE conrelid IN (
                        SELECT oid 
                        FROM pg_class
                        WHERE relname LIKE '%s'
                    );
                    ''' % constrain_name
                result = await connection.fetch(q)
                previous_uc_name1 = 'eg_%s_question_quality_check_t_test_id_sec_id_q_id_lang_code_key' % wlc['id']
                previous_uc_name2 = 'eg_%s_question_quality_check_test_id_sec_id_q_id_lang_code_key' % wlc['id']
                old_uc_name = None
                for res in result:
                    if res['conname'] == previous_uc_name1:
                        old_uc_name = previous_uc_name1
                    elif res['conname'] == previous_uc_name2:
                        old_uc_name = previous_uc_name2
                if old_uc_name:
                    q = 'ALTER TABLE eg_%s_question_quality_check_tracking RENAME COLUMN user_id TO qc_user_id;' % wlc['id']
                    await connection.execute(q)
                    q = 'ALTER TABLE eg_%s_question_quality_check_tracking RENAME COLUMN date_created TO qc_date_created;' % wlc['id']
                    await connection.execute(q)
                    q = '''
                        ALTER TABLE eg_%s_question_quality_check_tracking
                        ADD COLUMN status BOOLEAN DEFAULT TRUE,
                        ADD COLUMN review_user_id INTEGER,
                        ADD COLUMN review_comment TEXT,
                        ADD COLUMN review_date TIMESTAMP WITH TIME ZONE,
                        ADD FOREIGN KEY (review_user_id) REFERENCES eg_%s_users(ID);
                        ''' % (wlc['id'], wlc['id'])
                    await connection.execute(q)
                    q = "ALTER TABLE eg_%s_question_quality_check_tracking DROP CONSTRAINT %s;" % (wlc['id'], old_uc_name)
                    await connection.execute(q)
                    q = "ALTER TABLE eg_%s_question_quality_check_tracking ADD UNIQUE (test_id, sec_id, q_id, lang_code, status);" % wlc['id']
                    await connection.execute(q)
                    print(">> Table altered for: %s" % wlc['domain'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())