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
        admin_count_list =[]
        q = '''
            SELECT ID
            FROM eg_whitelabel_clients
            WHERE ID != 1 
            ORDER BY ID;
            '''
        wl_clients = await connection.fetch(q)
        for wlc in wl_clients:
            q = '''
                SELECT COUNT(1)
                FROM eg_%s_users
                WHERE access_level != 9 AND user_email != $1;
                ''' % wlc['id']
            admin_count = await connection.fetchval(q, 'admin2@testseries.com')
            if int(admin_count) > 1:
                admin_count_list.append([wlc['id'], 'ft_allow_sub_admin_access', str(admin_count - 1)])
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                VALUES($1, $2, $3)
                '''
            await connection.executemany(q, admin_count_list)
    print(">>> Sub admin access role data inserted successfully.")
if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())