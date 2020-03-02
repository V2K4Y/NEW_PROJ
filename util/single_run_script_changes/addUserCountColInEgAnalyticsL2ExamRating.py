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
    eg_hosttable_prefix = 1

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Add "user_count" column in eg_analytics_l2_exam_rating table
            q = "ALTER TABLE eg_analytics_l2_exam_rating ADD COLUMN user_count INTEGER;"
            await connection.execute(q)

        q = '''
            SELECT L2.ID AS l2_id, DATE_TRUNC('hour', UR.date_submitted at time zone '-05:30') AS truncated_date, COUNT(1) AS user_count
            FROM eg_%s_user_report AS UR
            INNER JOIN eg_tests AS L5 ON L5.ID=UR.test_id
            INNER JOIN eg_sections AS L4 ON L5.section_id=L4.ID
            INNER JOIN eg_exams AS L2 ON L2.ID=L4.exam_id
            WHERE UR.test_rating IS NOT NULL
            GROUP BY l2_id, truncated_date
            ORDER BY truncated_date, l2_id;
            ''' % eg_hosttable_prefix
        res = await connection.fetch(q)

    update_db_rows = [(_['user_count'], _['l2_id'], _['truncated_date']) for _ in res]
    batch_size = 500
    for st_idx in range(0, len(update_db_rows), batch_size):
        update_rows_batch = update_db_rows[st_idx : st_idx + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                # update "user_count" column with their respective value
                q = "UPDATE eg_analytics_l2_exam_rating SET user_count=$1 WHERE l2_id=$2 AND date_created=$3;"
                await connection.executemany(q, update_rows_batch)

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Add "NOT NULL" constraint in "user_count" column
            q = "ALTER TABLE eg_analytics_l2_exam_rating ALTER COLUMN user_count SET NOT NULL;"
            await connection.execute(q)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())