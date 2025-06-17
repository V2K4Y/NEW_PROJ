import os
import asyncpg
import asyncio
from dotenv import load_dotenv


dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'port': os.getenv('DB_PORT'),
    'database': os.getenv('DB_NAME')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Add column "recording_time_stats" in the table "eg_zoom_scheduled_live_classes"
            q = '''
                ALTER TABLE eg_zoom_scheduled_live_classes
                ADD COLUMN recording_time_stats TEXT DEFAULT NULL;
                '''
            await connection.execute(q)
            
            print('>>> Added "recording_time_stats" column in the table "eg_zoom_scheduled_live_classes".')


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())