'''
This utility is for creating new L0 and after creating subscribing it to all clients.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

import asyncpg, asyncio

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    L0_name = "CUET"
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_clients = await connection.fetch(q)
        async with connection.transaction():
            q = "INSERT INTO eg_exams (exam_name, level) VALUES ($1, 0) RETURNING ID;"
            L0_id = await connection.fetchval(q, L0_name)

            q = "INSERT INTO eg_tracking_exams_add_update (exam_id, user_id, activity_type, curr_name) VALUES($1, $2, $3, $4);"
            await connection.execute(q, L0_id, 4771721, 1, L0_name)

            for client in db_result_clients:
                print(">>> Inserting for client:", client['id'], end='\r')
                q = "INSERT INTO eg_%s_exam_subscription(id, level) VALUES($1, 0);" % client['id']
                await connection.execute(q, L0_id)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
