from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size = 1, max_size = 1)
    
    stripe_ceredentials = {'stripe_secret_key': None, 'stripe_publishable_key': None}
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_general_configurations_data
                (meta_key, meta_value)
                VALUES ($1, $2);
                '''
            await connection.execute(q, 'edugorilla_stripe_ceredentials', escape.json_encode(stripe_ceredentials))
        print("Stripe ceredentials inserted successfully")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())