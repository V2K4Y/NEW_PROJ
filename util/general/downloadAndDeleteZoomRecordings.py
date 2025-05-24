import os
import base64
import requests
import asyncio
import aiohttp
from dotenv import load_dotenv
import asyncpg
from datetime import datetime


DOWNLOAD_DIR = 'zoom_backup'
# User ID or 'me' for current user
USER_ID = 'me'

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


async def getUpdatedAccessToken(account_id, client_id, client_secret):
    joined_string_client_id_and_secret = '%s:%s' % (client_id, client_secret)
    encoded_client_id_and_secret = base64.b64encode(bytes(joined_string_client_id_and_secret, "utf-8")).decode("utf-8")
    req_headers = {
        'Authorization': 'Basic %s' % encoded_client_id_and_secret
    }
    req_body = {
        'grant_type': 'account_credentials',
        'account_id': account_id
    }
    url = "https://zoom.us/oauth/token"
    async with aiohttp.ClientSession() as session:
        resp = await session.post(url, headers=req_headers, data=req_body)
        if resp.status == 200:
            resp_json = await resp.json()
            return resp_json['access_token']

# Get list of cloud recordings
def getCloudRecordings(headers, date):
    url = 'https://api.zoom.us/v2/users/%s/recordings?from=2023-01-01&to=%s-%s-%s' % (USER_ID, datetime.now().year, datetime.now().month, date)
    response = requests.get(url, headers=headers)
    recordings = response.json()
    return recordings.get('meetings', [])

# Download cloud recording
def downloadRecordingFiles(zoom_account_email, headers, meeting_id, file_id, file_extension, download_url):
    with requests.get(download_url, headers=headers) as response:
        file_container_path = '%s/%s/%s' % (DOWNLOAD_DIR, zoom_account_email, meeting_id)
        if not os.path.exists(file_container_path):
            os.makedirs(file_container_path)
        file_path = '%s/%s.%s' % (file_container_path, file_id, file_extension)
        with open(file_path, 'wb') as file:
            for chunk in response.iter_content(chunk_size=1024*1024*10):        # use 10 MB chunk size to download recording
                file.write(chunk)


# Download cloud recording
def deleteRecordings(meeting_id, headers):
    url = "https://api.zoom.us/v2/meetings/%s/recordings" % meeting_id
    response = requests.delete(url, headers=headers)
    print('\t\t\t|__ Deleting Recording %s' % response.status_code)
    if response.status_code != 204:
        print('>>> content = ', response.content)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    date = input("Enter date to delete recordings from: ")
    async with pool.acquire() as connection:
        q = '''
            SELECT zoom_s2s_oauth_account_id, zoom_s2s_oauth_client_id, zoom_s2s_oauth_client_secret, account_email
            FROM eg_zoom_accounts_pool WHERE is_account_paid = TRUE;
            '''
        zoom_account_email_and_jwt_details_mapping = await connection.fetch(q)

    for paid_zoom_account in zoom_account_email_and_jwt_details_mapping:
        zoom_account_email = paid_zoom_account['account_email']
        updated_access_token = await getUpdatedAccessToken(paid_zoom_account['zoom_s2s_oauth_account_id'], paid_zoom_account['zoom_s2s_oauth_client_id'], paid_zoom_account['zoom_s2s_oauth_client_secret'])
        headers = {
            'Authorization': 'Bearer %s' % updated_access_token,
            'Content-Type': 'application/json'
        }

        print('Fetching Recording for', paid_zoom_account['account_email'])

        recordings = getCloudRecordings(headers, date)
        # print(recordings)
        print('\t|__ Total Recording Found', len(recordings))
        if 0:
            continue
        for recording in recordings:
            meeting_id = recording['id']
            recording_files = recording['recording_files']
            print('\t\t|__ %s files found for meeting id %s' % (len(recording_files), meeting_id))
            # if meeting_id not in ['85283410697', '82778395502']:
            #     continue
            if 0:
                for recording_files in recording_files:
                    if not recording_files['file_size']:
                        print("Skiped", meeting_id)
                        print(recording)
                        continue
                    file_id = recording_files['id']
                    download_url = recording_files['download_url']
                    file_type = recording_files['file_type']
                    file_extension = recording_files['file_extension'].lower()
                    print('\t\t\t|__ Downloading %s (Size: %s)' % (file_type, recording_files['file_size']))
                    try:
                        downloadRecordingFiles(zoom_account_email, headers, meeting_id, file_id, file_extension, download_url)
                    except Exception as e:
                        print('>>> Exception =', e)
                        downloadRecordingFiles(zoom_account_email, headers, meeting_id, file_id, file_extension, download_url)
            
            try:
                deleteRecordings(meeting_id, headers)
            except Exception as e:
                print('>>> Exception =', e)
                deleteRecordings(meeting_id, headers)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())