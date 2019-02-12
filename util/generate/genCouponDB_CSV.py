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


async def getCouponsByGroupCode(gcode, WL_CLIENT, date_created):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT DISTINCT(C.ID), CG.group_code, C.coupon_code, EP.validity
                FROM eg_%s_coupons AS C
                INNER JOIN eg_coupon_groups AS CG ON CG.ID = C.coupongroup_id
                INNER JOIN eg_coupongroup_package_map AS CPM ON CPM.coupongroup_id = CG.ID
                INNER JOIN eg_exam_packages AS EP ON EP.ID = CPM.package_id
                WHERE CG.group_code=$1
                AND C.date_created=$2
                ORDER BY C.ID;
                ''' % WL_CLIENT
            res = [(i['id'], i['group_code'], i['validity'], i['coupon_code']) for i in await connection.fetch(q, gcode, date_created)]
    return res


async def main():
    rows = []
    
    date_created = "12/Feb/2019 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    WL_CLIENT = 3

    rows.append(['No.', 'ID', 'Group Code', 'Duration (days)', 'Coupon Code'])
    gcode = '1009'
    codes = await getCouponsByGroupCode(gcode, WL_CLIENT, date_created)
    for i in codes:
        rows.append([len(rows), i[0], i[1], i[2], i[3]])

    with open('coupons_wl_client_%s.csv' % WL_CLIENT, 'w') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerows(rows)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
