import os, csv
from dotenv import load_dotenv
import asyncpg, asyncio

from calendar import monthrange
from datetime import datetime
from dateutil import tz
from collections import OrderedDict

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


async def generalRecurringPayment():
    '''
    Estimates how many payments in the current month were made by recurring users
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    year = 2019
    start_month, end_month = 1, 12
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


async def currentMonthFirstTimePaymentAndSameUserPaymentInSubsequentMonths():
    '''
    Generates recurring payment 2D matrix by tracking users who made first time payment in current month and their purchase in subsequent months.
    E.g.: Users who made made their first purchase in January, we will plot their purchases in subsequent months.
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    year = 2019
    monthFormatter = lambda start_datetimestamp: start_datetimestamp.strftime("%B")
    def getMonthStartEndTimestamp(month, year):
        # Calculate start date
        start_date = "{0:0>2}/{1:0>2}/{2} 00:00:00".format(1, month, year)
        start_date = datetime.strptime(start_date, "%d/%m/%Y %H:%M:%S").replace(tzinfo=tz.gettz('Asia/Kolkata'))

        # Calculate end date
        end_date = monthrange(year, month)[1]
        end_date = "{0:0>2}/{1:0>2}/{2} 23:59:59".format(end_date, month, year)
        end_date = datetime.strptime(end_date, "%d/%m/%Y %H:%M:%S").replace(tzinfo=tz.gettz('Asia/Kolkata'))
        return start_date, end_date

    start_month, end_month = 1, 12
    insight = OrderedDict()

    async with pool.acquire() as connection:
        for start_month in range(start_month, end_month+1):
            start_month_start_date, start_month_end_date = getMonthStartEndTimestamp(start_month, year)
            formatted_start_month = monthFormatter(start_month_start_date)
            insight[formatted_start_month] = OrderedDict()

            # Get user ids who made their first purchase in "start_month"
            q = '''
                SELECT user_id, COUNT(1) AS purchase_count
                FROM eg_1_payment_transactions
                WHERE date_created <= $2
                      AND amount > 0
                GROUP BY user_id
                HAVING MIN(date_created) >= $1
                '''
            user_ids_who_first_bought_in_start_month = [row['user_id'] for row in await connection.fetch(q, start_month_start_date, start_month_end_date)]

            # Check how many of these users made purchases in "curr_month"
            for curr_month in range(1, end_month+1):
                curr_month_start_date, curr_month_end_date = getMonthStartEndTimestamp(curr_month, year)
                formatted_curr_month = monthFormatter(curr_month_start_date)
                if curr_month < start_month:
                    insight[formatted_start_month][formatted_curr_month] = 0
                    continue

                q = '''
                    SELECT DISTINCT ON (user_id)
                           user_id
                    FROM eg_1_payment_transactions
                    WHERE date_created BETWEEN $1 AND $2
                          AND amount > 0
                          AND user_id = ANY($3::int[]);
                    '''
                user_ids_who_first_bought_in_start_and_in_current_month = await connection.fetch(q, curr_month_start_date, curr_month_end_date, user_ids_who_first_bought_in_start_month)
                insight[formatted_start_month][formatted_curr_month] = len(user_ids_who_first_bought_in_start_and_in_current_month)

        # Define DS to hold output
        csv_rows = []

        # Add 1st row
        curr_row = [""] + list(insight.keys())
        csv_rows.append(curr_row)

        # Add subsequent rows
        for start_month, start_month_data in insight.items():
            curr_row = [start_month] + list(start_month_data.values())
            csv_rows.append(curr_row)

        # Print CSV
        with open('current_month_first_time_payment_and_same_user_payment_in_subsequent_months_%s.csv' % year, 'w') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerows(csv_rows)


async def currentMonthUserSignupAndPaymentInSubsequentMonths():
    '''
    Generates recurring payment 2D matrix by tracking users who signed up in current month and their purchase in subsequent months.
    E.g.: Users who made signed-up in January, we will plot their purchases in subsequent months.
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    year = 2019
    monthFormatter = lambda start_datetimestamp: start_datetimestamp.strftime("%B")
    def getMonthStartEndTimestamp(month, year):
        # Calculate start date
        start_date = "{0:0>2}/{1:0>2}/{2} 00:00:00".format(1, month, year)
        start_date = datetime.strptime(start_date, "%d/%m/%Y %H:%M:%S").replace(tzinfo=tz.gettz('Asia/Kolkata'))

        # Calculate end date
        end_date = monthrange(year, month)[1]
        end_date = "{0:0>2}/{1:0>2}/{2} 23:59:59".format(end_date, month, year)
        end_date = datetime.strptime(end_date, "%d/%m/%Y %H:%M:%S").replace(tzinfo=tz.gettz('Asia/Kolkata'))
        return start_date, end_date

    start_month, end_month = 1, 12
    insight = OrderedDict()

    async with pool.acquire() as connection:
        for start_month in range(start_month, end_month+1):
            start_month_start_date, start_month_end_date = getMonthStartEndTimestamp(start_month, year)
            formatted_start_month = monthFormatter(start_month_start_date)
            insight[formatted_start_month] = OrderedDict()

            # Get user ids who signed-up in "start_month"
            q = "SELECT ID FROM eg_1_users WHERE date_created BETWEEN $1 AND $2;"
            user_ids_who_signed_in_start_month = [row['id'] for row in await connection.fetch(q, start_month_start_date, start_month_end_date)]

            # Check how many of these users made purchases in "curr_month"
            for curr_month in range(1, end_month+1):
                curr_month_start_date, curr_month_end_date = getMonthStartEndTimestamp(curr_month, year)
                formatted_curr_month = monthFormatter(curr_month_start_date)
                if curr_month < start_month:
                    insight[formatted_start_month][formatted_curr_month] = 0
                    continue

                q = '''
                    SELECT DISTINCT ON (user_id)
                           user_id
                    FROM eg_1_payment_transactions
                    WHERE date_created BETWEEN $1 AND $2
                          AND amount > 0
                          AND user_id = ANY($3::int[]);
                    '''
                user_ids_who_signed_in_start_month_and_purchased_in_current_month = await connection.fetch(q, curr_month_start_date, curr_month_end_date, user_ids_who_signed_in_start_month)
                insight[formatted_start_month][formatted_curr_month] = len(user_ids_who_signed_in_start_month_and_purchased_in_current_month)

        # Define DS to hold output
        csv_rows = []

        # Add 1st row
        curr_row = [""] + list(insight.keys())
        csv_rows.append(curr_row)

        # Add subsequent rows
        for start_month, start_month_data in insight.items():
            curr_row = [start_month] + list(start_month_data.values())
            csv_rows.append(curr_row)

        # Print CSV
        with open('current_month_user_signup_and_same_user_payment_in_subsequent_months_%s.csv' % year, 'w') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerows(csv_rows)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(currentMonthFirstTimePaymentAndSameUserPaymentInSubsequentMonths())