import os
import base64
import requests
import asyncio
import aiohttp

# The folder name in which the recordings will be downloaded
DOWNLOAD_DIR = 'zoom_backup'
# User ID or 'me' for current user
USER_ID = 'me'
# The date till which the recordings need to be downloaded and deleted from cloud
CUTOFF_DATE = '2024-07-15'
zoom_account_email_and_jwt_details_mapping = {}
'''
Enter the details of the Zoom accounts that you want to download recordings for and free up cloud storage usage-
SAMPLE DS-
    'account_email': {
        'zoom_s2s_oauth_account_id': '<zoom_s2s_oauth_account_id>',
        'zoom_s2s_oauth_client_id': '<zoom_s2s_oauth_client_id>',
        'zoom_s2s_oauth_client_secret': '<zoom_s2s_oauth_client_secret>'
    },...
'''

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
def getCloudRecordings(headers):
    url = 'https://api.zoom.us/v2/users/%s/recordings?from=2023-01-01&to=%spage_size=30' % (USER_ID, CUTOFF_DATE)
    response = requests.get(url, headers=headers)
    recordings = response.json()
    return recordings.get('meetings', [])

# Download cloud recordings
def downloadRecordingFiles(zoom_account_email, headers, meeting_id, file_id, file_extension, download_url):
    with requests.get(download_url, headers=headers) as response:
        file_container_path = '%s/%s/%s' % (DOWNLOAD_DIR, zoom_account_email, meeting_id)
        if not os.path.exists(file_container_path):
            os.makedirs(file_container_path)
        file_path = '%s/%s.%s' % (file_container_path, file_id, file_extension)
        with open(file_path, 'wb') as file:
            for chunk in response.iter_content(chunk_size=1024*1024*10):        # use 10 MB chunk size to download recording
                file.write(chunk)


# Delete cloud recordings
def deleteRecordings(meeting_id, headers):
    url = "https://api.zoom.us/v2/meetings/%s/recordings" % meeting_id
    response = requests.delete(url, headers=headers)
    print('\t\t\t|__ Deleting Recording %s' % response.status_code)
    if response.status_code != 204:
        print('>>> content = ', response.content)

async def main():
    if not zoom_account_email_and_jwt_details_mapping:
        print('>>> Please enter the details of the Zoom account for which you want to free the cloud storage!')
        return 
    for zoom_account_email in zoom_account_email_and_jwt_details_mapping:
        paid_zoom_account = zoom_account_email_and_jwt_details_mapping[zoom_account_email]
        updated_access_token = await getUpdatedAccessToken(paid_zoom_account['zoom_s2s_oauth_account_id'], paid_zoom_account['zoom_s2s_oauth_client_id'], paid_zoom_account['zoom_s2s_oauth_client_secret'])
        headers = {
            'Authorization': 'Bearer %s' % updated_access_token,
            'Content-Type': 'application/json'
        }

        print('Fetching Recording for', zoom_account_email)

        recordings = getCloudRecordings(headers)

        print('\t|__ Total Recording Found', len(recordings))
        if 0:
            pass
        for recording in recordings:
            meeting_id = recording['id']
            recording_files = recording['recording_files']
            print('\t\t|__ %s files found for meeting id %s' % (len(recording_files), meeting_id))
            for recording_files in recording_files:
                if not recording_files['file_size']:
                    print("Skiped", meeting_id)
                    print(recording)
                    continue
                # print(recording_files)
                file_id = recording_files['id']
                download_url = recording_files['download_url']
                file_type = recording_files['file_type']
                file_extension = recording_files['file_extension'].lower()
                print('\t\t\t|__ Downloading %s (Size: %s)' % (file_type, recording_files['file_size']))
                try:
                    downloadRecordingFiles(zoom_account_email, headers, meeting_id, file_id, file_extension, download_url)
                except Exception as e:
                    print('>>> Exception =', e)
                    # Retrying in case of exception
                    downloadRecordingFiles(zoom_account_email, headers, meeting_id, file_id, file_extension, download_url)
            # Delete Recordings to free up cloud storage
            deleteRecordings(meeting_id, headers)

            with open('%s.log' % zoom_account_email, 'a', encoding='utf-8') as f:
                f.write('%s\n' % meeting_id)
            
if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())