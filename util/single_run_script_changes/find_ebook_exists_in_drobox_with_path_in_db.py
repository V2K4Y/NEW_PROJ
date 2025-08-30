import os
import asyncio
from dotenv import load_dotenv
import asyncpg
import aiohttp
import csv

# --- Load environment variables ---
dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (
    PG_CONFIG['user'],
    PG_CONFIG['pass'],
    PG_CONFIG['host'],
    PG_CONFIG['port'],
    PG_CONFIG['database']
)


# --- Check Dropbox file existence via metadata ---
async def dropbox_file_exists(session, token, file_path):
    url = "https://api.dropboxapi.com/2/files/get_metadata"
    headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
    data = {"path": file_path}

    async with session.post(url, json=data, headers=headers) as resp:
        resp_json = await resp.json()
        if resp.status == 200:
            return True, "Exists"
        elif resp.status == 409:
            return False, resp_json.get("error_summary", "Not Found")
        else:
            return False, "Error {}: {}".format(resp.status, resp_json)


# --- Main ---
async def main(client_id, choice):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    path = ""
    async with pool.acquire() as connection:
        # --- Fetch Dropbox access token ---
        access_token =  '''
                         SELECT meta_value 
                         FROM eg_general_configurations_data
                         WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token'
                         '''
        token_row = await connection.fetchval(access_token)
        if not token_row:
            print("No Dropbox token found for client_id: {}".format(client_id))
            return
        dropbox_token = token_row

        # --- Fetch base path ---
        q = '''
            SELECT meta_value 
            FROM eg_general_configurations_data 
            WHERE meta_key = 'dropbox_base_path_live_folder'
            '''
        base_path = await connection.fetchval(q)
        if not base_path:
            print("No base path found in DB")
            return

        # --- Fetch ebook paths ---
        if choice == 1:
            q = '''
                SELECT ID, dropbox_ebook_path
                FROM eg_ebook_courses_dropbox_ebooks
                WHERE origin_wl_id = $1
                '''
            column_name = "dropbox_ebook_path"
        else:
            q = '''
                SELECT SLC.id, SLC.dropbox_recorded_video_path
                FROM eg_zoom_scheduled_live_classes AS SLC
                INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                WHERE LCC.origin_wl_id = $1
                '''
            column_name = "dropbox_recorded_video_path"

        rows = await connection.fetch(q, client_id)
        if not rows:
            print("Not found.")
            return

        async with aiohttp.ClientSession() as session:
            tasks = []
            for row in rows:
                path = row[column_name]
                if not path:
                    tasks.append(asyncio.sleep(0, result=(False, "No Path")))
                    continue
                dropbox_path = "{}/{}".format(base_path, path).replace("//", "/")
                tasks.append(
                    dropbox_file_exists(session, dropbox_token, dropbox_path)
                )

            results = await asyncio.gather(*tasks)

        # --- Write CSV report ---
        report_path = "existing_path_report.csv"
        with open(report_path, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(["ID", "Path", "Status"])
            for i, row in enumerate(rows):
                id = row["id"]
                path = row[column_name]
                if path:
                    exists, status = results[i]
                    writer.writerow([id, path, status])

        print("Report generated:", report_path)


if __name__ == '__main__':
    client_id = 1  # replace with real value

    # choice 1 for e book 2 for video course
    choice = 1
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(client_id, choice))
