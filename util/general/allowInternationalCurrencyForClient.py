from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg, asyncio


dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size = 1, max_size = 1)
    
    origin_wl_id = None
    # Currency code {1 : INR, 2 : USD, 3 : EUR}
    supported_currency_code = None

    if origin_wl_id == None or supported_currency_code == None:
        return
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT meta_key FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);"
            db_result_client_feature = await connection.fetch(q, origin_wl_id, ["ft_allow_runtime_revenue_sharing", "pg_no_paytm"])
            client_features = []
            for row in db_result_client_feature:
                client_features.append(row['meta_key'])
                if row['meta_key'] == 'ft_allow_runtime_revenue_sharing':
                    print("International currency can't be enabled!!!!\nPlease disable T+2 for the client and try again!!!!")
                    return

            if 'pg_no_paytm' not in client_features:
                print("International currency can't be enabled!!!!\nPaytm payment is enabled for the client!!!!")
                return
                
            q = '''
                INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value) 
                VALUES($1, $2, $3)
                ON CONFLICT (client_id, meta_key)
                DO NOTHING;
                '''
            await connection.execute(q, origin_wl_id, 'ft_allow_international_currency', supported_currency_code)
    
    print("International currencies updated for the client!!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())