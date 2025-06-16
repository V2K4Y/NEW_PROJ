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


EXPIRY_DATE  = "31/Dec/2026 11:59:59 PM"
EXPIRY_DATE = datetime.strptime(EXPIRY_DATE, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))

GROUP_META = {
        # group_code: [price, validity]
        '1000': [199, 30],
        '1001': [699, 365],
        '1002': [99, 30],
        '1003': [499, 365],
        '1004': [199, 30],
        '1005': [99, 30],
        '1006': [599, 365],
        '1008': [0, 0],                 # This is a fixed % discount applied on all packages. Hence these parameters are useless.
        '1009': [0, None],              # Activation Code Coupon. Hence other params are useless.
        '1010': [0, None],              # Activation Code Coupon. Hence other params are useless.
        '1011': [0, None],              # Activation Code Coupon. Hence other params are useless.
        '1012': [0, None],
        '1013': [0, None],
        '1014': [0, None],
        '1015': [0, None],
        '9000': [199, 30],
        '9001': [699, 365],
        '9002': [99, 30],
        '9003': [499, 365],
        '9004': [199, 30],
        '9005': [99, 30],
        '1098' : [0, 365] # [max_discount, validity]
}


def enrich_by_codes_from_CSV(CODES):
    # Read data in csv and enrich 'CODES'
    with open('../coupons.csv', 'r') as f:
        reader = csv.reader(f)
        rows = [r for r in reader][1:]
        for row in rows:
            if row[1] == 'P':
                if row[2] == '1':
                    CODES['1000'].append(row[3])
                elif row[2] == '12':
                    CODES['1001'].append(row[3])
                else:
                    print('Error duration in csv:', repr(row[2]))
                    sys.exit()
            elif row[1] == 'NP':
                if row[2] == '1':
                    CODES['1002'].append(row[3])
                elif row[2] == '12':
                    CODES['1003'].append(row[3])
                else:
                    print('Error duration in csv:', repr(row[2]))
                    sys.exit()
            else:
                print('Error category in csv:', row[1])
                sys.exit()


def verify_codes_by_config(GEN_CONFIG, CODES):
    total_demanded = sum(GEN_CONFIG.values())
    unique_produced = set()
    length_diversity = set()
    for i in CODES.values():
        unique_produced |= set(i)
        for j in i:
            length_diversity.add(len(j))

    # Uniqueness check
    if len(unique_produced) != total_demanded:
        print("unique_produced:", len(unique_produced))
        print("total_demanded", total_demanded)
        print("FAILED UNIQUENESS CHECK")
        return False
    print("PASSED UNIQUENESS CHECK")

    # Length check
    if len(length_diversity) != 1 or length_diversity.pop() != 10:
        print("FAILED LENGTH CHECK")
        return False
    print("PASSED LENGTH CHECK")

    return True


def generate_codes_by_config(GEN_CONFIG):
    def get_code(idx):
        code = "{0}_{1}".format(uuid4().hex, idx).strip()
        code = sha256(code.encode()).hexdigest().strip()[:10]
        return code

    #######################
    # Generate
    CODES = dict()
    for group_code, count in GEN_CONFIG.items():
        _c = [get_code(i) for i in range(count)]
        CODES[group_code] = _c
    return CODES


async def get_group_code_id_map(pool, CODES):
    group_code_id_map = dict()
    async with pool.acquire() as connection:
        async with connection.transaction():
            for gr_code in CODES.keys():
                q = "SELECT ID FROM eg_coupon_groups WHERE group_code=$1;"
                gr_id = await connection.fetchval(q, gr_code)
                if not gr_id:
                    print("ERROR: NON-EXISTENT GROUP CODE")
                    sys.exit()
                group_code_id_map[gr_code] = gr_id
    return group_code_id_map


