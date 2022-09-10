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
            # Add origin_wl_id column with default value 1
            q = '''
                ALTER TABLE eg_current_news 
                ADD COLUMN origin_wl_id INTEGER, 
                ADD FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID);
                '''
            await connection.execute(q)
            q = "UPDATE eg_current_news SET origin_wl_id = 1;"
            await connection.execute(q)
            q = "ALTER TABLE eg_current_news ALTER COLUMN origin_wl_id SET NOT NULL;"
            await connection.execute(q)
            

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())