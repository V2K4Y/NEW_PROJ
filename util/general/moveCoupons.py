'''
This utility moves the coupons from global main table, 
to the target white-label client coupon's table.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
from copy import deepcopy
import pickle, sys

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
    print(' >> target_db:', target_db)
    print(' >> target_client_id:', target_client_id)
    pg_local_config = deepcopy(PG_CONFIG)
    pg_local_config['database'] = target_db
    updateDSN(pg_local_config)
    pool = await asyncpg.create_pool(pg_local_config['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_%s_coupons VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15);" % target_client_id
            await connection.executemany(q, coupons_reshaped)


def getRange(start, end):
    my_list = [i for i in range(start, end+1)]
    print(my_list, '\nTotal:', len(my_list), '\n')
    return my_list


def duplicateCheck(x):
    y = deepcopy(x)
    uniques = set(local_ids_to_copy)
    for un in uniques:
        y.remove(un)
    if len(y) == 0:
        print('No duplicates. Check passed.')
    else:
        print('\n\nDulicates are:', y)
        print('Check failed.')
        sys.exit()


async def main(action, original_db, original_table, target_db, target_client_id, local_ids_to_copy):
    if action == 'dump':
        # Dump coupons data from original
        coupons_reshaped = await getCouponsDetailsFromOriginalSource(original_db, original_table, local_ids_to_copy)
        with open('a.dat', 'wb') as f:
            DS = {
                'target_db': target_db,
                'target_client_id': target_client_id,
                'coupons_reshaped': coupons_reshaped
            }
            pickle.dump(DS, f)
            print('Dumped locally from main table.')
    elif action == 'restore':
        # Restore extracted coupons into target
        with open('a.dat', 'rb') as f:
            DS = pickle.load(f)
        await updateTarget(DS['target_db'], DS['target_client_id'], DS['coupons_reshaped'])
        print('Data Restored to target.')


if __name__ == '__main__':
    ###############################################################
    local_ids_to_copy = []
    local_ids_to_copy.extend(getRange(502001, 502003))
    local_ids_to_copy.extend(getRange(502005, 502010))
    local_ids_to_copy.extend(getRange(502051, 502058))

    local_ids_to_copy.extend(getRange(502141, 502152))
    local_ids_to_copy.extend(getRange(502070, 502090))
    local_ids_to_copy.extend(getRange(502094, 502101))
    local_ids_to_copy.extend(getRange(502091, 502093))

    local_ids_to_copy.extend(getRange(502131, 502140))
    local_ids_to_copy.extend(getRange(502102, 502110))
    local_ids_to_copy.extend(getRange(502111, 502130))

    print('\nOverall unique coupons:', len(set(local_ids_to_copy)))
    duplicateCheck(local_ids_to_copy)
    ###############################################################

    ###############################################################
    original_db = 'edugorilla_db_3'
    original_table = 'eg_coupons'
    target_db = 'edugorilla_db_wl_test'
    target_client_id = 4
    ###############################################################

    if 1:
        action = 'restore'
        loop = asyncio.get_event_loop()
        loop.run_until_complete(main(action=action, original_db=original_db, original_table=original_table, target_db=target_db, target_client_id=target_client_id, local_ids_to_copy=local_ids_to_copy))