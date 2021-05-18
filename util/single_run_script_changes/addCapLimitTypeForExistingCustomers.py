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
        q = 'SELECT client_id, meta_value FROM eg_whitelabel_client_features WHERE meta_key=$1;'
        db_res = await connection.fetch(q, 'ft_upcoming_revenue_sharing')
        
        async with connection.transaction():
            for client in db_res :
                # add key to cap_value
                cap_value = json.loads(client['meta_value'])
                cap_value['cap_limit_type'] = 'transaction_amount'
                # update the revenue sharing at 
                q = '''
                    UPDATE eg_whitelabel_client_features SET meta_value=$1 WHERE client_id=$2 AND meta_key=$3;
                    '''
                await connection.execute(q, json.dumps(cap_value), client['client_id'], 'ft_upcoming_revenue_sharing')
                

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())