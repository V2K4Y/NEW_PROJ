import os, dotenv
import asyncpg, asyncio
from tornado import escape

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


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

    client_id = 1
    meta_key = 'sms_cred_and_templates'
    async with pool.acquire() as connection:
        q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id = $1 AND meta_key = $2;"
        sms_cred_and_templates_ds = await connection.fetchval(q, client_id, meta_key)
        sms_cred_and_templates_ds = escape.json_decode(sms_cred_and_templates_ds)
        sms_cred_and_templates_ds['sms_template_ids']['2'] = 1707161200114367317

        async with connection.transaction():
            q = '''
                UPDATE eg_whitelabel_client_meta
                SET meta_value = $1
                WHERE client_id = $2 AND meta_key = $3;
                '''
            await connection.execute(q, escape.json_encode(sms_cred_and_templates_ds), client_id, meta_key)

    print(">>> SMS template ID successfully updated!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())