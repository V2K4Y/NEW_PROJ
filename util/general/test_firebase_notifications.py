import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
import aiohttp
# FCM
from google.oauth2 import service_account
import google.auth.transport.requests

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


WL_CLIENT_ID = None
USER_EMAIL = ''

def get_fcm_oauth_access_token(service_account_json_data, scopes):
    # Reference- https://google-auth.readthedocs.io/en/stable/reference/google.oauth2.service_account.html
    credentials = (
        service_account.Credentials
        .from_service_account_info(
            service_account_json_data,
                scopes=scopes
            )
    )
    request = (
        google.auth
        .transport
        .requests
        .Request()
    )
    credentials.refresh(request)
    return credentials.token


async def main():
    if not WL_CLIENT_ID or not USER_EMAIL:
        return print('>>> Kindly input both WL_CLIENT_ID and USER_EMAIL to proceed!')
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT EUFTM.fcm_token AS user_fcm_token, EFPISKM.server_key AS fcm_server_key 
            FROM eg_%s_users AS EU
            LEFT JOIN eg_%s_user_fcm_token_mapping AS EUFTM ON EU.ID = EUFTM.user_id
            LEFT JOIN eg_fcm_project_id_server_key_mapping AS EFPISKM ON EUFTM.fcm_project_id = EFPISKM.fcm_project_id
            WHERE EU.user_email = $1;
            ''' % (WL_CLIENT_ID, WL_CLIENT_ID)
        db_result_fcm_server_key_and_token = await connection.fetchrow(q, USER_EMAIL)

    if not db_result_fcm_server_key_and_token:
        return print("No FCM token is registered with the selected email-id!")

    if not db_result_fcm_server_key_and_token['user_fcm_token'] or not db_result_fcm_server_key_and_token['fcm_server_key']:
        return print('FCM token or FCM server key does not exist!')

    try:
        fcm_server_key_json = escape.json_decode(db_result_fcm_server_key_and_token['fcm_server_key'])
    except ValueError:
        return print('FCM server key is invalid!')

    fcm_server_key_json = db_result_fcm_server_key_and_token['fcm_server_key']
    scopes = ["https://www.googleapis.com/auth/firebase.messaging"]
    fcm_send_url = "https://fcm.googleapis.com/v1/projects/%s/messages:send" % fcm_server_key_json['project_id']
    async with aiohttp.ClientSession() as session:
        headers = {
            'Authorization': 'Bearer ' + get_fcm_oauth_access_token(fcm_server_key_json, scopes),
            'Content-Type': 'application/json'
        }
        body = {
            "message": {
                "token": db_result_fcm_server_key_and_token['user_fcm_token'],
                "notification": {
                    "title": 'Generic Title',
                    "body": 'Generic Body'
                }
            }
        }
        response = await session.post(fcm_send_url, headers=headers, json=body)
        response_json = await response.json()
    if response.status == 200:
        if 'name' in response_json:
            return print('Notification sent successfully with response-->', response_json)
        else:
            return print('FCM error with response-->:', response_json)
    else:
        return print('FCM API failed!')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())