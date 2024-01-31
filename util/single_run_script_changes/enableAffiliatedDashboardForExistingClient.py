import os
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
        q = "SELECT ID FROM eg_whitelabel_clients;"
        db_result_client_ids = await connection.fetch(q)
       
        affiliated_dashboard_counts_list = []
        for client_id in db_result_client_ids:
            print("Checking for client id : ", client_id['id'])
            q = "SELECT COUNT(DISTINCT(alloted_user_id)) FROM eg_%s_coupons WHERE alloted_user_id IS NOT NULL AND coupongroup_id = $1;" % client_id['id']
            dashboard_alloted_users_count = await connection.fetchval(q, 44)

            if dashboard_alloted_users_count > 0:
                affiliated_dashboard_counts_list.append([client_id['id'], 'ft_allow_affiliated_dashboard', str(dashboard_alloted_users_count)])
                print("Key Inserting for client id:", client_id['id'])
            
        if affiliated_dashboard_counts_list:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                    VALUES($1, $2, $3);
                    '''
                await connection.executemany(q, affiliated_dashboard_counts_list)

    print(">> Affiliated Dashboard Key inserted for existing clients")
    

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
