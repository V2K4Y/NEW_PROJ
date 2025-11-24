import os, asyncpg, asyncio, aiohttp
from common_required_function import sendGenericMailNotification
from dotenv import load_dotenv
from datetime import datetime
from dateutil import tz

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PRIVILEDGE_CLIENT_ID = int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def moveExpiredAccountToFreePool(pool, account_email):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_zoom_accounts_pool SET is_account_paid = False WHERE account_email = $1;"
            await connection.execute(q, account_email)
        '''
        Send a mail notification to below mentioned team members when subcription expires for a Paid Zoom Account
        1       - Shashwat Vikram
        6076501 - Manish Kushwaha
        5205768 - Shah Fahad
        '''
        q = '''
            SELECT meta_value 
            FROM eg_general_configurations_data 
            WHERE meta_key = 'generic_mail_access_key';
            '''
        generic_mail_access_key = await connection.fetchval(q)
        generic_mail_subject = 'Alert: Zoom Subscription Expired for %s' % account_email
        generic_mail_body = '''
                <p>You are receiving this email because the subscription for your paid Zoom account with the email %s has expired and it has been moved to free pools.</p>
                <br>
                <p>Please take the necessary actions.</p>
            ''' % account_email
        await sendGenericMailNotification(generic_mail_subject, generic_mail_body, [6076501], PRIVILEDGE_CLIENT_ID, generic_mail_access_key, [1, 5205768])
        print(">> Account %s moved to free pool due to plan expiry and mail has been sent to stakeholders" % account_email)

async def handleLargeMeetingAddonExpiration(pool, account_email):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_zoom_accounts_pool SET max_participants = 100 WHERE account_email = $1;"
            await connection.execute(q, account_email)
        '''
        Send a mail notification to below mentioned team members when large meeting add-on expires for a Paid Zoom Account
        1       - Shashwat Vikram
        6076501 - Manish Kushwaha
        5205768 - Shah Fahad
        '''
        q = '''
            SELECT meta_value 
            FROM eg_general_configurations_data 
            WHERE meta_key = 'generic_mail_access_key';
            '''
        generic_mail_access_key = await connection.fetchval(q)
        generic_mail_subject = 'Alert: Zoom Large Meeting Add-on Expired for %s' % account_email
        generic_mail_body = '''
                <p>You are receiving this email because the large meeting add-on subscription for your paid Zoom account with the email %s has expired and it has been moved to 100 max participants pool.</p>
                <br>
                <p>Please take the necessary actions.</p>
            ''' % account_email
        await sendGenericMailNotification(generic_mail_subject, generic_mail_body, [6076501], PRIVILEDGE_CLIENT_ID, generic_mail_access_key, [1, 5205768])
        print(">> Account %s moved to 100 max participants pool due to plan expiry and mail has been sent to stakeholders" % account_email)

async def mailNotifyUpcomingPlanExpiry(pool, account_email, date):
    '''
    Send a mail notification to below mentioned team members when subcription expires for a Paid Zoom Account
    1       - Shashwat Vikram
    6076501 - Manish Kushwaha
    5205768 - Shah Fahad
    '''
    async with pool.acquire() as connection:
        q = '''
            SELECT meta_value 
            FROM eg_general_configurations_data 
            WHERE meta_key = 'generic_mail_access_key';
            '''
        generic_mail_access_key = await connection.fetchval(q)
        generic_mail_subject = 'Alert: Zoom Subscription will expire in 7 days for %s' % account_email
        generic_mail_body = '''
                <p>You are receiving this email because the subscription for your paid Zoom account with the email %s will expire in 7 days on %s.</p>
                <br>
                <p>Please take the necessary actions.</p>
            ''' % (account_email, date)
        await sendGenericMailNotification(generic_mail_subject, generic_mail_body, [6076501], PRIVILEDGE_CLIENT_ID, generic_mail_access_key, [1, 5205768])
        print(">> Mail for account- %s sent regarding upcoming expiry" % account_email)

