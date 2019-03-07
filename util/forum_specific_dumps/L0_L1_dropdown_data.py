from dotenv import load_dotenv
from os import getenv, mkdir
from os.path import dirname, join, exists
import asyncpg, asyncio
import json
from collections import OrderedDict

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}

PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT L0.ID AS l0_id, L0.exam_name as l0_name, L1.ID AS l1_id, L1.exam_name AS l1_name
                FROM eg_exams AS L0
                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                WHERE L0.level=0
                ORDER BY L0.popularity, L1.popularity;
                '''
            results = await connection.fetch(q)
    
    insight = OrderedDict()
    for res in results:
        l0_id = res['l0_id']
        if l0_id not in insight:
            insight[l0_id] = {
                'name': res['l0_name'],
                'level': 0,
                'id': l0_id,
                'descendents': []
            }
        insight[l0_id]['descendents'].append({
            'name': res['l1_name'],
            'level': 1,
            'id': res['l1_id'],
        })

    dump_data = list(insight.values())
    with open('L0_L1_dump.json', 'w', encoding='utf-8') as f:
        f.write(json.dumps(dump_data))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())