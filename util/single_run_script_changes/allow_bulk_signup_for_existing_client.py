from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg
import asyncio

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (
    PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    bulk_import_enabled_client  = ['testseries.smartprepindia.com', 'exam.campuscredentials.com', 'demo-site-bf54c8.edugorilla.com', 'indianexams.online', 'fica.ind.in', 'portal.fifthforce.in', 'collagenation.in', 'edulivven.in', 'testprep.ilrnu.com', 'onlineeducation.spims.in', 'g9learning.com', 'rankindia.co.in', 'assess.skilltej.com', 'elfacademia.com', 'galnganexam.com', 'adarshscienceclasses.com', 'successmitra.com', 'paperkeeda.com', 'examkendra.com']
    async with pool.acquire() as connection:
        q = '''
            SELECT ID
            FROM eg_whitelabel_clients
            WHERE domain = ANY($1::TEXT[]);
            '''
        db_result_client_ids = await connection.fetch(q, bulk_import_enabled_client)
        add_client_feature_values = [[_['id'], 'ft_allow_bulk_signup', '1'] for _ in db_result_client_ids]
        async with connection.transaction():
            q = 'INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3);'
            await connection.executemany(q, add_client_feature_values)

    print('>>> This feature is enabled successfully for the existing clients.')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