async def insert_into_eg_coupons(CODES, WL_CLIENT_ID, date_created, coupon_type, coupon_price, min_cart_value, total_issueable, per_user_count, percent_discount, name_prefix, db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    # Get group id from group code
    group_code_id_map = await get_group_code_id_map(pool, CODES)

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get batch_id which is sum of last batch_id and length of last batch size
            q = '''
                SELECT batch_id, COUNT(1) AS coupon_count
                FROM eg_%s_coupons
                WHERE batch_id IS NOT NULL
                GROUP BY batch_id
                ORDER BY batch_id DESC
                LIMIT 1;
                ''' % WL_CLIENT_ID
            coupon_batch_data = await connection.fetchrow(q)
            batch_id = coupon_batch_data['batch_id'] + coupon_batch_data['coupon_count'] if coupon_batch_data else 1

            for group_code, coupons in CODES.items():
                if group_code not in GROUP_META.keys():
                    print('ERROR: Invalid coupon code')
                    sys.exit()
                for coupon_code in coupons:
                    coupongroup_id = group_code_id_map[group_code]
                    max_discount = GROUP_META[group_code][0]
                    # Insert into 'eg_coupons'
                    if db_commit:
                        q = '''INSERT INTO eg_%s_coupons (coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, per_user_count, percent_discount, date_created, EXPIRY_DATE, batch_id)
                                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING ID;''' % WL_CLIENT_ID
                        await connection.execute(q, coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, per_user_count, percent_discount, date_created, EXPIRY_DATE, batch_id)
                print('Added %s GROUP %s COUPONS. GID: %s  |  WL_CLIENT: %s' % (len(coupons), group_code, group_code_id_map[group_code], WL_CLIENT_ID))


async def main_type_1(db_commit):
    GEN_CONFIG = {
        '1008': 10000
    }
    WL_CLIENT_ID = 1
    CODES = generate_codes_by_config(GEN_CONFIG)

    # Code verification
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # default coupon values
    date_created = "10/Feb/2019 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    coupon_type = 1
    coupon_price = 0
    min_cart_value = 0
    total_issueable = 1
    per_user_count = 1
    percent_discount = 40
    name_prefix = 'February'
    # Insert into 'eg_coupons'
    await insert_into_eg_coupons(CODES, WL_CLIENT_ID, date_created, coupon_type, coupon_price, min_cart_value, total_issueable, per_user_count, percent_discount, name_prefix, db_commit)


async def main_type_3(db_commit):
    GEN_CONFIG = {
        '1015': 1
    }
    WL_CLIENT_ID = 1

    if 0:
        # In case when codes were already generated, and need to be re-entered from CSV, use as below.
        # This was required when codes were sent for printing, and needed to be preserved in table post certain schema changes.
        CODES = {'1000': [], '1001': [], '1002':[], '1003': []}
        enrich_by_codes_from_CSV(CODES)
    else:
        CODES = generate_codes_by_config(GEN_CONFIG)

    # Code verification
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # default coupon values
    date_created = "10/May/2019 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    coupon_type = 3
    coupon_price = 0
    min_cart_value = 0
    total_issueable = 1
    per_user_count = 1
    percent_discount = None
    name_prefix = 'May'
    # Insert into 'eg_coupons'
    await insert_into_eg_coupons(CODES, WL_CLIENT_ID, date_created, coupon_type, coupon_price, min_cart_value, total_issueable, per_user_count, percent_discount, name_prefix, db_commit)


async def main_type_4(db_commit):
    GEN_CONFIG = {
        '1004': 1,
        '1005': 1
    }
    WL_CLIENT_ID  = 1

    CODES = generate_codes_by_config(GEN_CONFIG)
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # Code verification
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # default coupon values
    date_created = "18/Nov/2018 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    coupon_type = 4
    coupon_price = 0
    min_cart_value = 0
    total_issueable = 25000
    per_user_count = 1
    percent_discount = None
    name_prefix = 'November'
    # Insert into 'eg_coupons'
    await insert_into_eg_coupons(CODES, WL_CLIENT_ID, date_created, coupon_type, coupon_price, min_cart_value, total_issueable, per_user_count, percent_discount, name_prefix, db_commit)


async def main_type_7(db_commit):
    GEN_CONFIG = {
        '1008': 10
    }
    WL_CLIENT_ID  = 1

    CODES = generate_codes_by_config(GEN_CONFIG)
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # Code verification
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # default coupon values
    date_created = "02/Sep/2022 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    coupon_type = 7
    coupon_price = 0
    min_cart_value = 0
    total_issueable = 1
    per_user_count = 1
    percent_discount = 100
    name_prefix = 'September'
    # Insert into 'eg_coupons'
    await insert_into_eg_coupons(CODES, WL_CLIENT_ID, date_created, coupon_type, coupon_price, min_cart_value, total_issueable, per_user_count, percent_discount, name_prefix, db_commit)


async def main_type_8(db_commit):
    GEN_CONFIG = {
        '1008': 10
    }
    WL_CLIENT_ID  = 1

    CODES = generate_codes_by_config(GEN_CONFIG)
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # Code verification
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # default coupon values
    date_created = "03/Mar/2023 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    coupon_type = 8
    coupon_price = 0
    min_cart_value = 0
    total_issueable = 1
    per_user_count = 1
    percent_discount = 100
    name_prefix = 'March'
    # Insert into 'eg_coupons'
    await insert_into_eg_coupons(CODES, WL_CLIENT_ID, date_created, coupon_type, coupon_price, min_cart_value, total_issueable, per_user_count, percent_discount, name_prefix, db_commit)


async def main_type_9(db_commit):
    GEN_CONFIG = {
        '1008': 10
    }
    WL_CLIENT_ID  = 1

    CODES = generate_codes_by_config(GEN_CONFIG)
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # Code verification
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # default coupon values
    date_created = "02/Jun/2023 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    coupon_type = 9
    coupon_price = 0
    min_cart_value = 0
    total_issueable = 1
    per_user_count = 1
    percent_discount = 100
    name_prefix = 'June'
    # Insert into 'eg_coupons'
    await insert_into_eg_coupons(CODES, WL_CLIENT_ID, date_created, coupon_type, coupon_price, min_cart_value, total_issueable, per_user_count, percent_discount, name_prefix, db_commit)


async def main_type_10(db_commit):
    GEN_CONFIG = {
        '1098': 10
    }
    WL_CLIENT_ID  = 1
    CODES = generate_codes_by_config(GEN_CONFIG)
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # Code verification
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # default coupon values
    date_created = "05/Jun/2023 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    coupon_type = 10
    coupon_price = 0
    min_cart_value = 0
    total_issueable = 1
    per_user_count = 1
    percent_discount = 100
    name_prefix = 'June'
    # Insert into 'eg_coupons'
    await insert_into_eg_coupons(CODES, WL_CLIENT_ID, date_created, coupon_type, coupon_price, min_cart_value, total_issueable, per_user_count, percent_discount, name_prefix, db_commit)


async def all_package_type_3(db_commit):
    GEN_CONFIG = {
        '1008': 1
    }
    WL_CLIENT_ID = 1

    CODES = generate_codes_by_config(GEN_CONFIG)
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # Code verification
    if not verify_codes_by_config(GEN_CONFIG, CODES):
        print("PROCESS FAILED")
        sys.exit()
    else:
        print("PROCESS PASSED")

    # default coupon values
    date_created = "10/Jul/2023 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    coupon_type = 3
    coupon_price = 0
    min_cart_value = 0
    total_issueable = 1
    per_user_count = 1
    percent_discount = None
    name_prefix = 'July'
    # Insert into 'eg_coupons'
    await insert_into_eg_coupons(CODES, WL_CLIENT_ID, date_created, coupon_type, coupon_price, min_cart_value, total_issueable, per_user_count, percent_discount, name_prefix, db_commit)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main_type_9(db_commit=False))
