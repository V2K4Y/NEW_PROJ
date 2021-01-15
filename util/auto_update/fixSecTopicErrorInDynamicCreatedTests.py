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

def fixQdata(qdata):
    had_issue, qdata = False, escape.json_decode(qdata)
    for section in qdata['sec_details']:
        section_topics = section.get('sec_topic')
        for que_node in section['sec_questions']:
            if 'qt_id' in que_node:
                # 1. Check if que_node['qt_id'] is a dict(possible for DTC recently, due to error in code)
                # 2. Check if section topics not availabe(possible for DTC)
                # 3. Check if que_node['qt_id'] not in section_topics (posibble if section topics added after DTC.)
                if (isinstance(que_node['qt_id'], dict)) or (not section_topics) or (que_node['qt_id'] not in section_topics):
                    had_issue = True
                    del que_node['qt_id']

    return had_issue, escape.json_encode(qdata)


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        # Get all L5 id
        L5_ids = await connection.fetch("SELECT ID FROM eg_tests ORDER BY ID;")
    
    batch_size, N = 100, len(L5_ids)
    for st_idx in range(0, len(L5_ids), batch_size):
        print("Progress:", round(st_idx/N*100, 2), end='\r')

        curr_batch_L5_ids = L5_ids[st_idx : st_idx + batch_size]
        async with pool.acquire() as connection:
            q = "SELECT ID, qdata FROM eg_tests WHERE ID = ANY($1::int[]) ORDER BY ID;"
            qdata_res = await connection.fetch(q, curr_batch_L5_ids)

        if qdata_res:
            for row in qdata_res:
                test_id = row['id']
                qdata = row['qdata']
                print('>> Checking Qdata for Test ID: %s' % test_id)
                had_issue, qdata = fixQdata(qdata)

                if had_issue:
                    print('>> Had issue and fixing Qdata for Test ID: %s' % test_id)
                    async with pool.acquire() as connection:
                        async with connection.transaction():
                            q = "UPDATE eg_tests SET qdata = $1 WHERE ID = $2;"
                            await connection.execute(q, qdata, test_id)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
