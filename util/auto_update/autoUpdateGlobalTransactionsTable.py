import os, json
from datetime import datetime
from tornado.web import escape
from dotenv import load_dotenv
import asyncpg, asyncio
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def updateTransactions(pool):
    async with pool.acquire() as connection:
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
        wl_clients = await connection.fetch(q)

        # Get additional users whose transaction need to be excluded
        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = $1;
            '''
        additional_users_data = await connection.fetchval(q, 'additional_users')
        additional_users = [_['user_email'] for _ in escape.json_decode(additional_users_data)]

    batch_size = 10
    for batch_start_index in range(0, len(wl_clients), batch_size):
        current_wl_ids = wl_clients[batch_start_index: batch_start_index + batch_size]
        for wlc in current_wl_ids:
            print('>> Taking data from domain: %s' % wlc['domain'])

            additional_query = ''
            if wlc['id'] == int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
                additional_query += ' AND amount > 0'
            async with pool.acquire() as connection:
                q = '''
                    SELECT PT.ID, PT.amount, PT.gateway_type, PT.date_created, PT.extra_order_data, PT.settlement_date
                    FROM eg_%s_payment_transactions AS PT
                    INNER JOIN eg_%s_users AS EU ON EU.id = PT.user_id
                    WHERE NOT EU.user_email = ANY($1::TEXT[]) AND PT.ID > COALESCE((
                        SELECT MAX(local_primary_key)
                        FROM all_wl_client_payment_transactions
                        WHERE origin_wl_id = $2), 0) %s;
                    ''' % (wlc['id'], wlc['id'], additional_query)
                db_result_transaction_data = await connection.fetch(q, additional_users, wlc['id'])

                updated_transaction_data = list()

                for data_db_result in db_result_transaction_data:
                    extra_order_data = data_db_result['extra_order_data']
                    is_settled = None
                    if data_db_result['gateway_type'] == 'apple':
                        is_settled = False
                        if data_db_result['settlement_date']:
                            settlement_date = escape.json_decode(data_db_result['settlement_date'])
                            is_settled = all(key in settlement_date for key in ['eg', 'cl'])    # If the keys "eg" and "cl" are present in the `settlement_date`, it indicates that the amount has been settled.
                    if extra_order_data is None:
                        updated_transaction_data.append(
                            [data_db_result['id'], wlc['id'], data_db_result['amount'], data_db_result['date_created'],
                                float(data_db_result['amount']), None, None, None, None, None, None, is_settled]
                        )
                    else:
                        extra_order_data = escape.json_decode(extra_order_data)
                        packages_price = extra_order_data['packages_price']
                        updated_transaction_data.append(
                            [data_db_result['id'], wlc['id'], data_db_result['amount'], data_db_result['date_created'],
                                packages_price.get('ts'), packages_price.get('pi'), packages_price.get('book'),
                                packages_price.get('vdco'), packages_price.get('ebco'), packages_price.get('lcco'), packages_price.get('erpsf'), is_settled]
                        )
                if len(updated_transaction_data):
                    async with connection.transaction():
                        q = '''
                            INSERT INTO all_wl_client_payment_transactions(
                                local_primary_key, origin_wl_id, sale_amount, date_created, ts_amount,
                                pi_amount, book_amount, vdco_amount, ebco_amount, lcco_amount, erpsf_amount, is_settled
                                )
                            VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);
                            '''
                        await connection.executemany(q, updated_transaction_data)


async def updateRevenueEarning(pool):
    async with pool.acquire() as connection:
        q = '''
            SELECT WC.ID, WC.domain, WC.fqdn, CRR.revenue_relationship_model_code, CRR.revenue_relationship_breakdown
            FROM eg_whitelabel_clients AS WC 
            LEFT JOIN eg_affiliate_client_revenue_relationship AS CRR ON CRR.origin_wl_id = WC.ID AND CRR.currently_active IS TRUE
            WHERE WC.ID NOT IN (
                SELECT client_id
                FROM eg_whitelabel_client_features
                WHERE meta_key = 'ft_disable_portal'
            )
            ORDER BY WC.ID;
            '''
        wl_clients = await connection.fetch(q)

    batch_size = 10
    for batch_start_index in range(0, len(wl_clients), batch_size):
        current_wl_ids = wl_clients[batch_start_index: batch_start_index + batch_size]
        for wlc in current_wl_ids:
            revenue_relationship_model_code = wlc['revenue_relationship_model_code']
            curr_client_all_rows_ds = []

            async with pool.acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = $2;
                    '''
                currency_id = await connection.fetchval(q, wlc['id'], 'ft_allow_international_currency')

                additional_query, international_currency_enabled = '', False
                if currency_id and currency_id != 1:
                    international_currency_enabled = True
                    additional_query += ' AND PT.amount_received_in_inr IS NOT NULL'
                if wlc['id'] == int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
                    additional_query += ' AND PT.amount > 0'

                # Get only those rows for which the client earning is not calculated
                q = '''
                    SELECT WCPT.ID, COALESCE(PT.amount_received_in_inr, PT.amount)::FLOAT AS amount, PT.gateway_type, PT.client_earning::FLOAT, PT.date_created, EP.pack_type AS ts_pack_type, EP.validity::TEXT
                    FROM eg_%s_payment_transactions AS PT
                    LEFT JOIN eg_exam_packages AS EP ON EP.ID = PT.package_id
                    INNER JOIN all_wl_client_payment_transactions AS WCPT ON WCPT.local_primary_key = PT.ID
                    WHERE WCPT.origin_wl_id = $1 AND WCPT.client_earning IS NULL %s
                    ORDER BY PT.date_created;
                    ''' % (wlc['id'], additional_query)
                all_transactions = await connection.fetch(q, wlc['id'])

                if len(all_transactions) == 0:
                    continue

                print('>> Checking for client:', wlc['domain'], "|", wlc['id'])
                print('   | Client total rows:', len(all_transactions))
                for row in all_transactions:
                    if not row['amount']:
                        continue

                    unaccounted_sales, client_earning, edugorilla_earning_without_gst = None, None, None
                    if revenue_relationship_model_code is None:
                        # Revenue relationship will not be present when custom gateway is enabled, edugorilla earning will be 0 and client earning will be saved without any calculation
                        edugorilla_earning_without_gst = 0
                        client_earning = row['client_earning']

                    else:
                        revenue_relationship_breakdown = json.loads(wlc['revenue_relationship_breakdown'])
                        sales_amount = row['amount']

                        # Below logic of payment gateway charge calculation is written with the exact same idea as already written in payment handler of "api.py"
                        payment_gateway_charge = None
                        if row['gateway_type'] == 'razor':
                            payment_gateway_charge = 0.02 * sales_amount
                        elif row['gateway_type'] == 'stripe':
                            payment_gateway_charge = 0.05074 * sales_amount if international_currency_enabled else 0.0354 * sales_amount
                        elif row['gateway_type'] == 'apple':
                            payment_gateway_charge = float(os.getenv('APPLE_GATEWAY_CHARGE_PERCENTAGE')) * sales_amount
                        else:
                            # Instead of rasining exception we have choosen to skip transaction in order to prevent this cron script from stopping.
                            continue


                        if row['client_earning']:
                            client_revenue_released_by_edugorilla = row['client_earning']
                        else:
                            # Control here implies that these are old transactions when the payment settlement relationship was not activated
                            if row['ts_pack_type'] is not None:
                                pack_type = row['ts_pack_type']
                                validity = row['validity']
                            else:
                                pack_type = os.getenv('VIDEO_COURSE_PACK_TYPE')
                                # The deafualt validity for video course packages are considered to be 365. Same is hard-coded in "global_user_api.py" when revenue relationship gets added into new clients.
                                validity = '365'

                            if revenue_relationship_model_code == 1:
                                if pack_type not in revenue_relationship_breakdown:
                                    unaccounted_sales = sales_amount
                                else:
                                    if validity not in revenue_relationship_breakdown[pack_type]:
                                        # In case you are thinking why its not written with if-else, please jump out of any window nearest to you
                                        unaccounted_sales = sales_amount
                                    else:
                                        curr_pack_base_price = revenue_relationship_breakdown[pack_type][validity]
                                        client_revenue_released_by_edugorilla = max(0, sales_amount - payment_gateway_charge - curr_pack_base_price)
                            elif revenue_relationship_model_code == 2:
                                client_revenue_released_by_edugorilla = (sales_amount - payment_gateway_charge) * revenue_relationship_breakdown * 0.01
                            else:
                                msg = "Invalid revenue relationship model: %s" % repr(revenue_relationship_model_code)
                                raise Exception(msg)

                        if unaccounted_sales is None:
                            client_revenue_released_by_edugorilla = round(client_revenue_released_by_edugorilla, 2)
                            dynamic_settlement_charge = round(client_revenue_released_by_edugorilla * 0.00295, 2)
                            client_earning = round(client_revenue_released_by_edugorilla - dynamic_settlement_charge, 2)
                            edugorilla_earning = sales_amount - payment_gateway_charge - client_revenue_released_by_edugorilla
                            edugorilla_earning_without_gst = round(edugorilla_earning / 1.18, 2)

                    curr_row_ds = [
                        client_earning,
                        edugorilla_earning_without_gst,
                        unaccounted_sales,
                        row['id']
                    ]
                    curr_client_all_rows_ds.append(curr_row_ds)

                if len(curr_client_all_rows_ds):
                    async with connection.transaction():
                        q = '''
                            UPDATE all_wl_client_payment_transactions
                            SET client_earning = $1, edugorilla_earning = $2, unaccounted_sales = $3
                            WHERE ID = $4;
                            '''
                        await connection.executemany(q, curr_client_all_rows_ds)


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    print("\n>> Cron started")
    async with pool.acquire() as connection:
        q = '''
            SELECT ID 
            FROM eg_cron_services 
            WHERE script_name = 'autoUpdateGlobalTransactionsTable.py';
            '''
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            return  # Return if the cron id is not valid

        q = '''
            SELECT MAX(date_created)
            FROM eg_cron_services_log
            WHERE cron_id = $1;
            '''
        last_updated_date = await connection.fetchval(q, CRON_ID)

    await updateTransactions(pool)
    await updateRevenueEarning(pool)

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Update the cron last run date
            q = '''
                INSERT INTO eg_cron_services_log (cron_id, date_created)
                VALUES ($1, $2);
                '''
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
