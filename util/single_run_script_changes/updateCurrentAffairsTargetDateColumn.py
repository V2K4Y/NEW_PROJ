import os
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime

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
        q = "SELECT title_1, id FROM eg_current_affairs ORDER BY ID"

        res = await connection.fetch(q)
        target_date_all_row = []
        for title in res:
            if "&" in title['title_1']:
                target_date = title['title_1'].split("-")[1].strip().split("&")
                target_date = target_date[0][:-4] + target_date[1]
            else:
                target_date = title['title_1'].split("-")[1].strip()
            target_date = datetime.strptime(target_date, '%B %d %Y')
            target_date_all_row.append([target_date, title['id']])
        async with connection.transaction():
            q = 'UPDATE eg_current_affairs as CA SET target_date=$1 WHERE ID=$2'
            await connection.executemany(q, target_date_all_row)

        async with connection.transaction():
            q = '''
                ALTER TABLE eg_current_affairs ALTER COLUMN target_date SET NOT NULL;
                '''
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())