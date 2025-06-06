from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio
from dateutil import tz
from datetime import datetime, timedelta

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


def getFormatted(date_bought_utc_aware, validity, date_expires_utc_aware):
    return "%s --> %s days --> %s" % (date_bought_utc_aware.strftime("%d %b %Y, %I:%M:%S %p"), validity, date_expires_utc_aware.strftime("%d %b %Y, %I:%M:%S %p"))

async def main(verbose=True, db_commit=False):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = ''' 
                SELECT ID, domain
                FROM eg_whitelabel_clients
                WHERE ID NOT IN (
                    SELECT client_id
                    FROM eg_whitelabel_client_features
                    WHERE meta_key = 'ft_disable_portal'
                )
                ORDER BY ID;
                '''
            wl_clients = [_['id'] for _ in await connection.fetch(q)]
            for wid in wl_clients:
                if verbose: print('\n>> for wl_id:', wid)
                q = '''
                    SELECT UIPM.ID AS uipm_id, PT.date_created, EP.validity
                    FROM eg_%s_user_id_package_map AS UIPM
                    INNER JOIN eg_%s_payment_transactions AS PT ON PT.ID = UIPM.transaction_id
                    INNER JOIN eg_exam_packages AS EP ON EP.ID = UIPM.package_id
                    WHERE PT.date_created + (EP.validity || ' days')::interval < NOW() AT TIME ZONE 'UTC';
                    ''' % (wid, wid)
                results = await connection.fetch(q)
                if results and db_commit:
                    uipm_ids = [res['uipm_id'] for res in results]  # Extract only the integers
                    q = "DELETE FROM eg_%s_user_id_package_map WHERE ID = ANY($1::int[]);" % wid
                    await connection.execute(q, uipm_ids)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=True))