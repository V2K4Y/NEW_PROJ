from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg
import asyncio

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'port': getenv('DB_PORT'),
    'database': getenv('DB_NAME')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    is_stg = False
    if not is_stg:
        print("Not staging environment. Please update 'razor_pay_credentials_psa' for live credentials and toggle is_stg before running on live. Exiting...")
        return

    razor_pay_credentials_psa = (
        ('razor_pay_credentials_psa_key', 'rzp_test_K4XaBAq39Mg65g'),
        ('razor_pay_credentials_psa_secret', 'u2JgGsRce6yRxEWsl49Zdjb7')
    )

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_general_configurations_data (meta_key, meta_value)
                VALUES ($1, $2);
                '''
            await connection.executemany(q, razor_pay_credentials_psa)
        print("Razor pay credentials inserted successfully")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
