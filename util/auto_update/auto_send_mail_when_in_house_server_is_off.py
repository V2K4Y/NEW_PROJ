import asyncio, os, asyncpg
from dotenv import load_dotenv
from datetime import timezone
from dateutil import tz
from common_required_function import sendGenericMailNotification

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

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT meta_key, meta_value::timestamp
            FROM eg_general_configurations_data
            WHERE meta_key = ANY($1::TEXT[]) AND meta_value::timestamp < NOW() - INTERVAL '10 MIN';
            '''
        db_results_ping_details = await connection.fetch(q, ['last_ping_multi_quality_server', 'last_ping_project_everest_server'])

    if db_results_ping_details:
        async with pool.acquire() as connection:
            q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = 'generic_mail_access_key';"
            generic_mail_access_key = await connection.fetchval(q)

        for result in db_results_ping_details:
            meta_key = result['meta_key']
            last_ping_time = result['meta_value'].replace(tzinfo=timezone.utc).astimezone(tz.gettz('Asia/Kolkata'))

            if 'last_ping_multi_quality_server' in meta_key:
                '''
                Send a mail notification to below mentioned team members when the multi-quality server is off'.
                1           - Shashwat Vikram
                6076501     - Manish Kushwaha
                41385       - Anusar Srivastava
                '''
                server_name = 'Multi Quality'
                to_user_ids = [6076501]
                cc_user_ids = [1,41385]
            elif 'last_ping_project_everest_server' in meta_key:
                '''
                Send a mail notification to below mentioned team members when the project everest server is off'.
                1           - Shashwat Vikram
                6076501     - Manish Kushwaha
                41385       - Anusar Srivastava
                5982675     - Dheeraj Kanojiya
                6083178     - Sabir Hussain Ansari
                '''
                server_name = 'Project Everest'
                to_user_ids = [6076501]
                cc_user_ids = [1, 41385, 5982675, 6083178]

            generic_mail_subject = "Alert: %s Server is Off" % server_name
            generic_mail_body = "%s Server is off, Please look into it.<br>Last Ping time is <b>%s</b>." % (server_name, last_ping_time.strftime('%d %B %Y %I:%M %p'))
            await sendGenericMailNotification(generic_mail_subject, generic_mail_body, to_user_ids, PRIVILEDGE_CLIENT_ID, generic_mail_access_key, cc_user_ids)
            print("Mail sent for server %s" % server_name)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())