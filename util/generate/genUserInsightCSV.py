from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import glob, os
import csv
from hashlib import sha256
import random
from werkzeug.utils import secure_filename

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

import asyncpg
import json
import aiohttp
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

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    with open('user_insight.csv', 'w') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(['USER NAME', 'PHONE NO.', 'TESTS GIVEN', 'COURSES OF INTEREST'])
        writer.writerow([])
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, user_name, user_phone FROM eg_users;"
                us_data = await connection.fetch(q)
                for user in us_data:
                    # Tests given
                    q = "SELECT COUNT(1) FROM eg_user_report WHERE user_id=$1"
                    tets_count = await connection.fetchval(q, user['id'])
                    # COI
                    q = "SELECT meta_value FROM eg_usermeta WHERE user_id=$1 AND meta_key='coi';"
                    meta = await connection.fetchval(q, user['id'])
                    coi, coi_names = ','.join(map(str, json.loads(meta))), ''
                    if coi:
                        # COI NAMES
                        q = "SELECT exam_name FROM eg_exams WHERE level=1 AND ID IN (%s)" % coi
                        coi_names = [i['exam_name'] for i in await connection.fetch(q)]
                    writer.writerow([user['user_name'], user['user_phone'], tets_count, ','.join(coi_names)])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())