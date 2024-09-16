from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio
from tornado import escape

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        # Get all client IDs
        wl_clients = await connection.fetch("SELECT ID FROM eg_whitelabel_clients ORDER BY ID;")
    otp_provider_list = []
    for wlc in wl_clients:
        print('>> Checking OTP delivery method for client:', wlc['id'])
        async with pool.acquire() as connection:
            q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);"
            db_result_client_features = await connection.fetch(q, wlc['id'], ['ft_allow_sms_provider', 'signup_form_fields', 'ft_allow_signup_customisation'])
            q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key = $2;"
            notif_delivery_agent = await connection.fetch(q, wlc['id'], 'notif_delivery_agent')
        client_features = dict()
        for row in db_result_client_features:
            client_features[row['meta_key']] = row['meta_value']
        otp_delivery_method =  None
        # 1 When custom delivery method is configured
        if client_features.get('ft_allow_sms_provider') == '2':
            otp_delivery_method = '1'
        else:
            if client_features.get('signup_form_fields') and client_features.get('ft_allow_signup_customisation'):
                field = escape.json_decode(client_features['signup_form_fields'])
                # 3 to bypass OTP when signup form customization is enabled and email is not a mandatory field.
                if field[1][3] == False:
                    otp_delivery_method = '3'
        # 2 When email delivery agent is configured and any of the previous cases was not true
        if notif_delivery_agent is not None and otp_delivery_method is None:
            otp_delivery_method =  '2'
        if otp_delivery_method is not None:
            otp_provider_list.append([wlc['id'], 'otp_delivery_method', otp_delivery_method])
        
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                VALUES ($1, $2, $3)
                ON CONFLICT DO NOTHING;
                '''
            await connection.executemany(q, otp_provider_list)
    print('OTP delivery method updated successfully for the clients')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())