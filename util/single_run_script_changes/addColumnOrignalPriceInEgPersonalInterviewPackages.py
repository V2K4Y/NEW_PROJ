import os
from dotenv import load_dotenv
import asyncpg, asyncio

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
            # adding orig_price column
            q = '''
                ALTER TABLE eg_personal_interview_packages
                ADD COLUMN orig_price NUMERIC(7, 2);
                ''' 
            await connection.execute(q)

            q = '''
                UPDATE eg_personal_interview_packages
                SET orig_price = subquery.curr_price + $1
                FROM (
                    SELECT ID, curr_price
                    FROM eg_personal_interview_packages
                    WHERE pi_sessions_count = $2
                ) AS subquery
                WHERE eg_personal_interview_packages.ID = subquery.ID;
                '''
            await connection.executemany(q, [[300, 1], [800, 3], [1300,5]])

            q = 'ALTER TABLE eg_personal_interview_packages ALTER COLUMN orig_price SET NOT NULL;'
            await connection.execute(q)

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
