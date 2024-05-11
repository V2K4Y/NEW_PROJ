import os
import asyncio
import asyncpg
from dotenv import load_dotenv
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = "SELECT client_id, meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1;"
        db_result_homepage_customisation_data = await connection.fetch(q, 'ft_allow_homepage_customization')
        print(" >> Homepage Customisation data fetched.")
        
        clients_who_dont_purchased = []
        for data in db_result_homepage_customisation_data:
            key_data =  escape.json_decode(data['meta_value'])
            if key_data[1] == True or key_data[1] == False:
                clients_who_dont_purchased.append(data['client_id'])
        
        async with connection.transaction():
            q = "DELETE FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = ANY($2::INT[]);"
            await connection.execute(q, 'ft_allow_homepage_customization', clients_who_dont_purchased)
        print(" >> Key removed from those clients who do not purchased. Clients list :",clients_who_dont_purchased)
            
        print(">>Execution completed")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
