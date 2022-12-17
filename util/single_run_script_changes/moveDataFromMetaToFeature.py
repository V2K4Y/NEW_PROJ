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
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features(meta_value, meta_key, client_id)
                SELECT meta_value, meta_key, client_id
                FROM eg_whitelabel_client_meta
                WHERE meta_key = $1;
                '''
            await connection.execute(q, 'sms_cred_and_templates')
            q = "DELETE FROM eg_whitelabel_client_meta WHERE meta_key = $1"
            await connection.execute(q, 'sms_cred_and_templates')
            print("Data moved!!")
            

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(PG_CONFIG))


