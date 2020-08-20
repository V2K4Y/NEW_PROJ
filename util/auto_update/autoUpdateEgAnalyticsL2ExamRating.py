from os import getenv, path
from datetime import datetime, timezone

import asyncpg
import asyncio

from dotenv import load_dotenv

dotenv_path = path.join(path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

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
    eg_hosttable_prefix = 1

    async with pool.acquire() as connection:
        # "last_update_date" is used to filter data for which data is already calculated. We will only use data for newly created records and insert data for the same.
        # Since the data is calculated from the "last_updated_date", so the data which is on the same time as last_updated_date will get conflict on insertion, this is
        # done so as to update user_rating for this time. Because we don't want data for the window, while the script is running, get missed.

        q = "SELECT MAX(date_created) FROM eg_analytics_l2_exam_rating;"
        last_updated_date = await connection.fetchval(q)

        optional_q, optional_q_args = [], []
        if last_updated_date is not None:
            q = "UR.date_submitted >= $1"
            optional_q.append(q)
            optional_q_args.append(last_updated_date)

        # Merge the cases
        optional_q = ' AND '.join(optional_q)
        mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
        ###################################################

        q = '''
            SELECT L2.ID AS l2_id, DATE_TRUNC('hour', UR.date_submitted at time zone '-05:30') AS truncated_date, AVG(UR.test_rating) AS avg_rating, COUNT(1) AS user_count
            FROM eg_%s_user_report AS UR
            INNER JOIN eg_tests AS L5 ON L5.ID=UR.test_id
            INNER JOIN eg_sections AS L4 ON L5.section_id=L4.ID
            INNER JOIN eg_exams AS L2 ON L2.ID=L4.exam_id
            WHERE UR.test_rating IS NOT NULL AND UR.test_rating > 0 %s
            GROUP BY l2_id, truncated_date
            ORDER BY truncated_date, l2_id;
            ''' % (eg_hosttable_prefix, mod_optional_q)

        res = await connection.fetch(q, *optional_q_args)

    current_update_time = datetime.utcnow().replace(tzinfo=timezone.utc)
    insert_data_rows = [(_['l2_id'], _['avg_rating'], _['user_count'], _['truncated_date'], current_update_time) for _ in res]
    batch_size = 500

    for st_idx in range(0, len(insert_data_rows), batch_size):
        insert_rows_batch = insert_data_rows[st_idx : st_idx + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_analytics_l2_exam_rating (l2_id, user_rating, user_count, date_created, last_update_date) VALUES($1, $2, $3, $4, $5)
                    ON CONFLICT (l2_id, date_created)
                    DO UPDATE SET user_rating=$2, user_count=$3, last_update_date=$5;
                    '''
                await connection.executemany(q, insert_rows_batch)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())