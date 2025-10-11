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

pt4_data = {'30': 49,'90': 99,'180': 199,'365': 299}

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    async with pool.acquire() as connection:
            q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
            row = await connection.fetchrow(q, 'default_base_price_sharing_prices_map')
            if not row:
                print(">> 'default_base_price_sharing_prices_map' not found in eg_general_configurations_data.")
                return
            
            meta_value = row['meta_value']
            data = escape.json_decode(meta_value)
            if 'model_breakdown' not in data:
                print(">> 'model_breakdown' key not found in the meta_value.")
                return
            
            if 'PT_4' not in data['model_breakdown']:
                data['model_breakdown']['PT_4'] = pt4_data

            async with connection.transaction():
                q = "UPDATE eg_general_configurations_data SET meta_value = $2 WHERE meta_key = $1;"
                await connection.execute(q, 'default_base_price_sharing_prices_map', escape.json_encode(data))

    print(">>Successfully added 'PT_4' inside model_breakdown for default_base_price_sharing_prices_map.")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())