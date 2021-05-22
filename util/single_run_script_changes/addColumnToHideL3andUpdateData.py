import os, json
import asyncpg, asyncio
from asyncpg.connection import connect
from dotenv import load_dotenv
from datetime import datetime
from dateutil import tz

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_sections 
                ADD COLUMN hide_l3 TEXT;
                '''
            await connection.execute(q)

    curr_datetime = datetime.now(tz.gettz('UTC'))
    curr_datetime = curr_datetime.strftime("%Y-%m-%d %H:%M:%S")
    hide_data = {
        'date_created': curr_datetime,
        'user_id': 47,
        'reason_to_hide': "Due to Vipul's urgent requirements." 
    }
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_sections
                SET hide_l3 = $1
                WHERE ID = ANY(
                    SELECT L3.ID
                    FROM eg_sections AS L3
                    LEFT JOIN eg_sections AS L4 ON L4.parent_id=L3.ID
                    LEFT JOIN eg_1_section_subscription AS LL4 ON LL4.ID=L4.ID
                    LEFT JOIN (
                        SELECT ET.ID, ET.section_id FROM eg_tests AS ET
                        INNER JOIN eg_test_meta AS ETM ON ET.ID=ETM.ID
                        WHERE ETM.visibility=9
                    ) AS L5 ON L5.section_id=L4.ID
                    WHERE L3.level=3
                    GROUP BY L3.ID HAVING COUNT(L5.ID) = 0
                );
                '''
            await connection.execute(q, json.dumps(hide_data))

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
