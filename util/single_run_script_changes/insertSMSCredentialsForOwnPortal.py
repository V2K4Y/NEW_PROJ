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


################################################################################################################
async def main(PG_CONFIG):
    data = {"gateway_credentials":{"agent_code":1,"access_key":"ck2ljhe5m000237qof9bj8ujv","sender_id":"EDUGOR"},"sms_template_ids":{"1":"1707161199947851246","2":"1707161200136619897", "3":"1707161175636451772"}}
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], max_size=1, min_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_meta(meta_value, meta_key, client_id)
                VALUES($1, $2, $3)
                ON CONFLICT(meta_key, client_id) DO UPDATE
                SET meta_value=$1;
                '''
            await connection.execute(q, escape.json_encode(data), 'sms_cred_and_templates', 1)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(PG_CONFIG))


