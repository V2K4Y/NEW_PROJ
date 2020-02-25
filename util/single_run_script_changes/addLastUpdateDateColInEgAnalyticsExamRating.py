import os, json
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get last update date
            q = "SELECT MAX(date_created) FROM eg_analytics_l2_exam_rating;"
            last_update_date = await connection.fetchval(q)

            # Add last_update_date column
            q = "ALTER TABLE eg_analytics_l2_exam_rating ADD COLUMN last_update_date TIMESTAMP WITH TIME ZONE;"
            await connection.execute(q)

            # Update "last_update_date column" with "last_update_date" value
            q = "UPDATE eg_analytics_l2_exam_rating SET last_update_date=$1;"
            await connection.execute(q, last_update_date)

            # Add "Not Null" constraint in last_update_date column
            q = "ALTER TABLE eg_analytics_l2_exam_rating ALTER COLUMN last_update_date SET NOT NULL;"
            await connection.execute(q)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())