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
            SELECT meta_value::timestamp
            FROM eg_general_configurations_data
            WHERE meta_key = 'last_ping_multi_quality_server' AND meta_value::timestamp < NOW() - INTERVAL '10 MIN';
            '''
        last_ping_multi_quality_server = await connection.fetchval(q)
    
    if last_ping_multi_quality_server:
        last_ping_multi_quality_server = last_ping_multi_quality_server.replace(tzinfo=timezone.utc).astimezone(tz.gettz('Asia/Kolkata'))
        async with pool.acquire() as connection:
            q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = 'generic_mail_access_key';"
            generic_mail_access_key = await connection.fetchval(q)

        generic_mail_subject = "Alert: Multi Quality Server is Off"
        generic_mail_body = "Multi Quality Server is off, Please look into it.<br>Last Ping time is <b>%s</b>." % last_ping_multi_quality_server.strftime("%d %B %Y %I:%M %p")

        '''
        Send a mail notification to below mentioned team members when the multi-quality server is off'.
        1           - Shashwat Vikram
        901         - Kshitij Srivastava
        4370791     - Shivam Singh
        4673781     - Shaban Khan
        '''
        await sendGenericMailNotification(generic_mail_subject, generic_mail_body, [1, 901, 4370791, 4673781], PRIVILEDGE_CLIENT_ID, generic_mail_access_key)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())