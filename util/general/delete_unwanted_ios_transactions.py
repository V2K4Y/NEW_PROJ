import os, dotenv, json, asyncpg, csv, asyncio
from datetime import datetime, timedelta

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])



async def deleteGlobalApplePaymentransactionsNotInLocalTable():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    global_table_delete_ids = []
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT origin_wl_id, ARRAY_AGG(ID) AS primary_key_array, ARRAY_AGG(local_primary_key) AS local_primary_key_array
                FROM all_wl_client_payment_transactions
                WHERE is_settled IS NOT NULL
                GROUP BY origin_wl_id;
                '''
            db_result_array = await connection.fetch(q)

            for db_row in db_result_array:
                for idx_array, local_primary_key in enumerate(db_row['local_primary_key_array']):
                    q = "SELECT ID FROM eg_%s_payment_transactions WHERE ID = $1;" % db_row['origin_wl_id']
                    if await connection.fetchval(q, local_primary_key) is None:
                        global_table_delete_ids.append(db_row['primary_key_array'][idx_array])
                        if 0:
                            q = "DELETE FROM all_wl_client_payment_transactions WHERE ID = $1;"
                            await connection.execute(q, db_row['primary_key_array'][idx_array])

    print(global_table_delete_ids)


async def tallyWithTempTransactions():
    def getOriginWlIdFromTitle(mapping_table, title):
        matched_keys = list(filter(lambda x: x in title, mapping_table.keys()))
        if len(matched_keys) == 1:
            return mapping_table[matched_keys[0]]
        else:
            msg = "Non unique matches found: %s | %s" % (title, len(matched_keys))
            raise Exception(msg)

    csv_data_dict = {
        'Transaction Date': '''
            11/15/2023
            ''',
        'Title': '''
            2Campus Package - 549
            ''',
        'Customer Price': '''
            549
            '''
    }
    cleanSplitter = lambda x: list(map(lambda y: y.strip(), x.strip().splitlines()))
    csv_data_rows = list(zip(cleanSplitter(csv_data_dict['Transaction Date']), cleanSplitter(csv_data_dict['Title']), cleanSplitter(csv_data_dict['Customer Price'])))

    client_title_id_title_mapping = {
        'EduGorilla Package': 1,
        'Career Buddy Ranchi Package': 1002,
        'JYOTISHVITRAN Package': 2430,
        '2Campus Package': 1676,
        'JEESankalp Package': 1537,
        'Careerclass Package': 3053,
        'AVS ACADEMY Package': 3447,
        'Brain HUB Package': 1748,
        'On Your Marks Package': 3606,
        'Shield Defence Academy Package': 26,
    }

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        for row in csv_data_rows:
            origin_wl_id = getOriginWlIdFromTitle(client_title_id_title_mapping, row[1])
            datestamp = datetime.strptime(row[0] + " +0000", '%m/%d/%Y %z')
            datestamp_start = datestamp - timedelta(days=1)
            if 0:
                datestamp_end =  datestamp + timedelta(days=1, hours=23, minutes=59, seconds=59)
            else:
                datestamp_end =  datestamp + timedelta(hours=23, minutes=59, seconds=59)

            print(row)
            q = '''
                SELECT EU.user_name, EU.user_email, EU.user_phone, PTS.*
                FROM eg_%s_payment_temp_session AS PTS
                INNER JOIN eg_%s_users AS EU ON EU.ID = PTS.user_id
                WHERE PTS.gateway_type = 'apple' AND PTS.amount=$1 AND PTS.date_created BETWEEN $2 AND $3;
                ''' % (origin_wl_id, origin_wl_id)
            db_result_temp_payment_rows_array = await connection.fetch(q, float(row[2]), datestamp_start, datestamp_end)
            if len(db_result_temp_payment_rows_array) == 0:
                datestamp_end = datestamp + timedelta(days=1, hours=23, minutes=59, seconds=59)
                q = '''
                    SELECT EU.user_name, EU.user_email, EU.user_phone, PTS.*
                    FROM eg_%s_payment_temp_session AS PTS
                    INNER JOIN eg_%s_users AS EU ON EU.ID = PTS.user_id
                    WHERE PTS.gateway_type = 'apple' AND PTS.amount=$1 AND PTS.date_created BETWEEN $2 AND $3;
                    ''' % (origin_wl_id, origin_wl_id)
                db_result_temp_payment_rows_array = await connection.fetch(q, float(row[2]), datestamp_start, datestamp_end)

            for db_result_temp_row in db_result_temp_payment_rows_array:
                print("{0:<25} | {1:<25} | {2:<25} | {3:<25} | {4:<30} | {5:<25} | {6:<25} | {7:<25} | {8:<25} | {9:<25} | {10:<25} | {11:<25} | {12:<25} | {13:<25}".format(origin_wl_id, db_result_temp_row['id'], db_result_temp_row['user_name'], db_result_temp_row['user_phone'], db_result_temp_row['user_email'], float(db_result_temp_row['amount']), str(db_result_temp_row['date_created']), db_result_temp_row['extra_order_data'] or '', db_result_temp_row['package_id'] or '', db_result_temp_row['pi_package_id'] or '', db_result_temp_row['book_id'] or '', db_result_temp_row['video_course_id'] or '', db_result_temp_row['live_class_course_id'] or '', db_result_temp_row['ebook_course_id'] or ''))
            print('-'*12, '\n\n')


async def authorizeTempTransaction():
    shalini_shared_data = []
    with open('Allot Pacakge Data.csv', 'r', encoding='utf-8') as f:      # GCP bucket files are 'utf-16'
        reader = csv.DictReader(f, lineterminator='\n')
        for row in reader:
            shalini_shared_data.append(row)
    shalini_shared_data = shalini_shared_data

    amount_received_in_inr = None

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            for row in shalini_shared_data:
                eg_hosttable_prefix = row['origin_wl_id']
                q = "DELETE FROM eg_%s_payment_temp_session WHERE ID=$1 RETURNING *;" % eg_hosttable_prefix
                temp_session = await connection.fetchrow(q, int(row['ID']))
                if temp_session:
                    if 'erpsf_id' in temp_session and temp_session['erpsf_id']:
                        raise Exception("ERP transaction found")

                    # Obtain gateway type
                    gateway_type = temp_session['gateway_type']
                    # Updaing eg_payment_transactions
                    q = '''
                        INSERT INTO eg_%s_payment_transactions
                            (user_id, package_id, pi_package_id, book_id, video_course_id, ebook_course_id, live_class_course_id, extra_order_data, coupon_id, txnid, gateway_txnid, gateway_type, amount, client_earning, client_earning_relationship_id, xda_device_id, android_app_package_version_id, ref_user_id, amount_received_in_inr, date_created)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
                        RETURNING ID;
                        ''' % eg_hosttable_prefix
                    transaction_id = await connection.fetchval(q, temp_session['user_id'], temp_session['package_id'], temp_session['pi_package_id'], temp_session['book_id'], temp_session['video_course_id'], temp_session['ebook_course_id'], temp_session['live_class_course_id'], temp_session['extra_order_data'], temp_session['coupon_id'], temp_session['txnid'], temp_session['gateway_txnid'], gateway_type, temp_session['amount'], temp_session['client_earning'], temp_session['client_earning_relationship_id'], temp_session['xda_device_id'], temp_session['android_app_package_version_id'], temp_session['ref_user_id'], amount_received_in_inr, temp_session['date_created'])

                    if temp_session['client_earning']:
                        # We check before converting it into float, because if the T+2 is not enabled, then this can be None
                        # Also there is a reason we are calling "client_earning_initiated_by_edugorilla" instead of "client_earning" because there is a
                        # service charge levied on this amount, and the actual "client_earning" will be less than it.
                        # Also we convert in into float as by default it would be of type "Decimal"
                        client_earning_initiated_by_edugorilla = float(temp_session['client_earning'])
                    # Update coupon used count
                    q = "UPDATE eg_%s_coupons SET activation_count = activation_count+1 WHERE ID=$1;" % eg_hosttable_prefix
                    await connection.execute(q, temp_session['coupon_id'])
                    # Update "eg_user_id_package_map" only if the purchased package was for Testseries.
                    # There can be cases when instead of that the purchased package can be for PI or Book.
                    if temp_session['package_id'] is not None:
                        # Updating eg_user_id_package_map
                        # This is a sort of duplication, but serves a purpose of quick lookup. Read description in "util/createTables.py" under table "eg_user_id_package_map"
                        q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % eg_hosttable_prefix
                        await connection.execute(q, temp_session['user_id'], temp_session['package_id'], transaction_id)
                else:
                    print(row)
                    raise Exception("Transaction not found")
        ####################################################################################################################


async def main():
    def getAppleDateString(fiscal_calendar_data, datestamp):
        interpret = lambda x: datetime.strptime(x, '%Y-%m-%d %H:%M:%S%z')
        for idx_year, year_ds in enumerate(fiscal_calendar_data):
            for idx_month, month_ds in enumerate(year_ds):
                if interpret(month_ds[0]) <= datestamp <= interpret(month_ds[1]):
                    return "Year %s, Month %s" % (idx_year, idx_month)

    # Below date string has been fromed by taking a valid user transaction having email "sh.rahul31593159@gmail.com" and reducing 5 days
    transcation_cutoff_date = datetime.strptime("2023-11-10 08:33:17.529047+0000", '%Y-%m-%d %H:%M:%S.%f%z')

    csv_rows_valid_transactions, csv_rows_invalid_transactions = [], []

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT meta_value
                FROM eg_general_configurations_data
                WHERE meta_key = 'fiscal_calendar_data';
                '''
            fiscal_calendar_data = json.loads(await connection.fetchval(q))

            q = '''
                SELECT DISTINCT origin_wl_id
                FROM all_wl_client_payment_transactions
                WHERE is_settled IS NOT NULL;
                '''
            db_result_array_origin_wl_ids = await connection.fetch(q)

            q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
            supported_currency_json = await connection.fetchval(q, 'supported_currency_mapping')
            supported_currency_json = json.loads(supported_currency_json)

            for db_result_origin_wl_id in db_result_array_origin_wl_ids:
                # Get client domain
                q = "SELECT domain FROM eg_whitelabel_clients WHERE ID = $1;"
                domain = await connection.fetchval(q, db_result_origin_wl_id['origin_wl_id'])

                # Get portal active currency
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = 'ft_allow_international_currency' AND client_id = $1;"
                currency_id = await connection.fetchval(q, db_result_origin_wl_id['origin_wl_id'])
                if currency_id is None:
                    currency_id = '1'

                # Get transaction details
                q = '''
                    SELECT EU.user_name, EU.user_email, EU.user_phone, PT.amount, PT.amount_received_in_inr, PT.date_created, PT.txnid, PT.client_earning, PT.xda_device_id, PT.extra_order_data, PT.package_id, PT.pi_package_id, PT.book_id, PT.video_course_id, PT.live_class_course_id, PT.ebook_course_id
                    FROM eg_%s_payment_transactions AS PT
                    INNER JOIN eg_%s_users AS EU ON EU.ID = PT.user_id
                    WHERE PT.gateway_type = 'apple'
                    ORDER BY PT.date_created
                    ''' % (db_result_origin_wl_id['origin_wl_id'], db_result_origin_wl_id['origin_wl_id'])
                db_result_rows = await connection.fetch(q)
                for db_row in db_result_rows:
                    temp_row = dict(db_row)
                    temp_row['currency'] = supported_currency_json[currency_id]['symbol']
                    temp_row['domain'] = domain
                    temp_row['apple_datestring'] = getAppleDateString(fiscal_calendar_data, db_row['date_created'])

                    # Delete the transaction if its not valid
                    is_invalid_transaction = False
                    if db_row['date_created'] < transcation_cutoff_date:
                        if db_row['user_email'] in ['iosdemosupport@testseries.com', 'winstonwest2022@gmail.com']:
                            is_invalid_transaction = True
                        elif "@random.com" in db_row['user_email']:
                            is_invalid_transaction = True
                        elif "@edugorilla.org" in db_row['user_email']:
                            is_invalid_transaction = True

                    if is_invalid_transaction:
                        csv_rows_invalid_transactions.append(temp_row)
                        if 0:
                            if db_row['package_id']:
                                q = '''
                                    DELETE FROM eg_%s_user_id_package_map WHERE transaction_id IN (
                                        SELECT ID FROM eg_%s_payment_transactions WHERE txnid = $1
                                    );
                                    ''' % (db_result_origin_wl_id['origin_wl_id'], db_result_origin_wl_id['origin_wl_id'])
                                await connection.execute(q, db_row['txnid'])
                            q = "DELETE FROM eg_%s_payment_transactions WHERE txnid = $1;" % db_result_origin_wl_id['origin_wl_id']
                            await connection.execute(q, db_row['txnid'])
                    else:
                        csv_rows_valid_transactions.append(temp_row)


    # Sort all rows of CSV
    if 0:
        csv_rows_valid_transactions = sorted(csv_rows_valid_transactions, key=lambda row: datetime.strftime(row['date_created'], '%Y-%m-%d %H:%M:%S.%f%z'))
    else:
        csv_rows_valid_transactions = sorted(csv_rows_valid_transactions, key=lambda row: row['date_created'])

    fieldnames = ['domain', 'user_name', 'user_email', 'user_phone', 'amount', 'amount_received_in_inr', 'currency', 'date_created', 'apple_datestring', 'txnid', 'client_earning', 'xda_device_id', 'extra_order_data', 'package_id', 'pi_package_id', 'book_id', 'video_course_id', 'live_class_course_id', 'ebook_course_id']

    with open('apple_transactions_valid.csv', 'w') as f:
        writer = csv.DictWriter(f, fieldnames, lineterminator='\n')
        writer.writeheader()
        writer.writerows(csv_rows_valid_transactions)

    with open('apple_transactions_invalid.csv', 'w') as f:
        writer = csv.DictWriter(f, fieldnames, lineterminator='\n')
        writer.writeheader()
        writer.writerows(csv_rows_invalid_transactions)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 1:
        loop.run_until_complete(main())
    else:
        if 0:
            loop.run_until_complete(deleteGlobalApplePaymentransactionsNotInLocalTable())
        else:
            loop.run_until_complete(authorizeTempTransaction())