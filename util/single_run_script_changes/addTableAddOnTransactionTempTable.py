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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_whitelabel_add_on_payment_temp_session (
                    ID SERIAL NOT NULL,
                    origin_wl_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    add_on_type INTEGER NOT NULL,
                    txnid VARCHAR(255) UNIQUE NOT NULL,
                    gateway_txnid VARCHAR(255) UNIQUE NOT NULL,
                    gateway_type VARCHAR(10) NOT NULL,
                    amount NUMERIC(8, 2) NOT NULL,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY(ID),
                    FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
                );
                '''
            await connection.execute(q)
    print("'eg_whitelabel_add_on_payment_temp_session' table created.")
if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())