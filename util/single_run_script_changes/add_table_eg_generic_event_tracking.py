import asyncio, asyncpg
import dotenv, os

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


################################################################################################################
async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_generic_event_tracking (
                    ID SERIAL NOT NULL,
                    origin_wl_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    event_code INTEGER NOT NULL,
                    event_id INTEGER NOT NULL,
                    event_meta TEXT,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
                    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
                );
                '''
            await connection.execute(q)
    print(">>> Added table eg_generic_event_tracking.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())