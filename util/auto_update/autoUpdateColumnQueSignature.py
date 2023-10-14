import os, sys
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
from datetime import datetime
from dateutil import tz

sys.path.append("../../handlers/services")    # path is added to import the function from file which is in different folder.
from detect_duplictes import getHashedString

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = $1;"
        CRON_ID = await connection.fetchval(q, 'autoUpdateColumnQueSignature.py')

        q = "SELECT MAX(date_created) FROM eg_cron_services_log WHERE cron_id = $1;"
        last_updated_date = await connection.fetchval(q, CRON_ID)

        q = '''
            SELECT DISTINCT l5_id
            FROM eg_global_question_tag_mapping
            WHERE last_updated >= $1;
            '''
        test_ids = await connection.fetch(q, last_updated_date)

    batch_size = 10
    for id_index in range(0, len(test_ids), batch_size):
        curr_batch_test_ids = [_['l5_id'] for _ in test_ids[id_index : id_index + batch_size]]
        async with pool.acquire() as connection:
            q = '''
                SELECT id, qdata, answer
                FROM eg_tests
                WHERE id = ANY($1::INT[]);
                '''
            test_data = await connection.fetch(q, curr_batch_test_ids)

            hashed_questions_data = list()
            for data in test_data:
                l5_id = data['id']
                qdata = escape.json_decode(data['qdata'])
                answer = escape.json_decode(data['answer'])
                for sec_node in qdata['sec_details']:
                    sec_id = sec_node['sec_id']
                    for que_node in sec_node['sec_questions']:
                        q_id = que_node['qid']
                        for lang_key, que_data in que_node['que'].items():
                            try:
                                que_hash = getHashedString(que_node, answer, que_data, lang_key, sec_node)
                                hashed_questions_data.append([l5_id, sec_id, q_id, int(lang_key), que_hash])
                            except KeyError:
                                continue

            print('>>> Updating que_signature for Batch: %s / %s' % (id_index // batch_size + 1, len(test_ids) // batch_size + 1))
            async with connection.transaction():
                q = '''
                    UPDATE eg_global_question_tag_mapping
                    SET que_signature = $5
                    WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = $4;
                    '''
                await connection.executemany(q, hashed_questions_data)
    print(">>> Updated que_signature")

    # Update eg_cron_services_log Table
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())