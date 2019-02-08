'''
This utility is used to generate coupon group, by providing packages names, that the coupons in that group will be applicable on.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists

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


import sys
from datetime import datetime
from dateutil import tz


async def create_coupongroup(pool, group_name, group_code, description, packages_covered_by_this_group, date_created, db_commit):
    print('>> Generating Group: {1}  -->  {0}'.format(group_name, group_code))
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_coupon_groups (group_name, group_code, date_created, description) VALUES ($1, $2, $3, $4) RETURNING ID;"
            if db_commit:
                GID = await connection.fetchval(q, group_name, group_code, date_created, description)
                print(' | Updated table: eg_coupon_groups')
                for pack_id in packages_covered_by_this_group:
                    q = "INSERT INTO eg_coupongroup_package_map (coupongroup_id, package_id) VALUES ($1, $2);"
                    await connection.execute(q, GID, pack_id)
                print(' | Updated table: eg_coupongroup_package_map')
                print(' | Group successfully created')
            else:
                print(' | No DB_Commit')


async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    date_created = "08/Feb/2019 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC')) 
    #####################################################

    group_name = 'Mega Package Non-Prestigious 12 month'
    group_code = '1006'
    description = "This mega package covers all the non-prestigious exams for 12 months"
    packages_covered_by_this_group = [982]

    # Create group
    await create_coupongroup(pool, group_name, group_code, description, packages_covered_by_this_group, date_created, db_commit)
    #####################################################

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))