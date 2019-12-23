'''
Script to alter schema of eg_exams_subscription and move local stored images column "image_url" into global table "eg_exams"
This script is also used to add the L0 images.
'''

import os
from dotenv import load_dotenv
import asyncpg, asyncio

dotenv_path = os.path.join('../..', '.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

def seo_transform(x):
    # Keeping only alphabets, numbers and space
    t1 = ''.join([i for i in x if i.isalnum() or i == ' ' or i == '/'])
    # Remove consecutive space
    t2 = ' '.join(t1.split())
    # (Converting space and '/' to '-') and (Converting overall to lowercase)
    t3 = t2.replace(' ', '-').replace('/', '-').lower()
    return t3

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        q = "SELECT id, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
    print('>> Aggregated wl_client IDs')

    print(">> Started to update eg_exams table")
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "ALTER TABLE eg_exams ADD COLUMN image_url VARCHAR(255) DEFAULT NULL;"
            await connection.execute(q)
            # We need data of L2s that need to be moved into global table as well as the empty L0s that we are going to update with new data
            q = '''
                SELECT EE.ID, EE.exam_name, EE.level, EES.image_url
                FROM eg_exams AS EE
                INNER JOIN eg_1_exam_subscription AS EES ON EES.ID=EE.ID
                WHERE EES.image_url IS NOT NULL OR EE.level=0;
                '''
            exams = await connection.fetch(q)
            for exam in exams:
                if exam['level'] == 0:
                    image_url = '/static/images/l0_logos/%s.svg' % seo_transform(exam['exam_name'])
                else:
                    image_url = exam['image_url']
                q = "UPDATE eg_exams SET image_url=$1 WHERE ID=$2;"
                await connection.execute(q, image_url, exam['id'])

    for wlc in wl_clients:
        print(">> Started to update eg_exam_subscription table for: %s" % wlc['domain'])
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "ALTER TABLE eg_%s_exam_subscription DROP COLUMN image_url;" % wlc['id']
                await connection.execute(q)
        print(">> Updated eg_exam_subscription table for: %s" % wlc['domain'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())