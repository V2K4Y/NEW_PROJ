import os, dotenv, csv
import asyncpg, asyncio
from dateutil import tz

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

LIVE_CLASS_TRANSACTION_TYPE = 2


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT WC.ID, WC.domain, (ARRAY_AGG(GUFT.feature_expiry_date ORDER BY GUFT.date_created DESC))[1] AS expiry_date
            FROM eg_global_user_transaction AS GUFT
            INNER JOIN eg_whitelabel_clients AS WC ON WC.ID = GUFT.origin_wl_id
            WHERE GUFT.feature_expiry_date < NOW() AND GUFT.transaction_type = $1
            GROUP BY WC.ID;
            '''
        db_result_clients_live_class_expired_data = await connection.fetch(q, LIVE_CLASS_TRANSACTION_TYPE)
        live_class_expired_client_data = [(client_data['id'], client_data['domain'], client_data['expiry_date'].astimezone(tz.gettz('Asia/Kolkata')).strftime("%Y-%m-%d")) for client_data in db_result_clients_live_class_expired_data]
        if live_class_expired_client_data:
            with open('live_class_feature_expired_client_data.csv', 'w', newline='\n') as csv_file:
                csv_writer = csv.writer(csv_file)
                csv_writer.writerow(("Client ID", "Domain", "Live Class Feature Expiry Date"))
                csv_writer.writerows(live_class_expired_client_data)

    print(">>> Clients data csv generated whose live class features expired.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())