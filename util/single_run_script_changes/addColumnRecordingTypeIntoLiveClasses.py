import os, dotenv
import asyncio, asyncpg

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_zoom_scheduled_live_classes
                ADD COLUMN recording_type NUMERIC(1);
                '''
            await connection.execute(q)

            # Setting previous scheduled meeting to video recording.
            q = "UPDATE eg_zoom_scheduled_live_classes SET recording_type = 2 WHERE recording_enabled;"
            await connection.execute(q)
    print(">> Added column for recording_type in eg_zoom_scheduled_live_classes!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())