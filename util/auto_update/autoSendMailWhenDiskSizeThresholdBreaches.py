import asyncio, os, asyncpg, subprocess, requests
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

def getDropboxAvailableSpace(dropbox_move_data_from_temp_to_live_video_folder_access_token):
    url = "https://api.dropboxapi.com/2/users/get_space_usage"
    headers = {
        "Authorization": "Bearer %s" % dropbox_move_data_from_temp_to_live_video_folder_access_token,
    }
    response = requests.post(url, headers=headers)
    if response.status_code != 200:
        print("Error fetching Dropbox space usage:", response.text)
        return None
    data = response.json()
    used = data["used"]
    allocated = data["allocation"]["allocated"]
    available = allocated - used
    return available // (1024 * 1024 * 1024)  # Convert to GB



async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    result = subprocess.run(["df", "-BM", "--output=avail", "/"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True, check=True)
    lines = result.stdout.strip().splitlines()
    avail_str = lines[1].strip().replace("M", "")
    avail_mb = float(avail_str)
    avail_gb = round(avail_mb / 1024, 2)

    async with pool.acquire() as connection:
        q = '''
            SELECT meta_key, meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = ANY($1::TEXT[]);
            '''
        db_result_dropbox_config = await connection.fetch(q, ['dropbox_move_data_from_temp_to_live_video_folder_access_token', 'generic_mail_access_key'])
    if not db_result_dropbox_config:
        print("Dropbox access token is not set.")
        return
    generic_mail_access_key, dropbox_move_data_from_temp_to_live_video_folder_access_token = '', ''
    for row in db_result_dropbox_config:
        if row['meta_key'] == 'dropbox_move_data_from_temp_to_live_video_folder_access_token':
            dropbox_move_data_from_temp_to_live_video_folder_access_token = row['meta_value']
        elif row['meta_key'] == 'generic_mail_access_key':
            generic_mail_access_key = row['meta_value']    
    available_space_of_dropbox = getDropboxAvailableSpace(dropbox_move_data_from_temp_to_live_video_folder_access_token)

    async with pool.acquire() as connection:

        '''
        Send a mail notification to below mentioned team members when the disk size breaches the threshold'.
        1           - Shashwat Vikram
        6076501     - Manish Kushwaha
        3176335     - Accounts EduGorilla
        41385       - Anusar Srivastava
        '''
    
        to_user_ids = [6076501]
        cc_user_ids = [1, 6076501, 3176335,41385]
        if avail_gb < 5:
            generic_mail_subject = "Alert: Server Disk Shortage Alert"
            generic_mail_body = "This is to inform you that the server disk usage has breached the defined threshold of 10 GB free space.<br>Currently, the server is left with only <b>%s GB</b> of available disk space.<br> <br> Kindly take immediate action to free up space or extend the storage capacity to prevent any potential service disruption." % avail_gb
            await sendGenericMailNotification(generic_mail_subject, generic_mail_body, to_user_ids, PRIVILEDGE_CLIENT_ID, generic_mail_access_key, cc_user_ids)
        
        if available_space_of_dropbox and available_space_of_dropbox < 100:
            generic_mail_subject = "Alert: Dropbox Space Shortage Alert"
            generic_mail_body = "This is to inform you that our Dropbox storage has breached the defined threshold of 100 GB free space.<br>Currently, only <b>%s GB</b> of available space is remaining.<br><br> Kindly take immediate action to free up space or increase the allocated storage to ensure that file sync and sharing activities are not interrupted." % available_space_of_dropbox
            await sendGenericMailNotification(generic_mail_subject, generic_mail_body, to_user_ids, PRIVILEDGE_CLIENT_ID, generic_mail_access_key, cc_user_ids)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())