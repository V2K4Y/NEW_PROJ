from dotenv import load_dotenv
import asyncpg, asyncio
import os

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                print('>> Taking data from domain: %s' % wlc['domain'])
                async with connection.transaction():
                    q = '''
                        INSERT INTO all_wl_client_payment_transactions(
                            local_primary_key, origin_wl_id, amount, date_created
                            )
                            SELECT ID, $1, amount, date_created
                            FROM eg_%s_payment_transactions
                            WHERE ID NOT IN (
                                SELECT local_primary_key
                                FROM all_wl_client_payment_transactions
                                WHERE origin_wl_id=$1
                            )
                        ''' % wlc['id']
                    await connection.execute(q, wlc['id'])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())