async def mailNotifyOutstandingInvoice(pool, account_email):
    async with pool.acquire() as connection:
        '''
        Send a mail notification to below mentioned team members when outstanding invoice is available for a Paid Zoom Account
        1       - Shashwat Vikram
        6076501 - Manish Kushwaha
        5205768 - Shah Fahad
        '''
        q = '''
            SELECT meta_value 
            FROM eg_general_configurations_data 
            WHERE meta_key = 'generic_mail_access_key';
            '''
        generic_mail_access_key = await connection.fetchval(q)
    generic_mail_subject = 'Alert: Outstanding Invoice available for %s' % account_email
    generic_mail_body = '''
            <p>You are receiving this email because outstanding invoice is avaialble for your paid Zoom account with the email %s.</p>
            <br>
            <p>Please take the necessary actions urgently to prevent service disruptions.</p>
        ''' % account_email
    await sendGenericMailNotification(generic_mail_subject, generic_mail_body, [6076501], PRIVILEDGE_CLIENT_ID, generic_mail_access_key, [1, 5205768])

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'updateZoomCloudStorageUsageInZoomAccountsTable.py';"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return
        q = '''
            SELECT ID, account_email, zoom_s2s_oauth_access_token, total_zoom_cloud_space_in_mb::FLOAT, max_participants
            FROM eg_zoom_accounts_pool
            WHERE is_account_paid IS TRUE
            ORDER BY ID;
            '''
        db_result_zoom_accounts = await connection.fetch(q)

    list_to_update_cloud_storage_in_eg_zoom_accounts_pool = []
    for db_row_zoom_account in db_result_zoom_accounts:
        req_headers = {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer %s' % db_row_zoom_account['zoom_s2s_oauth_access_token']
        }
        async with aiohttp.ClientSession() as session:
            url = "https://api.zoom.us/v2/accounts/me/plans/usage"
            resp = await session.get(url, headers=req_headers)
            # Move the account into free pool if the plan is expired. Documentation- https://developers.zoom.us/docs/api/rest/reference/billing/ma/#operation/GetPlanUsage
            if resp.status == 400:
                await moveExpiredAccountToFreePool(pool, db_row_zoom_account['account_email'])
                continue
            resp_json = await resp.json()
            if db_row_zoom_account['max_participants'] == 500 and 'plan_large_meeting' not in resp_json:
                await handleLargeMeetingAddonExpiration(pool, db_row_zoom_account['account_email'])
            billing_url = "https://api.zoom.us/v2/accounts/me/billing/invoices"
            billing_resp = await session.get(billing_url, headers=req_headers)
            # Notify via email if a pending invoice is available in the account. Documentation- https://developers.zoom.us/docs/api/rest/reference/billing/ma/#operation/ListBillingInvoices
            billing_resp_json = await billing_resp.json()
            # Send mail and notify when invoice is available
            if billing_resp_json.get('invoices'):
                await mailNotifyOutstandingInvoice(pool, db_row_zoom_account['account_email'])
            plans_url = "https://api.zoom.us/v2/accounts/me/plans"
            plans_resp = await session.get(plans_url, headers=req_headers)
            # Notify via email if the plan is going to expire in 7 days. Documentation- https://developers.zoom.us/docs/api/rest/reference/billing/ma/#operation/GetAccountPlanInformation
            plans_resp_json = await plans_resp.json()
            # This check is required since the next_invoice_date is not present in the response if the account is purchased from third party
            if 'plan_base' in plans_resp_json and 'next_invoice_date' in plans_resp_json['plan_base']:
                next_invoice_date = datetime.strptime(plans_resp_json['plan_base']['next_invoice_date'], '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=tz.gettz('UTC'))
                difference = (next_invoice_date - cron_start_date).days
                if difference == 7:
                    await mailNotifyUpcomingPlanExpiry(pool, db_row_zoom_account['account_email'], next_invoice_date.date())

        used_cloud_storage_string = resp_json['plan_recording']['plan_storage_usage']
        # The plan_storage_usage value may contain commas (e.g., "1,009 MB").  This ensures we remove commas and correctly convert the number to a float.
        used_cloud_storage = float(used_cloud_storage_string.split()[0].replace(",", ""))
        if used_cloud_storage_string != '0' and used_cloud_storage_string.split()[1] == 'GB':
            used_cloud_storage = used_cloud_storage * 1024
        available_cloud_storage_in_mb = db_row_zoom_account['total_zoom_cloud_space_in_mb'] - used_cloud_storage
        list_to_update_cloud_storage_in_eg_zoom_accounts_pool.append([available_cloud_storage_in_mb, db_row_zoom_account['account_email']])

        # Send mail notification to tech team members if paid pool usage reaches 80% 
        max_zoom_cloud_storage_usage_percentage_limit_for_notification = 80
        zoom_cloud_storage_usage_percentage = (used_cloud_storage / db_row_zoom_account['total_zoom_cloud_space_in_mb']) * 100
        '''
        Send a mail notification to below mentioned team members when paid pool usage reaches "max_zoom_cloud_storage_usage_percentage_limit_for_notification".
        1       - Shashwat Vikram
        6076501 - Manish Kushwaha
        5205768 - Shah Fahad
        4893497 - Suraj Kumar
        '''
        if zoom_cloud_storage_usage_percentage >= max_zoom_cloud_storage_usage_percentage_limit_for_notification:
            async with pool.acquire() as connection:
                q = '''
                    SELECT meta_value 
                    FROM eg_general_configurations_data 
                    WHERE meta_key = 'generic_mail_access_key';
                    '''
                generic_mail_access_key = await connection.fetchval(q)
            generic_mail_subject = 'Alert: Zoom Cloud Storage Usage Exceeded Threshold for %s' % db_row_zoom_account['account_email']
            generic_mail_body = '''
                    <p>You are receiving this email because the cloud storage space for your Zoom account with the email %s has surpassed the set threshold of %s%%, currently standing at %s%%.</p>
                    <br>
                    <p>Please take the necessary actions.</p>
                ''' % (db_row_zoom_account['account_email'], max_zoom_cloud_storage_usage_percentage_limit_for_notification, zoom_cloud_storage_usage_percentage)
            await sendGenericMailNotification(generic_mail_subject, generic_mail_body, [6076501], PRIVILEDGE_CLIENT_ID, generic_mail_access_key, [1, 5205768, 4893497])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_zoom_accounts_pool SET available_zoom_cloud_space_in_mb = $1 WHERE account_email = $2;"
            await connection.executemany(q, list_to_update_cloud_storage_in_eg_zoom_accounts_pool)
            print(">> Zoom Cloud Storage Usage updated successfully.")
            # Update the cron last run date
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")
            


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
