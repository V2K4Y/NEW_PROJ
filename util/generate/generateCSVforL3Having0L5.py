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
            SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name
            FROM eg_tests AS L5
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            RIGHT JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
            INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
            INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
            INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
            WHERE L3.level = 3 AND L4.Id IS NULL  
            '''
        res = await connection.fetch(q)
    response_ds = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l3_name']] for _ in res]

    header = ['L0', 'L1', 'L2', 'L3']
    L3s_having_0_L5 = open('L3s_having_0_L5.csv', 'w', encoding='utf-8', newline ='')
    with L3s_having_0_L5:
        writer = csv.writer(L3s_having_0_L5)
        writer.writerow(header)
        writer.writerows(response_ds)

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
