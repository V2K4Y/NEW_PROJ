import os, re, pickle, json
from dotenv import load_dotenv
import asyncpg, asyncio

from calendar import monthrange
from datetime import datetime
from dateutil import tz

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

    year, start_month, end_month = 2018, 1, 12
    async with pool.acquire() as connection:
        for curr_month in range(start_month, end_month+1):
            cm_end_date = monthrange(year, curr_month)[1]

            cm_start_date = "{0:0>2}/{1:0>2}/{2} 00:00:00".format(1, curr_month, year)
            cm_end_date   = "{0:0>2}/{1:0>2}/{2} 23:59:59".format(cm_end_date, curr_month, year)

            cm_start_date = datetime.strptime(cm_start_date, "%d/%m/%Y %H:%M:%S").replace(tzinfo=tz.gettz('Asia/Kolkata'))
            cm_end_date   = datetime.strptime(cm_end_date, "%d/%m/%Y %H:%M:%S").replace(tzinfo=tz.gettz('Asia/Kolkata'))

            if 0:
                print("\nPeriod: %s - %s" % (cm_start_date, cm_end_date))
            else:
                print("\nPeriod:", cm_start_date.strftime("%B, %Y"))

            q = '''
                SELECT PT.*, RP.purchase_count
                FROM eg_1_payment_transactions AS PT
                INNER JOIN (
                    SELECT user_id, COUNT(1) AS purchase_count
                    FROM eg_1_payment_transactions
                    WHERE date_created <= $2 AND amount > 0
                    GROUP BY user_id
                    HAVING MAX(date_created) >= $1
                ) AS RP ON RP.user_id = PT.user_id
                WHERE PT.date_created BETWEEN $1 AND $2 AND PT.amount > 0;
                '''
            payments = await connection.fetch(q, cm_start_date, cm_end_date)
            recurring_payment_count = len(list(filter(lambda x: x['purchase_count'] > 1, payments)))

            print('   | Total Payments      :', len(payments))
            print('   | Recurring Payment   :', recurring_payment_count)
            if len(payments):
                print('   | Recurring Payment % :', round(recurring_payment_count/len(payments)*100, 2))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())