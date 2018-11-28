'''
This utility moves the coupons from global main table, 
to the target white-label client coupon's table.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
from copy import deepcopy

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}


def updateDSN(config):
    config['dsn'] = "postgres://%s:%s@%s:%s/%s" % (config['user'], config['pass'],
                                                  config['host'], config['port'], config['database'])


async def getCouponsDetailsFromOriginalSource(original_db, original_table, local_ids):
    pg_local_config = deepcopy(PG_CONFIG)
    pg_local_config['database'] = original_db
    updateDSN(pg_local_config)
    pool = await asyncpg.create_pool(pg_local_config['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT * FROM %s WHERE local_id = ANY($1::int[]);" % original_table
            coupons = await connection.fetch(q, local_ids)
    coupons_reshaped = [[coup[idx] for idx in range(15)] for coup in coupons]
    return coupons_reshaped


async def updateTarget(target_db, target_client_id, coupons_reshaped):
    pg_local_config = deepcopy(PG_CONFIG)
    pg_local_config['database'] = target_db
    updateDSN(pg_local_config)
    pool = await asyncpg.create_pool(pg_local_config['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_%s_coupons VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15);" % target_client_id
            await connection.executemany(q, coupons_reshaped)


async def main(local_ids_to_copy):
    original_db = 'edugorilla_db_3'
    original_table = 'eg_coupons'
    target_db = 'edugorilla_db'
    target_client_id = 1

    # Get coupons data from original
    coupons_reshaped = await getCouponsDetailsFromOriginalSource(original_db, original_table, local_ids_to_copy)
    # Dump extracted coupons into target
    await updateTarget(target_db, target_client_id, coupons_reshaped)


if __name__ == '__main__':
    local_ids_to_copy = []
    local_ids_to_copy.extend([i for i in range(503001, 503011)])
    local_ids_to_copy.extend([i for i in range(503095, 503101)])
    local_ids_to_copy.extend([i for i in range(503061, 503069)])
    local_ids_to_copy.extend([i for i in range(503084, 503089)])
    local_ids_to_copy.extend([i for i in range(503013, 503017)])
    local_ids_to_copy.extend([503093])
    local_ids_to_copy.extend([503019, 503027, 503029, 503030, 503047, 503050])

    local_ids_to_copy.extend([i for i in range(503018, 503028)])
    local_ids_to_copy.extend([503029, 503030])
    local_ids_to_copy.extend([503047, 503048, 503049, 503050])

    print(len(set(local_ids_to_copy)))

    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(local_ids_to_copy))


