import asyncpg, asyncio
from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
from datetime import datetime
from tornado.web import escape
from common_required_function import sendGenericMailNotification
    
dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

WHITELABEL_PRIVILEDGE_CLIENT_ID = int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    current_date = datetime.utcnow()
    
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = $1"
        CRON_ID = await connection.fetchval(q, 'autoSendLiveClassRenewalNotification.py')
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            return
        
        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = 'generic_mail_access_key';"
        generic_mail_access_key = await connection.fetchval(q)

        q = "SELECT fqdn FROM eg_whitelabel_clients WHERE ID = $1;"
        fqdn = await connection.fetchval(q, WHITELABEL_PRIVILEDGE_CLIENT_ID)
        
        q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id = $1 AND meta_key = $2;"
        logo_header = await connection.fetchval(q, WHITELABEL_PRIVILEDGE_CLIENT_ID, 'logo_header')

        q = '''
            SELECT WC.ID, EWCA.meta_value AS owner_details, MAX(EGUT.feature_expiry_date) AS feature_expiry_date
            FROM eg_whitelabel_clients AS WC
            INNER JOIN eg_whitelabel_client_meta AS EWCA ON EWCA.client_id = WC.ID AND EWCA.meta_key = $1
            INNER JOIN eg_global_user_transaction AS EGUT ON EGUT.origin_wl_id = WC.ID AND EGUT.transaction_type = 2
            WHERE feature_expiry_date BETWEEN NOW() AND NOW() + INTERVAL '31 DAYS'
            GROUP BY WC.ID, EWCA.meta_value;
            '''
        db_result_live_class_expiry_data = await connection.fetch(q, 'json_owner_details')

    for row in db_result_live_class_expiry_data:
        owner_details = escape.json_decode(row['owner_details'])
        emails = owner_details.get('emails', [])
        user_name = owner_details.get('name', "Sir/ Madam")        # Set a generic username when not available
        expiry_date = row['feature_expiry_date']
        
        days_difference = (expiry_date.date() - current_date.date()).days
        if not emails or days_difference not in {0, 7, 15, 30}:
            continue
        
        if days_difference == 0:
            # Disable Live Class if expired
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
                    await connection.execute(q, 'ft_allow_live_classes', row['id'])
        await sendNotificationMail(user_name, expiry_date, days_difference, emails, generic_mail_access_key, fqdn, logo_header)
        
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
                await connection.execute(q, CRON_ID, current_date)

    print(">>>> Expired Live classes disabled and Notification mails sent successfully !!!")

async def sendNotificationMail(user_name, expiry_date, days_difference, emails, generic_mail_access_key, fqdn, logo_header):
    if days_difference == 0:
        generic_mail_subject = "Alert! Renew Your Live Class Subscription"
        body_msg = "Your live class subscription expires today due to non-renewal, leading to disabled access. Please renew at your earliest convenience to continue using the live classes feature."
    else:
        generic_mail_subject = 'Important Reminder: Renewal Notice for Your Live Class Subscription (in %s days)' % days_difference
        body_msg = '''
        Just a reminder about your Live Class subscription renewal. 
        It's set to expire on %s (%s days left). To keep using this feature, make sure to renew before then. 
        Reach out to your sales rep for assistance.
        ''' % (datetime.strftime(expiry_date, '%d/%m/%Y'), days_difference)
    generic_mail_body = '''
        <p>Dear %s,</p>
        <br>
        <p>We hope you are doing well.</p>
        <br>
        <p>%s</p>
        <br>
        <p>For any questions, contact us at support@edugorilla.com or call Customer Support at 0522-3514751 or WhatsApp on +91-6393209453.</p>
        <br>
        <p>Thanks for being part of our community.</p>
    ''' % (user_name, body_msg)
    email_ds = {
        'emails': emails,
        'user_name': user_name,
        'company_logo_header_url': fqdn + logo_header
    }
    await sendGenericMailNotification(generic_mail_subject, generic_mail_body, [], WHITELABEL_PRIVILEDGE_CLIENT_ID, generic_mail_access_key, email_ds=email_ds) 


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())