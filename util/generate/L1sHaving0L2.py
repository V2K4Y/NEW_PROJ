import os
from dotenv import load_dotenv
import asyncpg, asyncio
import csv 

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
            SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.ID AS l2_id
            FROM eg_exams AS L0
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            LEFT JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            WHERE L0.level=0 AND L2.ID IS NULL
            '''
        res = await connection.fetch(q)
    response_ds = [[_['l0_name'], _['l1_name']] for _ in res]

    header = ['L0','L1']
    L1s_having_0_L2 = open('L1s_having_0_L2.csv', 'w', encoding='utf-8', newline ='')
    with L1s_having_0_L2:
        writer = csv.writer(L1s_having_0_L2)
        writer.writerow(header)
        writer.writerows(response_ds)

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())