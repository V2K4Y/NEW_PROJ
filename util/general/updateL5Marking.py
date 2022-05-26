from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio
from tornado.web import escape

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    pos_marks = None
    neg_marks = None
    target_l5_ids = []

    if pos_marks is None and neg_marks is None:
        print('+ve and -ve both are not available.')
        return

    if not target_l5_ids:
        print('L5 Id is not available.')
        return

    async with pool.acquire() as connection:
        q = '''
            SELECT ID, qdata, sect_data
            FROM eg_tests
            WHERE ID = ANY($1::INT[]);
            '''
        db_result_l5_data = await connection.fetch(q, target_l5_ids)

    if not db_result_l5_data:
        print('Invalid L5 Ids')
        return

    l5_data_list_to_update = []    
    for l5_data in db_result_l5_data:
        print("Updating L5 Id:", l5_data['id'])
        qdata = escape.json_decode(l5_data['qdata'])
        sect_data = escape.json_decode(l5_data['sect_data'])
        for sec in qdata['sec_details']:
            # Updating marking of question node
            for que_node in sec['sec_questions']:
                if pos_marks is not None:
                    que_node['max_marks'] = pos_marks
                if neg_marks is not None:
                    que_node['neg_marks'] = neg_marks

            # Resetting slug_pos an slug_neg of sect_data column DS
            if pos_marks is not None:
                sect_data[sec['sec_id']]['slug_pos'] = None
            if neg_marks is not None:
                sect_data[sec['sec_id']]['slug_neg'] = None

        l5_data_list_to_update.append([l5_data['id'], escape.json_encode(qdata), escape.json_encode(sect_data)])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_tests
                SET qdata = $2, sect_data = $3
                WHERE ID = $1;
                '''
            await connection.executemany(q, l5_data_list_to_update)
            q = '''
                UPDATE eg_test_meta
                SET last_date_marks_updated = NOW()
                WHERE ID = ANY($1::INT[]);
                '''
            await connection.execute(q, target_l5_ids)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())