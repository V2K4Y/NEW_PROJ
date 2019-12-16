from os import getenv
from os.path import dirname, join, exists, basename
from dotenv import load_dotenv
import asyncpg, asyncio


dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_whitelabel_client_features (
                    ID SERIAL NOT NULL,
                    client_id INTEGER NOT NULL,
                    meta_key VARCHAR(25) NOT NULL,
                    meta_value TEXT NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (client_id) REFERENCES eg_whitelabel_clients(ID),
                    UNIQUE(client_id, meta_key)
                );
                '''
            await connection.execute(q)
    print('>> Created eg_whitelabel_client_features table')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())