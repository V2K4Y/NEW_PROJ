'''
This script id extremely task specific, to create users that were given wrong credntials for Re.1 special package.
It shouldn't be used otherwise.
'''


from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import glob, os
import csv
from hashlib import sha256
import random

dotenv_path = join(dirname(__file__), '../.env')
load_dotenv(dotenv_path)

import asyncpg
import json

import asyncio

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


BANNED = ['Palak Dixit', 'Reena Raj', ]
BANNED_NOS = [  '8923425376',
                '8779904479',
                '7509337653',
                '6204768494',
                '8105871678',
                '7981499608',
                '7073749277',
                '6396583499',
                '8279809288',
                '9559920572',
                '8847894815'
            ]


def hash_pass(x):
    return sha256(x.encode()).hexdigest()[:32]


def getMail(password):
    x = "%s@random.com" % sha256(password.encode()).hexdigest()[:8]
    fix = lambda o: chr(ord(o) + 49) if (48 <= ord(o) <= 57) else o
    x = "{0}{1}{2}{3}".format(fix(x[0]), fix(x[1]), fix(x[2]), x[3:])
    return x


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    ##############################

    path = 'Test-Series-Users.csv'
    rows = []

    with open(path, 'r', encoding='utf-8') as f:
        reader = csv.reader(f)
        rows = [r for r in reader]

    # Pre-processing
    p_rows = rows[3:]
    for idx, r in enumerate(p_rows):
        p_rows[idx] = r[2:]

    token = 1001
    data = []
    for i in p_rows:
        name = "{0} {1}".format(i[0].strip(), i[1].strip()).title()
        phone = i[2].strip()

        ##############################
        skip = False
        for b in BANNED:
            if b in name:
                print('*************\nSKIPPED : %s\n*************' % name)
                skip = True
                break
        for bp in BANNED_NOS:
            if bp == phone:
                print('*************\nSKIPPED : %s\n*************' % name)
                skip = True
                break
        if skip:
            continue
        ##############################

        password = "%s%s" % (random.randint(1000, 9999), random.randint(1000, 9999))
        mail = getMail(password)
        token += 1
        data.append([name, mail, password, phone])

    ##############################

    if 1:
        x = [repr(i[3]) for i in data]
        print("SELECT * FROM eg_users WHERE user_phone in (%s);" % ','.join(x))
    else:
        # Insert users data
        async with pool.acquire() as connection:
            for i in data:
                async with connection.transaction():
                    x1 = "INSERT INTO eg_users (user_name, user_email, user_pass, user_phone) VALUES ($1, $2, $3, $4) RETURNING ID;"
                    rid = await connection.fetchval(x1, i[0], i[1], hash_pass(i[2]), i[3])
                    x2 = "INSERT INTO eg_usermeta (user_id, meta_key, meta_value) VALUES($1, 'city', '_ _ _'), \
                                                                                        ($1, 'state', '_ _ _'), \
                                                                                        ($1, 'qualification', '_ _ _'), \
                                                                                        ($1, 'coi', '[]'), \
                                                                                        ($1, 'profile_pic', '');"
                    await connection.execute(x2, rid)
    for i in data:
        print(i)
    ##############################


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())