import os, dotenv, csv
import asyncpg, asyncio
from datetime import datetime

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

CUTOFF_DATE = datetime.strptime("29-05-2024 +0530", "%d-%m-%Y %z")

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT zoom_meeting_host_email, meeting_scheduled_date::date AS class_date, COUNT(1) AS class_count
            FROM eg_zoom_scheduled_live_classes
            WHERE zoom_meeting_host_email IN ('ramjari01@gmail.com', 'ashutosh00915@gmail.com',  'Everseamazing@claudette31.store', 'Youareeverse@claudette31.store', 'vibhor.tiwari1712@gmail.com', 'dfpto@idkxyy.uno', 'uk7ru@idkxyy.uno')
            AND meeting_scheduled_date > $1
            GROUP BY zoom_meeting_host_email, class_date
            ORDER BY class_date;
            '''
        db_result_new_accounts_data = await connection.fetch(q, CUTOFF_DATE)
        new_account_data = [(account_data['zoom_meeting_host_email'], account_data['class_date'], account_data['class_count'], False) for account_data in db_result_new_accounts_data]
        q = '''
            SELECT zoom_meeting_host_email, meeting_scheduled_date::date AS class_date, COUNT(1) AS class_count
            FROM eg_zoom_scheduled_live_classes
            WHERE zoom_meeting_host_email NOT IN ('ramjari01@gmail.com', 'ashutosh00915@gmail.com',  'Everseamazing@claudette31.store', 'Youareeverse@claudette31.store', 'vibhor.tiwari1712@gmail.com', 'dfpto@idkxyy.uno', 'uk7ru@idkxyy.uno')
            AND meeting_scheduled_date > $1
            GROUP BY zoom_meeting_host_email, class_date
            ORDER BY class_date;
            '''
        db_result_old_accounts_data = await connection.fetch(q, CUTOFF_DATE)
        old_account_data = [(account_data['zoom_meeting_host_email'], account_data['class_date'], account_data['class_count'], True) for account_data in db_result_old_accounts_data]
    with open('zoom_accounts_usage_tracking_report.csv', 'w', newline='\n') as csv_file:
        csv_writer = csv.writer(csv_file)
        csv_writer.writerow(("Account Email", "Date", "Live Classes Count", "Is Our License"))
        csv_writer.writerows(new_account_data)
        csv_writer.writerows(old_account_data)

    print(">>> zoom_accounts_usage_tracking_report.csv generated successfully.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())