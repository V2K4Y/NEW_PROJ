'''
This utility is designed to add the group tag in questions that are in continuation,
so that even after shuffling they dont get into other group.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio
import json, time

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

async def checkForTest():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    ID = 10511
    sec_time = [15, 20, 10]
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
            qdata = json.loads(await connection.fetchval(q, ID))
            # Flip sec time key
            qdata['sec_timing'] = True
            # Add individual section timings
            for idx_sec, sec in enumerate(qdata['sec_details']):
                sec['sec_time'] = sec_time[idx_sec]
            # Update DB
            qdata = json.dumps(qdata)
            q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
            await connection.execute(q, qdata, ID)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    last_update = time.time()
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_tests ORDER BY ID;"
            ids = [i['id'] for i in await connection.fetch(q)]
            for idx, L5_id in enumerate(ids):
                # Get data
                q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                qdata = json.loads(await connection.fetchval(q, L5_id))
                # Add key
                qdata['sec_timing'] = False
                # Update DB
                qdata = json.dumps(qdata)
                q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                await connection.execute(q, qdata, L5_id)
                if time.time() - last_update > 1.5:
                    print('Progress:', round(idx/len(ids)*100, 2), end='\r')
                    last_update = time.time()
            print('Progress:', 100, ' '*10)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 1:
        loop.run_until_complete(main())
    else:
        loop.run_until_complete(checkForTest())