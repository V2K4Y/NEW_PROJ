import os
import asyncpg, asyncio
import requests
import json
import subprocess
import re
from dotenv import load_dotenv


dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (
    PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

# sudo apt install ffmpeg -y
# ffmpeg -version
# which ffmpeg

FFMPEG_PATH = "/usr/bin/ffmpeg"


def log_error(id, status, data):
    log_entry = {
        "video_id": id,
        "data": data,
        "status": status
    }
    json_line = json.dumps(log_entry) + "\n"

    log_file = "dropbox_api_error.log"
    with open(log_file, "a") as f:
        f.write(json_line)


def reduce_bitrate(current_file_path):
    original_filename = os.path.basename(current_file_path)
    name, ext = os.path.splitext(original_filename)
    input_file = "video%s" % ext

    def get_video_bitrate(input_file):
        try:
            cmd = [FFMPEG_PATH, '-i', input_file]
            process = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            _, stderr = process.communicate()
            stderr = stderr.decode('utf-8', errors='ignore')

            match = re.search(r'bitrate:\s*(\d+)\s*kb/s', stderr)
            if match:
                return int(match.group(1))
            return None
        except Exception as e:
            print("Error: Unable to get bitrate: %s", e)
            return None
        
    target_bitrate=5000
    output_file = os.path.splitext(input_file)[0] + "_reduced%s" % ext

    current_bitrate = get_video_bitrate(input_file)
    if current_bitrate is None:
        print("Error: Unable to determine video bitrate.")
        return

    if current_bitrate <= target_bitrate:
        print("Info: Video bitrate is %s kbps, no reduction needed." % current_bitrate)
        try:
            os.rename(input_file, output_file)
            print("File renamed from  %s → %s" % (input_file, output_file))
        except FileNotFoundError:
            print("File not found.")
        return False

    try:
        subprocess.call([
            FFMPEG_PATH,
            '-y',
            '-i', input_file,
            '-b:v', "%sk" % target_bitrate,
            '-bufsize', "%sk" % target_bitrate,
            '-c:a', 'copy',
            '-s', '1280x720',
            output_file
        ])
        print("Success: Video saved as: %s" % output_file)
    except Exception as e:
        print("FFmpeg error: %s" % e)

    return True


def delete_dropbox_video(video_ds, access_token):
    url = "https://api.dropboxapi.com/2/files/delete_v2"
    headers = {
        "Authorization": "Bearer %s" % access_token,
        "Content-Type": "application/json"
    }
    data = {
        "path": video_ds['dropbox_video_path']
    }

    response = requests.post(url, headers=headers, json=data)

    if response.status_code != 200:
        print("Error deleting link:", response.text)
        log_error(video_ds['id'], response.status_code, response.text)
        return False

    resp_json = response.json()
    if "error" in resp_json:
        log_error(video_ds['id'], response.status_code, response.text)
        return False
     
    return True


def get_video_resolution(file_path):
    try:
        cmd = [
            "ffprobe", "-v", "error",
            "-select_streams", "v:0",
            "-show_entries", "stream=width,height",
            "-of", "csv=s=x:p=0",
            file_path
        ]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        resolution = result.stdout.strip()
        return resolution if resolution else None
    except Exception as e:
        return None


def upload_large_file(access_token, dropbox_path, video_id, ext):
    url_start = "https://content.dropboxapi.com/2/files/upload_session/start"
    url_append = "https://content.dropboxapi.com/2/files/upload_session/append_v2"
    url_finish = "https://content.dropboxapi.com/2/files/upload_session/finish"
    local_file_path = "video_reduced%s" % ext
    file_size = os.path.getsize(local_file_path)
    chunk_size = 100 * 1024 * 1024

    headers = {
        "Authorization": "Bearer %s" % access_token,
        "Content-Type": "application/octet-stream",
    }

    with open(local_file_path, "rb") as f:
        data = f.read(chunk_size)
        res = requests.post(
            url_start,
            headers={**headers, "Dropbox-API-Arg": json.dumps({"close": False})},
            data=data,
        )

        if res.status_code == 200:
            session_id = res.json()["session_id"]
        else:
            print("Upload failed:", res.status_code, res.text)
            log_error(video_id, res.status_code, res.text)
            return False
        
        offset = len(data)

        while offset < file_size:
            print(">>>>>>>>>>>>>>>>>>>>>>>>>>", offset, file_size)
            data = f.read(chunk_size)
            cursor = {"session_id": session_id, "offset": offset}

            res = requests.post(
                url_append,
                headers={**headers, "Dropbox-API-Arg": json.dumps({"cursor": cursor, "close": False})},
                data=data,
            )

            if res.status_code != 200:
                print("❌ Failed during append:", res.status_code, res.text)
                log_error(video_id, res.status_code, res.text)
                return False

            offset += len(data)

        # Finish session
        cursor = {"session_id": session_id, "offset": offset}
        commit = {"path": dropbox_path, "mode": "add", "autorename": True, "mute": False}

        res = requests.post(
            url_finish,
            headers={**headers, "Dropbox-API-Arg": json.dumps({"cursor": cursor, "commit": commit})},
            data=b"",
        )

        if res.status_code == 200:
            resp_json = res.json()
            print("Upload complete:", resp_json)
            response_json = {
                'id' : resp_json.get('id'),
                'size' : resp_json.get("size", 0) / 1024 / 1024
            }
            return response_json
        else:
            print("Upload failed:", res.status_code, res.text)
            log_error(video_id, res.status_code, res.text)
            return False


def download_file(access_token, row, local_file):
    url = "https://api.dropboxapi.com/2/files/get_temporary_link"
    headers = {
        "Authorization": "Bearer %s" % access_token,
        "Content-Type": "application/json"
    }
    data = {"path": row['dropbox_video_path']}

    resp = requests.post(url, headers=headers, json=data)
    if resp.status_code != 200:
        print("Error getting link:", resp.text)
        log_error(row['id'], resp.status_code, resp.text)
        return False

    temp_link = resp.json()["link"]
    video_resp = requests.get(temp_link, stream=True)
    with open(local_file, "wb") as f:
        for chunk in video_resp.iter_content(chunk_size=8192):
            f.write(chunk)

    print("Downloaded successfully:", resp.text)
    return True


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    async with pool.acquire() as connection:
        q = '''
            SELECT meta_key, meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = ANY($1::TEXT[]);
            '''
        db_result_dropbox_config = await connection.fetch(q, ['dropbox_base_path_live_folder', 'dropbox_move_data_from_temp_to_live_video_folder_access_token', 'dropbox_live_class_video_upload_access_token'])
        
        q = '''
            SELECT ID, dropbox_video_path
            FROM eg_video_courses_dropbox_videos
            WHERE origin_wl_id = 4625
            ORDER BY ID;
            '''
        #             order by id

        db_result_videos = await connection.fetch(q)
    
    dropbox_config = {row['meta_key']: row['meta_value'] for row in db_result_dropbox_config}
    print(dropbox_config['dropbox_live_class_video_upload_access_token'])

    for row in db_result_videos:
        current_file_path = row['dropbox_video_path']
        folder_path = os.path.dirname(current_file_path)
        original_filename = os.path.basename(current_file_path)
        name, ext = os.path.splitext(original_filename)
        new_file_name = "%s_compressed%s" %(name, ext)

        SAVE_DIR = os.getcwd()
        local_file = os.path.join(SAVE_DIR, "video%s" % ext)

        print("\nChecking for id >>>", row['id'])
        print("Old Path >>>", row['dropbox_video_path'])
        is_downloaded = download_file(dropbox_config['dropbox_live_class_video_upload_access_token'], row, local_file)
        if not is_downloaded:
            continue
        
        is_compressed = reduce_bitrate(local_file)
        if not is_compressed:
            continue

        async with pool.acquire() as connection:
            q = '''
                SELECT meta_value
                FROM eg_general_configurations_data
                WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                '''
            dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
        

        dropbox_path = "%s/%s" % (folder_path, new_file_name)
        print("New Path >>>",dropbox_config['dropbox_base_path_live_folder'] + dropbox_path)

        uploaded_file = upload_large_file(dropbox_move_data_from_temp_to_live_video_folder_access_token, dropbox_config['dropbox_base_path_live_folder'] + dropbox_path, row['id'], ext)

        if uploaded_file:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_video_courses_dropbox_videos
                        SET dropbox_video_path = $1, dropbox_video_file_id = $2, dropbox_file_size = $3
                        WHERE ID = $4;
                        '''
                    await connection.execute(q, dropbox_path, uploaded_file['id'], uploaded_file['size'], row['id'])

            success_file = "updated_videos.txt"
            with open(success_file, "a") as f:
                json_line = '%s\n' % (row['id'])
                f.write(json_line)
        else:
            print("Error uploading File")
            continue

        delete_video_data = {
            'dropbox_video_path' : dropbox_config['dropbox_base_path_live_folder'] + row['dropbox_video_path'],
            'id' : row['id']
        }

        delete_status = delete_dropbox_video(delete_video_data, dropbox_move_data_from_temp_to_live_video_folder_access_token)
        if delete_status:
            print("Deleted successfully:", row['dropbox_video_path'])


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
