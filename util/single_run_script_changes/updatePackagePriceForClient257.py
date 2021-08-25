import os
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
        q = '''
            SELECT EP.ID
            FROM eg_257_exam_package_wl_client AS EPWC
            INNER JOIN eg_exam_packages AS EP ON EP.ID = EPWC.ID 
            WHERE EP.validity = $1;
            '''
        pack_ids = [_['id'] for _ in await connection.fetch(q, 180)]

        async with connection.transaction():
            q = '''
                UPDATE eg_257_exam_package_wl_client
                SET pack_curr_price = $1 
                WHERE ID = ANY($2::INT[]);
                '''
            await connection.execute(q, 99, pack_ids)

            q = "UPDATE eg_257_exam_package_wl_client SET pack_curr_price = $1 WHERE ID = $2;"
            await connection.execute(q, 199, 7910)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())