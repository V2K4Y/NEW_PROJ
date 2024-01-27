import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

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

# Default base price of packages.
base_price_share_model_prices = {
    'model_breakdown' : {
        # Prestigious
        'PT_1': {
            '30': 199, '90': 399, '180': 599, '365': 699
        },
        # Non-Prestigious
        'PT_2': {
            '30': 99, '90': 199, '180': 299, '365': 499
        },
        # Mega Package
        'PT_3': {
            '30': 149, '90': 249, '180': 449, '365': 599
        },
        # Premium Package
        'PT_6': {
            '30': 299, '90': 499, '180': 699, '365': 899
        },
    },
    'uncovered_packs_breakdown' : {
        # Combined multiple L2s package
        'PT_11': {
            '30': 199, '90': 399, '180': 599, '365': 699
        },
        # Online test package
        'PT_40': {
            '30': 99, '90': 199, '180': 299, '365': 499
        },
        # L2 Base packages
        'PT_4': {
            '30': 49, '90': 99, '180': 199, '365': 299
        },
        # Live Class Course Package
        'PT_3000': {
            '365' : 200
        },
        # Video Course Package
        'PT_1000': {
            '365' : 200
        },
        # E-Book Course Package
        'PT_2000': {
            '365' : 50
        }
    }
}


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Insert duplicate_video features into eg_general_configurations_data
            q = "INSERT INTO eg_general_configurations_data (meta_key, meta_value) VALUES($1, $2);"
            await connection.execute(q, 'default_base_price_sharing_prices_map', escape.json_encode(base_price_share_model_prices))

    print(">>Base price sharing modal base prices has been inserted into eg_general_configurations_data successfully.")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())