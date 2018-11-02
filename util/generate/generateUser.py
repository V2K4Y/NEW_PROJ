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

dotenv_path = join(dirname(__file__), '../../.env')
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


def hash_pass(x):
    return sha256(x.encode()).hexdigest()[:32]


def getRandomPassword():
    pwd = "%s%s" % (random.randint(1000, 9999), random.randint(1000, 9999))
    return hash_pass(pwd)[:10]

def getRandomMail():
    x = "%s@random.com" % getRandomPassword()[:8]
    fix = lambda o: chr(ord(o) + 49) if (48 <= ord(o) <= 57) else o
    x = "{0}{1}{2}{3}".format(fix(x[0]), fix(x[1]), fix(x[2]), x[3:])
    return x


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    ##############################
    USERS = [
        {
            'user_name': 'Shyam',
            'user_email': None,
            'user_pass': getRandomPassword(),
            'user_phone': '9413944792'
        },
    ]
    # Insert users data
    async with pool.acquire() as connection:
        for user in USERS:
            if user['user_email'] is None:
                user['user_email'] = getRandomMail()
            async with connection.transaction():
                x1 = "INSERT INTO eg_users (user_name, user_email, user_pass, user_phone) VALUES ($1, $2, $3, $4) RETURNING ID;"
                rid = await connection.fetchval(x1, user['user_name'], user['user_email'], hash_pass(user['user_pass']), user['user_phone'])
                x2 = "INSERT INTO eg_usermeta (user_id, meta_key, meta_value) VALUES($1, 'city', '_ _ _'), \
                                                                                    ($1, 'state', '_ _ _'), \
                                                                                    ($1, 'qualification', '_ _ _'), \
                                                                                    ($1, 'coi', '[]'), \
                                                                                    ($1, 'profile_pic', '');"
                await connection.execute(x2, rid)
                print(json.dumps(user, indent=4), '\n')
    ##############################


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())