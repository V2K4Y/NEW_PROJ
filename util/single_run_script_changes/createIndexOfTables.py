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
            print("Creating index for table eg_zoom_scheduled_live_classes")
            q = "CREATE INDEX ON eg_zoom_scheduled_live_classes(meeting_scheduled_date);"
            await connection.execute(q)

            print("Creating index for table eg_whitelabel_client_meta")
            q = "CREATE INDEX ON eg_whitelabel_client_meta(client_id);"
            await connection.execute(q)

            print("Creating index for table eg_whitelabel_clients")
            q = "CREATE INDEX ON eg_whitelabel_clients(date_created);"
            await connection.execute(q)

            print("Creating index for table eg_video_courses")
            q = "CREATE INDEX ON eg_video_courses(origin_wl_id);"
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
