import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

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

    target_l5_ids = [61714, 61755, 61777, 61801, 61853, 61918, 61997, 62144, 62846, 63283]

    print('Fetching L5 data')
    async with pool.acquire() as connection:
        q = '''
            SELECT ID, qdata, sect_data
            FROM eg_tests
            WHERE ID = ANY($1::INT[])
            ORDER BY ID;
            '''
        db_result_l5_data = await connection.fetch(q, target_l5_ids)

    print('Updating DS')
    updated_l5_data_list = []
    for l5_data in db_result_l5_data:
        qdata = escape.json_decode(l5_data['qdata'])
        sect_data = escape.json_decode(l5_data['sect_data'])
        qdata['optional_que_in_sec'] = True
        for sec_node in qdata['sec_details']:
            sec_name = sec_node['sec_name']['1']
            sec_id = sec_node['sec_id']
            if "Section - B" in sec_name:
                sec_node['mx_que_attempt'] = 10
                sect_data[sec_id]['mx_que_attempt'] = 10
        updated_l5_data_list.append([l5_data['id'], escape.json_encode(qdata), escape.json_encode(sect_data)])

    print('Updating data into DB')
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_tests
                SET qdata = $2, sect_data = $3
                WHERE ID = $1;
                '''
            await connection.executemany(q, updated_l5_data_list)

    print('Done!')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
