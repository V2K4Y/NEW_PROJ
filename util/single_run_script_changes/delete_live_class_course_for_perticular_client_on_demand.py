import os
from dotenv import load_dotenv
import asyncpg, asyncio, aiohttp
from tornado.web import escape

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


def getDropboxAppsBasePaths():
    '''
    For security reason we never expose the credentials of dropbox app of live folder. Hence to achieve uploading on dropbox from
    client side, we first dump it in a temporary folder, and then from server side we move it into the actual folder. And to do that,
    the main dropbox app needs the root locations of both the apps, which is right now hard-coded below.
    '''
    return {
        "dropbox_base_path_temp_folder": "/Apps/edugorilla-testseries-temp-video-upload",
        "dropbox_base_path_live_folder": "/Apps/edugorilla-testseries-live-class-video-upload"
    }

async def getRecordedVideosUsageInVideoCourse(connection, course_id, client_id, scheduled_live_class_id=None):
                
    q_args, dropbox_video_id_sub_query = [course_id, client_id], '''
        SELECT SLC.ID
        FROM eg_zoom_scheduled_live_classes AS SLC
        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
        WHERE SLC.course_id = $1 AND LCC.origin_wl_id = $2
        '''
    if scheduled_live_class_id is not None:
        dropbox_video_id_sub_query += " AND SLC.ID = $3"
        q_args.append(scheduled_live_class_id)
    # Get also live class ids whose video course has already been delete but video exist.
    q = '''
        SELECT VC.ID AS course_id, VC.course_name, ARRAY_AGG(CDV.linked_live_class_schedule_id) AS scheduled_live_class_ids
        FROM eg_video_courses_dropbox_videos AS CDV
        LEFT JOIN eg_video_course_and_video_mapping AS CVM ON CVM.video_id = CDV.ID
        LEFT JOIN eg_video_courses AS VC ON VC.ID = CVM.course_id
        WHERE CDV.linked_live_class_schedule_id IN (%s)
        GROUP BY VC.ID;
        ''' % dropbox_video_id_sub_query
    db_result_video_in_courses_usage = await connection.fetch(q, *q_args)
    videos_usage_insight = dict()
    for video_course_data in db_result_video_in_courses_usage:
        videos_usage_insight[video_course_data['course_id']] = {
            "course_name": video_course_data['course_name'],
            "scheduled_live_class_ids": video_course_data['scheduled_live_class_ids']
        }
    return videos_usage_insight


