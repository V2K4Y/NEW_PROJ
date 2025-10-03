import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado import escape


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
    """
    update base price for all l2 packages
    """
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = 'default_base_price_sharing_prices_map';
            '''
        db_result_default_base_price_sharing_prices_map = await connection.fetchval(q)
        default_base_price_sharing_prices_map = escape.json_decode(db_result_default_base_price_sharing_prices_map)
        default_base_price_sharing_prices_map["model_breakdown"]["PT_5"] = {"90": 199, "180": 299, "30": 99, "365": 499}
        new_default_base_price_sharing_prices_map = escape.json_encode(default_base_price_sharing_prices_map)

        async with connection.transaction():
            q = '''
                UPDATE eg_general_configurations_data
                SET meta_value = $1
                WHERE meta_key = 'default_base_price_sharing_prices_map';
                '''
            await connection.execute(q, new_default_base_price_sharing_prices_map)
            
    print('Modal Breakdown is updated')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())