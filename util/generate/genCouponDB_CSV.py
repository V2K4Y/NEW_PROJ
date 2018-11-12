'''
This utility generates the CSV for the coupons, by taking input the coupon group.
The main idea was to create the CSV for all the testing coupons by group, so that it can be manageably distributed to people.
'''

import csv, sys
from uuid import uuid4
from hashlib import sha256
from datetime import datetime
from dateutil import tz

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


async def getCouponsByGroupCode(gcode, date_created):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT
                    C.ID,
                    C.coupon_code
                FROM
                    eg_coupons AS C
                INNER JOIN
                    eg_coupon_groups AS CG
                ON
                    C.coupongroup_id = CG.ID
                WHERE
                    CG.group_code=$1
                AND
                    C.date_created=$2
                ORDER BY
                    C.ID;
                '''
            res = [(i['id'], i['coupon_code']) for i in await connection.fetch(q, gcode, date_created)]
    return res


async def main():
    rows = []
    
    date_created = "27/Oct/2018 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC')) 

    rows.append(['No.', 'ID', 'Group Code', 'Exam Category', 'Duration (month)', 'Coupon Code'])
    gcode = '9000'
    codes = await getCouponsByGroupCode(gcode, date_created)
    for i in codes:
        rows.append([len(rows), i[0], gcode, 'P', 1, i[1]])
    
    gcode = '9001'
    codes = await getCouponsByGroupCode(gcode, date_created)
    for i in codes:
        rows.append([len(rows), i[0], gcode, 'P', 12, i[1]])

    gcode = '9002'
    codes = await getCouponsByGroupCode(gcode, date_created)
    for i in codes:
        rows.append([len(rows), i[0], gcode, 'NP', 1, i[1]])

    gcode = '9003'
    codes = await getCouponsByGroupCode(gcode, date_created)
    for i in codes:
        rows.append([len(rows), i[0], gcode, 'NP', 12, i[1]])

    with open('coupons.csv', 'w') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerows(rows)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
