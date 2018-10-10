import csv, sys
from uuid import uuid4
from hashlib import sha256
from datetime import datetime
from dateutil import tz

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists

dotenv_path = join(dirname(__file__), '../.env')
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


async def getCouponsByGroupCode(gcode):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT
                    C.coupon_code
                FROM
                    eg_coupons AS C
                INNER JOIN
                    eg_coupon_groups AS CG
                ON
                    C.coupongroup_id = CG.ID
                WHERE
                    CG.group_code=$1;
                '''
            res = [i['coupon_code'] for i in await connection.fetch(q, gcode)]
    return res


async def main():
    rows = []
    
    rows.append(['No.', 'Exam Category', 'Duration (month)', 'Coupon Code'])
    gcode = '9000'
    codes = await getCouponsByGroupCode(gcode)
    for i in codes:
        rows.append([len(rows), 'P', 1, i])
    
    gcode = '9001'
    codes = await getCouponsByGroupCode(gcode)
    for i in codes:
        rows.append([len(rows), 'P', 12, i])

    gcode = '9002'
    codes = await getCouponsByGroupCode(gcode)
    for i in codes:
        rows.append([len(rows), 'NP', 1, i])

    gcode = '9003'
    codes = await getCouponsByGroupCode(gcode)
    for i in codes:
        rows.append([len(rows), 'NP', 12, i])

    with open('test_coupons.csv', 'w') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerows(rows)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
