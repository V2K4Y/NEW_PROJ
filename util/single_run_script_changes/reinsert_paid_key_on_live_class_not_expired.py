import asyncio
import asyncpg
from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
from tornado import escape

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main(PG_CONFIG):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], max_size=1, min_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT DISTINCT PT.origin_wl_id 
            FROM eg_global_user_transaction AS PT
            INNER JOIN eg_whitelabel_client_features AS WCF1 ON PT.origin_wl_id = WCF1.client_id AND WCF1.meta_key = $1
            LEFT JOIN eg_whitelabel_client_features AS WCF2 ON PT.origin_wl_id = WCF2.client_id AND WCF2.meta_key = $2
            WHERE PT.feature_expiry_date > NOW() AND PT.transaction_type = $3 AND WCF2.client_id IS NULL;
            '''
        db_result_client_ids = await connection.fetch(q, 'ft_allow_live_classes', 'ft_paid_zoom_account_live_class', 2)
        if db_result_client_ids:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                    VALUES ($1, $2, $3);
                    '''
                await connection.executemany(q, [[_['origin_wl_id'], 'ft_paid_zoom_account_live_class', getenv('MAX_ALLOWED_MEMBERS_POOL_ACCOUNT')] for _ in db_result_client_ids])
    print(">>> Paid live class key inserted for clients have active live class feature successfully!! \nList of clients ids : %s" % [_['origin_wl_id'] for _ in db_result_client_ids])
            

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(PG_CONFIG))


