import os, json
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
        async with connection.transaction():
            WHITELABEL_PRIVILEDGE_CLIENT_ID = int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))
            q = "SELECT ARRAY_AGG(client_id) FROM eg_whitelabel_client_features WHERE meta_key = $1;"
            wl_clients = await connection.fetchval(q, 'ft_allow_erp')
            
            for wl_client in wl_clients:
                if wl_client == WHITELABEL_PRIVILEDGE_CLIENT_ID:
                    continue
                
                q = "UPDATE eg_%s_users SET access_level = $1 WHERE access_level = $2;" % wl_client
                await connection.execute(q, 7, 6)
                print("Teacher access level set 7 for client", wl_client)
                
            print("Teacher access level successfully set 7 for all client")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())