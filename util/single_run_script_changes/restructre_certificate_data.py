import os
import asyncio
import asyncpg
from dotenv import load_dotenv
from tornado.web import escape

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT client_id, meta_value FROM eg_whitelabel_client_meta
            WHERE meta_key = $1
            '''
        all_clients_certificate_data = await connection.fetch(q, 'certificate_data')

        restructured_all_clients_certificate_data = [[escape.json_encode([escape.json_decode(certificate_data['meta_value'])]), certificate_data['client_id'], 'certificate_data'] for certificate_data in all_clients_certificate_data]

        async with connection.transaction():
            q = '''
                UPDATE eg_whitelabel_client_meta
                SET meta_value= $1
                WHERE client_id = $2 AND meta_key = $3;
                '''
            await connection.executemany(q, restructured_all_clients_certificate_data)
    print(">> Certificate data resturctured.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())