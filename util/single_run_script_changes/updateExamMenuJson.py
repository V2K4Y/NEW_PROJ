import os, json
from dotenv import load_dotenv
import asyncpg, asyncio

from collections import OrderedDict
from os import makedirs, getenv
from os.path import exists

dotenv_path = os.path.join('../..', '.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

WHITELABEL_CLIENT_MEDIA_TYPES_FOLDER_NAME_MAPPING = {
    'emam_menu': 'exam_menu'
}

def getWhitelabelClientMediaLocation(category, eg_hosttable_prefix):
    eg_hosttable_prefix_hashed = eg_hosttable_prefix + 251994        # We add a random number offset to prevent exposing original client id in URL
    media_folder_name = WHITELABEL_CLIENT_MEDIA_TYPES_FOLDER_NAME_MAPPING.get(category)
    if media_folder_name:
        directory_location = "../../%s/%s/%s" % (getenv('WHITELABEL_CLIENT_MEDIA_PATH'), eg_hosttable_prefix_hashed, media_folder_name)
        return directory_location
    else:
        return None

async def createMenuJson(pool, eg_hosttable_prefix):
    async with pool.acquire() as connection:
        '''
        Check the exam_menu setting is enabled or not.
        If not enabled then skip the menu generation.
        '''
        q = 'SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key=$1 AND client_id=$2;'
        enable_exam_menu_enabled = await connection.fetchval(q, 'show_exam_menu', eg_hosttable_prefix)
        if not enable_exam_menu_enabled:
            return
        
        q = '''
            SELECT L0.ID AS l0_id, COALESCE(LL0.exam_name, L0.exam_name) AS l0_name, L0.image_url AS l0_image, L1.ID AS l1_id, COALESCE(LL1.exam_name, L1.exam_name) AS l1_name, L2.ID AS l2_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name
            FROM eg_exams AS L0
            INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
            INNER JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
            INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
            INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            WHERE ETM.visibility=9
            GROUP BY (L0.ID, LL0.ID, L1.ID, LL1.ID, L2.ID, LL2.ID)
            ORDER BY L0.popularity;
            ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix)
        exams = await connection.fetch(q)

    restructured_exams = OrderedDict()
    for exam in exams:
        if exam['l0_id'] in restructured_exams:
            # pass
            if exam['l1_id'] in restructured_exams[exam['l0_id']][2]:
                restructured_exams[exam['l0_id']][2][exam['l1_id']][1].append([exam['l2_id'], exam['l2_name']])
            else:
                restructured_exams[exam['l0_id']][2][exam['l1_id']] = [exam['l1_name'], [[exam['l2_id'], exam['l2_name']]]]
        else:
            restructured_exams[exam['l0_id']] = [
                exam['l0_name'],
                exam['l0_image'] if exam['l0_image'] else '/static/images/default_exam.png', 
                {
                    exam['l1_id']: [exam['l1_name'], [[exam['l2_id'], exam['l2_name']]]]
                }
            ]
    restructured_exams_list = list(restructured_exams.items())
    menu_dir = getWhitelabelClientMediaLocation('emam_menu', eg_hosttable_prefix)
    if not exists(menu_dir):
        makedirs(menu_dir)
    with open('%s/main_menu.json' % menu_dir, 'w', encoding='utf-8') as f:
        f.write(json.dumps(restructured_exams_list))

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        # Get those clients who enabled the exam menu feature.
        q = "SELECT client_id FROM eg_whitelabel_client_features WHERE meta_key = 'show_exam_menu';"
        db_result_wl_clients = await connection.fetch(q)
    for wlc in db_result_wl_clients:
        print(">> Updating for Exam Menu Json Data for client:",wlc['client_id'])
        await createMenuJson(pool, wlc['client_id'])
    print(">> Updated for all clients")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())