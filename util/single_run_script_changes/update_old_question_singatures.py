import os, string, sys
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
import html2text
from hashlib import sha256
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

    async with pool.acquire() as connection:
        q = '''
            SELECT DISTINCT l5_id
            FROM eg_global_question_tag_mapping;
            '''
        test_ids = await connection.fetch(q)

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

            print('>>> Updating que_signature for Batch:', id_index // batch_size + 1)
            async with connection.transaction():
                q = '''
                    UPDATE eg_global_question_tag_mapping
                    SET que_signature = $5
                    WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = $4;
                    '''
                await connection.executemany(q, hashed_questions_data)
    print(">>> Updated que_signature")


async def restoreLastUpdated():
    backup_db = {
        'user': os.getenv('DB_USER'),
        'pass': os.getenv('DB_PASS'),
        'host': 'last-updated-date-restore.c6xeo6e0wsc5.ap-south-1.rds.amazonaws.com',
        'database': os.getenv('DB_NAME'),
        'port': os.getenv('DB_PORT')
    }
    backup_db['dsn'] = "postgres://%s:%s@%s:%s/%s" % (backup_db['user'], backup_db['pass'], backup_db['host'], backup_db['port'], backup_db['database'])

    backup_pool = await asyncpg.create_pool(backup_db['dsn'], min_size=1, max_size=1)
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with backup_pool.acquire() as connection:
        q = "SELECT COUNT(1) FROM eg_global_question_tag_mapping;"
        total_rows = await connection.fetchval(q)
    print("Total rows:", total_rows)

    batch_size = 1000
    for st_index in range(0, total_rows, batch_size):
        print('>> Processing:', round(st_index*100/total_rows, 2))
        async with backup_pool.acquire() as connection:
            q = '''
                SELECT ID, last_updated, l5_id, sec_id, q_id, lang_id
                FROM eg_global_question_tag_mapping
                LIMIT %s OFFSET %s;
                ''' % (batch_size, st_index)
            db_results_backup_pool_data = await connection.fetch(q)
        backup_pool_data = {_['id']: _ for _ in db_results_backup_pool_data}

        async with pool.acquire() as connection:
            q = '''
                SELECT ID, l5_id, sec_id, q_id, lang_id, last_updated
                FROM eg_global_question_tag_mapping
                WHERE ID = ANY($1::INT[]);
                '''
            db_results_current_data = await connection.fetch(q, backup_pool_data.keys())

            db_update_ds = []
            for db_row in db_results_current_data:
                if db_row['l5_id'] != backup_pool_data[db_row['id']]['l5_id'] or db_row['sec_id'] != backup_pool_data[db_row['id']]['sec_id'] or db_row['q_id'] != backup_pool_data[db_row['id']]['q_id'] or db_row['lang_id'] != backup_pool_data[db_row['id']]['lang_id']:
                    raise Exception("Error case")
                db_update_ds.append((db_row['id'], backup_pool_data[db_row['id']]['last_updated']))

            if 1:
                async with connection.transaction():
                    q = "UPDATE eg_global_question_tag_mapping SET last_updated = $2 WHERE ID = $1;"
                    await connection.executemany(q, db_update_ds)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 0:
        loop.run_until_complete(main())
    else:
        loop.run_until_complete(restoreLastUpdated())