async def delete_live_class_course(connection, course_id, client_id, session):
    videos_usage_insight = await getRecordedVideosUsageInVideoCourse(connection, course_id, client_id)

    live_class_ids_used_in_video_courses = set()
    for video_course_id in videos_usage_insight:
        live_class_ids_used_in_video_courses.update(videos_usage_insight[video_course_id]['scheduled_live_class_ids'])
    
    if len(live_class_ids_used_in_video_courses):
        q = '''
            UPDATE eg_video_courses_dropbox_videos
            SET linked_live_class_schedule_id = NULL
            WHERE linked_live_class_schedule_id = ANY($1::INT[]);
            '''
        await connection.execute(q, list(live_class_ids_used_in_video_courses))

    q = "DELETE FROM eg_%s_payment_temp_session WHERE live_class_course_id = $1;" % client_id
    await connection.execute(q, course_id)

    q = '''
        DELETE FROM eg_zoom_scheduled_class_attendee_data AS SCAD
        USING eg_zoom_scheduled_live_classes AS SLC
        WHERE SLC.ID = SCAD.zoom_schedule_id AND course_id = $1;
        '''
    await connection.execute(q, course_id)

    q = '''
        DELETE FROM eg_scheduled_live_class_network_data AS SCAD
        USING eg_zoom_scheduled_live_classes AS SLC
        WHERE SLC.ID = SCAD.zoom_schedule_id AND course_id = $1;
        '''
    await connection.execute(q, course_id)

    q = '''
        DELETE FROM eg_%s_usermeta
        WHERE meta_key = 'hosting_live_class' 
        AND meta_value IN 
            (SELECT SLC.ID::TEXT
            FROM eg_zoom_scheduled_live_classes AS SLC
            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
            WHERE LCC.ID = $1 AND LCC.origin_wl_id = $2);
        ''' % client_id
    await connection.execute(q, course_id, client_id)

    q = '''
        UPDATE eg_%s_payment_transactions
        SET live_class_course_id = NULL
        WHERE live_class_course_id = $1;
        '''  % client_id
    await connection.execute(q, course_id)

    q = '''
        DELETE FROM eg_zoom_live_class_recorded_video_play_analytics as LCRVPA
        USING eg_zoom_scheduled_live_classes AS SLC
        WHERE SLC.ID = LCRVPA.live_class_schedule_id AND course_id = $1;
        '''
    await connection.execute(q, course_id)

    q = '''
        DELETE FROM eg_zoom_scheduled_live_classes WHERE course_id = $1
        RETURNING ID, dropbox_recorded_video_path, dropbox_video_thumbnail_path, multi_quality_data, study_material;
        '''
    db_result_array_dropbox_video_id_files_info = await connection.fetch(q, course_id)

    q = '''
        DELETE FROM eg_live_class_courses 
        WHERE ID = $1 AND  origin_wl_id = $2
        RETURNING course_logo_desktop, course_logo_mobile;
        '''
    course_logo = await connection.fetchrow(q, course_id, client_id)
    q = '''
        SELECT meta_value
        FROM eg_general_configurations_data
        WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
        '''
    dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)

    

    if len(db_result_array_dropbox_video_id_files_info):
        dropbox_files_to_delete, dropbox_path_config = set(), getDropboxAppsBasePaths()
        for db_row in db_result_array_dropbox_video_id_files_info:
            # Add dropbox path of study material in delete list
            if db_row['study_material']:
                dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + escape.json_decode(db_row['study_material'])[0][2])
            # used to prevent delete recording video if "skip_deleting_recorded_video_if_used_in_video_course" is not True.
            if db_row['id'] not in live_class_ids_used_in_video_courses:
                if db_row['dropbox_recorded_video_path']:
                    dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + db_row['dropbox_recorded_video_path'])
                if db_row['dropbox_video_thumbnail_path']:
                    dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + db_row['dropbox_video_thumbnail_path'])
                if db_row['multi_quality_data']:
                    # Delete multiple quality videos from dropbox as well if available
                    multi_quality_data = escape.json_decode(db_row["multi_quality_data"])
                    for video_data in multi_quality_data:
                        dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + video_data[2])
        
        if dropbox_files_to_delete:
            # Delete video files and thumbnails from dropbox
            url = "https://api.dropboxapi.com/2/files/delete_batch"
            req_headers = {
                'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
            }
            data = {
                "entries": [
                    {
                        "path": file_path
                    }
                    for file_path in dropbox_files_to_delete
                ]
            }
            resp = await session.post(url, json=data, headers=req_headers)
            resp_json = await resp.json()
            if "error" in resp_json:
                raise Exception("Unknown delete error")
            
        if course_logo['course_logo_desktop']:
            # We are checking for existence becasue desktop image is optional right now
            course_logo_desktop = course_logo['course_logo_desktop'].lstrip("/")
            if os.path.exists(course_logo_desktop):
                os.remove(course_logo_desktop)
        course_logo_mobile = course_logo['course_logo_mobile'].lstrip("/")
        if os.path.exists(course_logo_mobile):
            os.remove(course_logo_mobile)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    client_id = int(input("Enter client_id: ").strip())
    course_id = int(input("Enter course_id to delete: ").strip())
    async with aiohttp.ClientSession() as session:
        async with pool.acquire() as connection:
            async with connection.transaction():
                print(">>> Deleting course_id:", course_id)
                try:
                    await delete_live_class_course(connection, course_id, client_id, session)
                    print(">>> Successfully deleted:", course_id)
                except Exception as e:
                    print("!!! ERROR deleting %s: %s" % (course_id, str(e)))


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())