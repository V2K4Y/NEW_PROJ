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
        
        homepage_customisation_data_list = []
        clients_list_purchased_theme_2 = [1032, 2003, 2532, 4013, 4073, 4316]
        clients_who_dont_purchased = []
        for data in db_result_homepage_customisation_data:
            customisation_data = []
            meta_value_data = escape.json_decode(data['meta_value'])
            # clients who have puchased theme 2.
            if data['client_id'] in clients_list_purchased_theme_2:
                customisation_data = [meta_value_data[0], ["1", "2"]]
                print(">> Enabling theme 2 for client ", data['client_id'])
                # clients who have purchased customisation.
                if meta_value_data[1]:
                    customisation_data.append(["2"])
                    print(">> Enabling customisation for client ", data['client_id'])
            else:
                clients_who_dont_purchased.append(data['client_id'])
            
            if customisation_data:
                homepage_customisation_data_list.append([escape.json_encode(customisation_data), data['client_id'], 'ft_allow_homepage_customization'])
        print(" >> Updated data prepared.")
        
        async with connection.transaction():
            q = '''
                UPDATE eg_whitelabel_client_features SET meta_value = $1
                WHERE client_id = $2 AND meta_key = $3;
                '''
            await connection.executemany(q, homepage_customisation_data_list)
            print(" >> Updated data inserted in db sucessfully.")

            q = "DELETE FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = ANY($2::INT[]);"
            await connection.execute(q, 'ft_allow_homepage_customization', clients_who_dont_purchased)
            print(" >> Key removed from those clients who do not purchased. Clients list :",clients_who_dont_purchased)
        
        print(">>Execution completed")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
