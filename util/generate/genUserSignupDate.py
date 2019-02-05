'''
At the time of writing this utility, there was no column in "eg_users", which showed the sign up date.
So this utility, takes the most recent successfull signup attempt of an existing user, from "eg_signup_temp_session",
and generates a list of existing users by thei signup date.
'''


from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import glob, os, re
import asyncpg
import json
import asyncio, csv
import json, pickle, requests, threading
from bs4 import BeautifulSoup
from dateutil import tz
from datetime import datetime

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    data_with_signup_date = []
    data_without_signup_date = []
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Check signup date
            q = "SELECT id, user_name, user_email, user_phone FROM eg_1_users;"
            users = await connection.fetch(q)
            for user in users:
                q = "SELECT * FROM eg_1_signup_temp_session WHERE user_email=$1 AND user_phone=$2;"
                temp_sess = await connection.fetch(q, user['user_email'], user['user_phone'])
                if temp_sess:
                    # Choose the most recent attemp for successfull signup, and append in data
                    temp_sess = sorted(temp_sess, key=lambda x: x['date_created'].timestamp(), reverse=True)[0]
                    signup_date_utc = temp_sess['date_created'].replace(tzinfo=tz.gettz('UTC'))
                    signup_date_local = signup_date_utc.astimezone(tz.gettz('Asia/Kolkata')).strftime("%d %b %Y, %I:%M:%S %p")
                    '''
                    Aggregate transactiosn insight
                        1. Check if promotional coupon was used, i.e. 'EG100' & 'EG150'
                        2. Count transactions that happened without promotional coupon
                    '''
                    q = "SELECT COUNT(1) FROM eg_1_payment_transactions WHERE user_id=$1 AND coupon_id IN (10315, 10316);"
                    promotional_coupons_activated = await connection.fetchval(q, user['id'])
                    q = "SELECT COUNT(1) FROM eg_1_payment_transactions WHERE user_id=$1;"
                    total_transactions = await connection.fetchval(q, user['id'])
                    transaction_details = ""
                    if total_transactions > 0:
                        q = '''
                            SELECT EP.pack_name
                            FROM eg_1_payment_transactions  AS PT
                            INNER JOIN eg_1_user_id_package_map AS UIPM ON UIPM.transaction_id = PT.ID
                            INNER JOIN eg_exam_packages AS EP ON EP.ID = UIPM.package_id
                            WHERE PT.user_id=$1;
                            '''
                        transaction_details = ','.join([_['pack_name'] for _ in await connection.fetch(q, user['id'])])
                    # Update array
                    data_with_signup_date.append([user['id'], temp_sess['user_name'], temp_sess['user_email'], temp_sess['user_phone'], signup_date_local, total_transactions - promotional_coupons_activated, promotional_coupons_activated, transaction_details])
                else:
                    # These were system generated users, that bypassed going through the table: eg_signup_temp_session
                    data_without_signup_date.append([user['id'], user['user_name'], user['user_email'], user['user_phone'], 'NA'])


    # Sort by new signup
    data_with_signup_date.sort(key=lambda x: datetime.strptime(x[4], "%d %b %Y, %I:%M:%S %p"), reverse=True)
    with open('users.csv', 'w', encoding='utf-8') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(['User ID', 'Name', 'Email', 'Phone', 'Signup Date, Time', 'Non (EG150 & EG100) transactions made', 'EG150 & EG100 coupons used', 'Package Purchased'])
        writer.writerow([])
        writer.writerows(data_with_signup_date)
        writer.writerows(data_without_signup_date)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
