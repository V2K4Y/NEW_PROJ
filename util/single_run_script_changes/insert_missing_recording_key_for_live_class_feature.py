import asyncio
import asyncpg
from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], max_size=1, min_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT DISTINCT WCF1.client_id
            FROM eg_whitelabel_client_features AS WCF1
            INNER JOIN eg_whitelabel_client_features AS WCF2 ON WCF2.client_id = WCF1.client_id AND WCF2.meta_key = $1
            INNER JOIN eg_whitelabel_client_features AS WCF3 ON WCF3.client_id = WCF2.client_id AND WCF3.meta_key = $2
            LEFT JOIN eg_whitelabel_client_features AS WCF4 ON WCF4.client_id = WCF3.client_id AND WCF4.meta_key = $3
            WHERE WCF4.client_id IS NULL;
            '''
        db_result_client_ids = await connection.fetch(q, 'ft_allow_live_classes', 'ft_paid_zoom_account_live_class', 'ft_allow_live_class_recording')
        if db_result_client_ids:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                    VALUES ($1, $2, $3);
                    '''
                await connection.executemany(q, [[_['client_id'], 'ft_allow_live_class_recording', '1'] for _ in db_result_client_ids])
    print(">>> Recording live class key inserted for clients have active live class feature successfully!! \nList of clients ids : %s" % [_['client_id'] for _ in db_result_client_ids])
            

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())


