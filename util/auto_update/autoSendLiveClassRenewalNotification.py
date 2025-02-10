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
            SELECT WC.ID, EWCA.meta_value AS owner_details, MAX(EGUT.feature_expiry_date) AS feature_expiry_date, EGUT.transaction_meta, GU.user_name, GU.user_phone
            FROM eg_whitelabel_clients AS WC
            INNER JOIN eg_whitelabel_client_meta AS EWCA ON EWCA.client_id = WC.ID AND EWCA.meta_key = $1
            INNER JOIN eg_global_user_transaction AS EGUT ON EGUT.origin_wl_id = WC.ID AND EGUT.transaction_type = 2
            LEFT JOIN eg_global_user_assigned_clients AS UAC ON UAC.origin_wl_id = WC.ID
            INNER JOIN eg_global_users AS GU ON GU.ID = UAC.global_user_id
            WHERE feature_expiry_date BETWEEN DATE_TRUNC('day', NOW()) AND DATE_TRUNC('day', NOW()) + INTERVAL '31 DAYS'
            GROUP BY WC.ID, EWCA.meta_value, GU.user_name, GU.user_phone, EGUT.transaction_meta;
            '''
        db_result_live_class_expiry_data = await connection.fetch(q, 'json_owner_details')

    for row in db_result_live_class_expiry_data:
        owner_details = escape.json_decode(row['owner_details'])
        emails = owner_details.get('emails', [])
        user_name = owner_details.get('name', "Sir/ Madam")        # Set a generic username when not available
        expiry_date = row['feature_expiry_date']
        sales_representative_details = None

        if row['user_name'] and row['user_phone']:
            sales_representative_details = {
                'name': row['user_name'],
                'phone_number' : row['user_phone']
            }
        
        days_difference = (expiry_date.date() - current_date.date()).days
        if not emails or days_difference not in {0, 7, 15, 30}:
            continue
        async with pool.acquire() as connection:
            q = '''
                SELECT meta_value
                FROM eg_whitelabel_client_features
                WHERE client_id = $1 AND meta_key = $2;
                '''
            allowed_live_class_max_participants = await connection.fetchval(q, row['id'], 'ft_paid_zoom_account_live_class')
            if days_difference == 0:
                # Disable Live Class if expired
                # Subtracting expired live classes from the allowed number of classes
                if allowed_live_class_max_participants:
                    expired_live_classes_data = escape.json_decode(row['transaction_meta'])
                    allowed_live_class_max_participants = escape.json_decode(allowed_live_class_max_participants)
                    max_participants_allowed = list(expired_live_classes_data.keys())[0]
                    expired_live_class_count = list(expired_live_classes_data.values())[0]
                    allowed_live_class_max_participants[max_participants_allowed] = int(allowed_live_class_max_participants[max_participants_allowed]) - int(expired_live_class_count)
                    if allowed_live_class_max_participants[max_participants_allowed] == 0:
                        del allowed_live_class_max_participants[max_participants_allowed]
                    async with connection.transaction():
                        if allowed_live_class_max_participants:
                            q = '''
                                UPDATE eg_whitelabel_client_features
                                SET meta_value = $1
                                WHERE meta_key = $2 AND client_id = $3;
                                '''
                            await connection.execute(q, escape.json_encode(allowed_live_class_max_participants), 'ft_paid_zoom_account_live_class', row['id'])
                        else:
                            q = "DELETE FROM eg_whitelabel_client_features WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;"
                            await connection.execute(q, ['ft_allow_live_classes', 'ft_paid_zoom_account_live_class'], row['id'])
                else:
                    q = "DELETE FROM eg_whitelabel_client_features WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;"
                    await connection.execute(q, ['ft_allow_live_classes', 'ft_paid_zoom_account_live_class'], row['id'])
        await sendNotificationMail(user_name, expiry_date, days_difference, emails, generic_mail_access_key, fqdn, logo_header, sales_representative_details, allowed_live_class_max_participants)
        
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
                await connection.execute(q, CRON_ID, current_date)

    print(">>>> Expired Live classes disabled and Notification mails sent successfully !!!")

async def sendNotificationMail(user_name, expiry_date, days_difference, emails, generic_mail_access_key, fqdn, logo_header, sales_representative_details, max_participants):
    greeting_message = ""
    if days_difference == 0:
        generic_mail_subject = "Alert! Renew Your Live Class Subscription"
        body_msg = "Your live class subscription which allows up to %s participants expires today due to non-renewal, leading to disabled access. Please renew at your earliest convenience to continue using the live classes feature." % max_participants
    else:
        greeting_message = "<br><p>We hope you are doing well.</p>"
        generic_mail_subject = 'Important Reminder: Renewal Notice for Your Live Class Subscription (in %s days)' % days_difference
        body_msg = '''
        Just a reminder about your Live Class subscription renewal which allows up to %s participants. 
        It's set to expire on %s (%s days left). To keep using this feature, make sure to renew before then. 
        ''' % (max_participants, datetime.strftime(expiry_date, '%d/%m/%Y'), days_difference)
    sales_representative_details_msg = '<br><p>You can connect with our sales representative, %s at <a href="tel:%s" style="text-decoration:none;">%s</a>, to %s your Live Class subscription.</p>' % (sales_representative_details.get("name"), sales_representative_details.get("phone_number"), sales_representative_details.get("phone_number"), "reactivate" if days_difference == 0  else "renew") if sales_representative_details else ""
    generic_mail_body = '''
        <p>Dear %s,</p>
        %s
        <br>
        <p>%s</p>
        %s
        <br>
        <p>For any other inquiries or support, you can contact us at <a href="mailto:support@edugorilla.com" style="text-decoration:none;">support@edugorilla.com</a> or call Customer Support at <a href="tel:0522-3514751" style="text-decoration:none;">0522-3514751</a> or WhatsApp on <a href="https://wa.me/+916393209453" style="text-decoration:none;">+91-6393209453</a>.</p>
        <br>
        <p>Thanks for being part of our community.</p>
    ''' % (user_name, greeting_message, body_msg, sales_representative_details_msg)
    email_ds = {
        'emails': emails,
        'user_name': user_name,
        'company_logo_header_url': fqdn + logo_header
    }
    await sendGenericMailNotification(generic_mail_subject, generic_mail_body, [], WHITELABEL_PRIVILEDGE_CLIENT_ID, generic_mail_access_key, email_ds=email_ds) 


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())