import os
import sys
import asyncio
import asyncpg
import traceback
import csv
from dotenv import load_dotenv
import io
import requests
# Force UTF-8 stdout
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
# Load env vars
dotenv_path = os.path.join(os.path.dirname(__file__), "../../.env")
load_dotenv(dotenv_path)

PG_CONFIG = {
    "user": os.getenv("DB_USER"),
    "password": os.getenv("DB_PASS"),
    "host": os.getenv("DB_HOST"),
    "database": os.getenv("DB_NAME"),
    "port": os.getenv("DB_PORT"),
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['password'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

OUTPUT_CSV = "duplicate_videos_deletion_report.csv"


async def fetch_dropbox_metadata(path, dropbox_token):
    url = "https://api.dropboxapi.com/2/files/get_metadata"
    headers = {
        "Authorization": "Bearer " + dropbox_token,
        "Content-Type": "application/json",
    }
    data = {"path": path}

    resp = requests.post(url, headers=headers, json=data)
    if resp.status_code != 200:
        return None
    return resp.json()
   

async def delete_dropbox_file(path, dropbox_token):
    if not path:
        return True

    url = "https://api.dropboxapi.com/2/files/delete_v2"
    headers = {
        "Authorization": "Bearer {}".format(dropbox_token),
        "Content-Type": "application/json",
    }
    data = {"path": path}

    resp = requests.post(url, headers=headers, json=data)

    if resp.status_code == 200:
        return True
    else:
        try:
            err = resp.json()
            error_summary = err.get("error_summary", "")
        except Exception:
            print(">> Failed to parse error response:", resp.text)
            print("\nTraceback:\n%s", traceback.format_exc())
            error_summary = "unknown"
        if "path/not_found" in error_summary:
            return True
        return False

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    # fetch Dropbox token + base path
    print(">> Fetching Dropbox metadata...")
    meta_key = [
        "dropbox_move_data_from_temp_to_live_video_folder_access_token",
        "dropbox_base_path_live_folder",
    ]

    async with pool.acquire() as connection:
        q = '''
            SELECT meta_key, meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = ANY($1::TEXT[]);
            '''
        db_result_meta_value = await connection.fetch(q, meta_key)

    dropbox_data = {_['meta_key'] : _['meta_value'] for _ in db_result_meta_value}
    dropbox_token = dropbox_data['dropbox_move_data_from_temp_to_live_video_folder_access_token']
    base_path = dropbox_data['dropbox_base_path_live_folder']

    async with pool.acquire() as connection:
        q = '''
            SELECT WC.ID FROM eg_whitelabel_clients AS WC
            INNER JOIN eg_whitelabel_client_features AS WCF ON WC.ID = WCF.client_id
            WHERE WCF.meta_key = 'ft_allow_video_course'
            ORDER BY WC.ID;
            '''
        db_result_clients = await connection.fetch(q)

    for row in db_result_clients:

        print(">>\n\n Fetching video course data for client ID: ", row["id"])
        async with pool.acquire() as connection:
            q = '''
                SELECT ID, video_name, dropbox_video_path, duration, dropbox_file_size
                FROM eg_video_courses_dropbox_videos
                WHERE origin_wl_id = $1 AND dropbox_video_path IS NOT NULL;
                '''
            db_result_video_course_data = await connection.fetch(q, row["id"])

        print(">> Processing data and identifying duplicates...")
        groups = dict()
        for row in db_result_video_course_data:
            db_size = row["dropbox_file_size"]
            duration = row["duration"]
            path = ""
            if row["dropbox_video_path"]:
                path = row["dropbox_video_path"]
                if not db_size:
                    meta = await fetch_dropbox_metadata(base_path + path, dropbox_token)
                    if meta and "size" in meta:
                        db_size = round(meta["size"] / (1024.0 * 1024.0), 2)

                if db_size and duration:
                    key = (str(db_size), str(duration))
                    if key not in groups:
                        groups[key] = []
                    groups[key].append(
                        {"id": row["id"], "name": row["video_name"], "path": path}
                    )

        print(">> Deleting duplicates and generating report...")
        with open(OUTPUT_CSV, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(
                ["GroupKey(SizeMB,DurationSec)", "ID", "VideoName", "DropboxPath", "Action"]
            )
            index = 1
            for key, files in groups.items():
                if len(files) > 1:
                    original = files[0]
                    for dup in files[1:]:
                        action = ""
                        if dup["path"] == original["path"]:
                            continue
                        else:
                            deleted = await delete_dropbox_file(base_path + dup["path"], dropbox_token)
                            if deleted:
                                async with pool.acquire() as connection:
                                    async with connection.transaction():
                                        q = '''
                                            UPDATE eg_video_courses_dropbox_videos
                                            SET dropbox_video_path = $1
                                            WHERE id = $2;
                                            '''
                                        await connection.execute(q, original["path"], dup["id"])
                                action = "Deleted Dropbox + Updated DB"
                            else:
                                action = "Failed delete, skipped DB update"

                        writer.writerow([key, dup["id"], dup["name"], dup["path"], action])
                print(">> %s Groups deleted  out of %s, contains file %s" % (index, len(groups.keys()), len(files)))
                index += 1

    print("\nReport saved to:", OUTPUT_CSV)
    print(">> Execution completed.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
