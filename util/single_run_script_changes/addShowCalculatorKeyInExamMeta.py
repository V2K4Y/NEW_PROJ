from os import getenv
from os.path import dirname, join, exists, basename
from dotenv import load_dotenv
import asyncpg, asyncio, json


dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    # Add 'show_calculator' key for these exam ids
    seclected_l1_ids = [303, 842]
    custom_feature = {
        'show_calculator': True
    }
    custom_feature = json.dumps(custom_feature)
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Add custom_features in eg_test_meta table
            q = 'ALTER TABLE eg_test_meta ADD COLUMN custom_features TEXT;'
            await connection.execute(q)
            q = '''
                UPDATE eg_test_meta
                SET custom_features=$1
                WHERE ID=ANY(
                    SELECT L5.ID
                    FROM eg_tests AS L5
                    INNER JOIN eg_sections AS L4 ON L4.ID=L5.section_id
                    INNER JOIN eg_exams AS L2 ON L2.ID=L4.exam_id
                    WHERE L2.parent_id=ANY($2::INT[])
                );
                '''
            await connection.execute(q, custom_feature, seclected_l1_ids)
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())