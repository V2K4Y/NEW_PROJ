import asyncio, aiohttp, os, asyncpg, sys
from tornado.web import escape
from dotenv import load_dotenv
from os import  chdir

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


async def sendMailNotification(Mail_Notification, pool, eg_hosttable_prefix, event_name, audience_name, data_id, test_mail=None):
   
    async with pool.acquire() as connection:
        notification = Mail_Notification(connection, eg_hosttable_prefix, event_name, audience_name, data_id, test_mail)
        await notification.main()
   


async def sendMailMaster(pool, eg_hosttable_prefix, user_id, fee_for, pending_fee, name, class_name):
    #############################################################################
    # Make dirctory changes for importing Mail_Notification
    chdir('../..')
    sys.path.append('.')
    from handlers.services.notifications.main import Mail_Notification
    #############################################################################
    # If mail notification is not sent explicitly. Its doesn't recognizes.
    # Send notification to user
    body = '''
           Hello %s,<br/><br/>
           I hope everything is going great with the classes.<br/>
           This is a reminder for the payment of class %s fees.<br/>
           The total fee due is %s.<br/>
           Please arrange to clear the outstanding fees.<br/><br/>
           Thank you!
           ''' % (name, class_name, pending_fee)
    ds_userdetails = {
        'generic_mail_subject': "Alert! pending fee notification for %s." % fee_for,
        'generic_mail_body': body,
        'user_id': user_id
    }
    await sendMailNotification(Mail_Notification, pool, eg_hosttable_prefix, "GENERIC_MAIL", "USER", ds_userdetails)
    #############################################################################


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = "SELECT client_id, meta_value FROM eg_whitelabel_client_features WHERE meta_key = 'ft_allow_erp';"
        db_result_wl_clients = await connection.fetch(q)

    for wlc in db_result_wl_clients:
        origin_wl_id = wlc['client_id']
        ft_allow_erp = escape.json_decode(wlc['meta_value'])
        req_headers = {"Authorization": "Bearer %s" % ft_allow_erp['api_auth_token']}
        url = "%s/wp-json/eg_shaman/v1/get_duefee_student_details" % ft_allow_erp['base_url']
        async with aiohttp.ClientSession() as session:
            resp = await session.get(url, headers=req_headers)
            resp_json = await resp.json()
            if resp_json['status']:
                for stu_detail in resp_json['data']:
                    async with pool.acquire() as connection:
                        q = "SELECT ID, user_name FROM eg_%s_users WHERE user_email = $1;" % origin_wl_id
                        user_deatils = await connection.fetch(q, stu_detail[0])
                    
                    await sendMailMaster(pool, origin_wl_id, user_deatils[0]['id'], stu_detail[1], stu_detail[2], user_deatils[0]['user_name'], stu_detail[3])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())