import os
import asyncpg, asyncio, aiohttp
from dotenv import load_dotenv
from tornado import escape
from datetime import datetime
from dateutil import tz


dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

# Use prefix for l3 and l4 id key
L3_ID_KEY_PREFIX = "###"
# Home URL
HOME_URL = os.getenv('HOME_URL')

async def callApi(url, data, level=""):
    async with aiohttp.ClientSession() as session:
        # Hence 302 will indirectly signify that test creation was a success
        resp = await session.put(url, data = escape.json_encode(data), allow_redirects=False)
        res_data = escape.json_decode(await resp.read())
        if resp.status != 200:
            print("Something went wrong during %s duplication !" % level)
            return None
        if res_data['status']:
            return res_data['result']['data']
        else:
            print(res_data['msg'])
            return None


async def getTargetL2sWithMarking(connection, banking_current_affairs, optional_L0):
    optional_q = "" if banking_current_affairs else "NOT"
    q = '''
        SELECT L2.ID, L2.current_affairs_marking
        FROM eg_exams AS L2
        INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id AND %s L1.parent_id = $1
        WHERE L2.level = 2 AND L2.duplicate_current_affairs;
        ''' % optional_q
    db_result_l2_ids_with_marking = await connection.fetch(q, optional_L0)
    target_l2_ids_with_marking = {_['id']: escape.json_decode(_['current_affairs_marking']) for _ in db_result_l2_ids_with_marking}
    return target_l2_ids_with_marking


async def getL2DataDs(connection, l2_ids, source_l3_id=None):
    cond_q = "L2.ID = ANY($1::int[])"
    argument = l2_ids
    if source_l3_id:
        # Adding extra condition for only source L3 because if the test is already available in preview or archive then no need to create
        cond_q = " ETM.visibility = 9 AND L3.ID = $1"
        argument = source_l3_id

    # Get L2 all associated data(l3, l4 and l5)
    q = '''
        SELECT L2.ID AS l2_id, L3.ID AS l3_id, L3.section_name AS l3_name, L3.user_id AS l3_user_id, L4.ID AS l4_id, L4.section_name AS l4_name, L4.popularity AS l4_popularity, L4.user_id AS l4_user_id, L5.test_name AS l5_name, L5.ID AS l5_id, ELTNM.l3_tag_id, ELTNM.question_tags 
        FROM eg_exams AS L2
        INNER JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
        INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
        LEFT JOIN eg_l3_tag_name_mapping AS ELTNM ON ELTNM.l3_id = L3.ID
        INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
        LEFT JOIN eg_tests AS L5 ON L5.section_id = L4.ID
        LEFT JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
        WHERE %s
        ORDER BY test_name;
        ''' % (os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'), cond_q)
    
    l2s_data = await connection.fetch(q, argument)
    
    # Prepare DS for L2, L3, L4 and L5
    l2s_assoc_data_ds = dict()
    for data in l2s_data:
        if data['l2_id'] not in l2s_assoc_data_ds:
            l2s_assoc_data_ds[data['l2_id']] = dict()
        if data['l3_name'] not in l2s_assoc_data_ds[data['l2_id']]:
            l2s_assoc_data_ds[data['l2_id']][data['l3_name']] = dict()
            l2s_assoc_data_ds[data['l2_id']][data['l3_name']]['%s_l3_id' % L3_ID_KEY_PREFIX] = [data['l3_id'], data['l3_user_id'], data['l3_tag_id'], data['question_tags']]

        if data['l4_name'] not in l2s_assoc_data_ds[data['l2_id']][data['l3_name']]:
            l2s_assoc_data_ds[data['l2_id']][data['l3_name']][data['l4_name']] = dict()
            l2s_assoc_data_ds[data['l2_id']][data['l3_name']][data['l4_name']]['%s_l4_id' % L3_ID_KEY_PREFIX] = [data['l4_id'], data['l4_user_id'], data['l4_popularity']]

        if data['l5_name'] not in l2s_assoc_data_ds[data['l2_id']][data['l3_name']][data['l4_name']]:
            l2s_assoc_data_ds[data['l2_id']][data['l3_name']][data['l4_name']][data['l5_name']] = data['l5_id']

    return l2s_assoc_data_ds


async def createL3(connection, destination_l2_id, l3_name, user_id, l3_tag_id, question_tags):
    # Duplicate L3
    q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'duplicate_current_affairs_secret_key';"
    secret_key = await connection.fetchval(q)
    url = "%s/wl_admin/content/add_categories" % HOME_URL
    data = {
        'l2_id': destination_l2_id,
        'eg_hosttable_prefix': 1,
        'whitelabel_priviledge_client_id': int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')),
        'level_name': l3_name,
        'level_val': 3,
        'question_tags': question_tags,
        'l3_tag_id': l3_tag_id,
        'user_id': user_id,
        'secret_key': secret_key
    }
    l3_id = await callApi(url, data, level="L3")

    return l3_id


async def createL4(connection, new_l3_id, destination_l2_id, l4_name, user_id):
    # Duplicate L4
    q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'duplicate_current_affairs_secret_key';"
    secret_key = await connection.fetchval(q)
    url = "%s/wl_admin/content/add_categories" % HOME_URL
    data = {
        'l2_id': destination_l2_id,
        'eg_hosttable_prefix': 1,
        'whitelabel_priviledge_client_id': int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')),
        'l3_id': new_l3_id,
        'level_name': l4_name,
        'level_val': 4,
        'user_id': user_id,
        'secret_key': secret_key
    }
    l4_id = await callApi(url, data, level="L4")

    return l4_id


async def duplicateL5(connection, source_l5, l4_id, l5_marking_data):
    # L5 data with updated marks to insert
    # duplicate L5s
    
    q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'duplicate_current_affairs_secret_key';"
    secret_key = await connection.fetchval(q)
    url = "%s/admin/taxonomy_duplicate" % HOME_URL
    data = {'source_l5_id': source_l5, 'destination_l4_id': l4_id, 'l5_marking_data': l5_marking_data, 'secret_key': secret_key}

    return await callApi(url, data, level="L5")

async def updateL4Popularity(connection, L4_id, l4_popularity):
    # Update L4 popularity
    async with connection.transaction():
        q = "UPDATE eg_sections SET popularity = $1 WHERE ID = $2;"
        await connection.execute(q, l4_popularity, L4_id)

        q = "UPDATE eg_%s_section_subscription SET popularity = $1 WHERE ID = $2;" % os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')
        await connection.execute(q, l4_popularity, L4_id)

async def duplicateCurrentAffairs(connection, l3_source_assoc_data, l2s_target_assoc_data_ds, target_l2_ids_with_marking):
    # Check l3, l4 and l5s in target l2s if not then insert
    for l3_name in l3_source_assoc_data.keys():
        # Get source l3_id and remove that item from dict
        source_user_id, source_l3_tag_id, source_question_tags = l3_source_assoc_data[l3_name].pop('%s_l3_id' % L3_ID_KEY_PREFIX)[1:]
        if source_l3_tag_id is None:
            print('L3 Tag Id cannot be "None" for level 3 creation.')
            return False

        for target_l2_id in target_l2_ids_with_marking:
            l5_marking_data = target_l2_ids_with_marking[target_l2_id]
            
            if target_l2_id not in l2s_target_assoc_data_ds:
                print(">>  exam have no any section_subscription for l2_id - %s" % target_l2_id)
                continue
            if l3_name not in l2s_target_assoc_data_ds[target_l2_id]:
                # Insert L3 section data
                l3_id = await createL3(connection, target_l2_id, l3_name, source_user_id, source_l3_tag_id, source_question_tags)
                print("| >> L3 Created for (L2_id: %s, L3_id: %s) %s" % (target_l2_id, l3_id, l3_name))
                l2s_target_assoc_data_ds[target_l2_id][l3_name] = dict()
            else:
                # Get first element which is l3 id
                l3_id = l2s_target_assoc_data_ds[target_l2_id][l3_name]['%s_l3_id' % L3_ID_KEY_PREFIX][0]
            
            if l3_id is None:
                print('L3 Id cannot be "None" for level 4 creation.')
                return False

            for l4_name in l3_source_assoc_data[l3_name].keys():
                # Extract source l4_id by copy the dict into new variable to prevent from lose of l4_id
                l2_source_assoc_data_new = l3_source_assoc_data[l3_name][l4_name].copy()
                l4_user_id = l2_source_assoc_data_new.pop('%s_l4_id' % L3_ID_KEY_PREFIX)[1]
                if l4_name not in l2s_target_assoc_data_ds[target_l2_id][l3_name]:
                    # Insert L4 section data
                    l4_id = await createL4(connection, l3_id, target_l2_id, l4_name, l4_user_id)
                    print(" | >> L4 Created for (L2_id: %s, L3_id: %s, L4_id: %s) %s" % (target_l2_id, l3_id, l4_id, l4_name))
                    l2s_target_assoc_data_ds[target_l2_id][l3_name][l4_name] = dict()
                else:
                    # Extract current l4_id
                    l4_id = l2s_target_assoc_data_ds[target_l2_id][l3_name][l4_name]['%s_l4_id' % L3_ID_KEY_PREFIX][0]
                    source_l4_popularity = l3_source_assoc_data[l3_name][l4_name]['%s_l4_id' % L3_ID_KEY_PREFIX][2]
                    target_l4_popularity = l2s_target_assoc_data_ds[target_l2_id][l3_name][l4_name]['%s_l4_id' % L3_ID_KEY_PREFIX][2]
                    if source_l4_popularity != target_l4_popularity:
                        # here we are updating the target l4 popularity if it is not same as source l4 popularity 
                        # because if target l4 popularity changed from wl admin then we need to update target l4 popularity so that ordering of l4 should be same (Content team requirement:- Shubham).
                        await updateL4Popularity(connection, l4_id, source_l4_popularity)
                if l4_id is None:
                    print('L4 Id cannot be "None" for level 5 creation.')
                    return False

                for l5_name in l2_source_assoc_data_new.keys():
                    if l5_name not in l2s_target_assoc_data_ds[target_l2_id][l3_name][l4_name].keys():
                        # duplicate L5s
                        l5_id = await duplicateL5(connection, l3_source_assoc_data[l3_name][l4_name][l5_name], l4_id, l5_marking_data)
                        if l5_id:
                            l2s_target_assoc_data_ds[target_l2_id][l3_name][l4_name][l5_name] = l5_id
                            print("  | >> test duplicated for (l2_id: %s, l3_id: %s, l4_id: %s, l5_id: %s)" % (target_l2_id, l3_id, l4_id, l5_id))
                    else:
                        print("  | >> test already exists (l2_id: %s, l3_id: %s, l4_id: %s, l5_id: %s)" % (target_l2_id, l3_id, l4_id, l2s_target_assoc_data_ds[target_l2_id][l3_name][l4_name][l5_name]))


async def main():
    print('-----------start------------')
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], max_size=1, min_size=1)
    # L3 Source id to duplicate current affairs data(this will be unchaged) 
    source_l3_ids = [49990, 75211]
    # L0(Banking) on which optional L3 is to be duplicated.
    optional_L0 = 521
    async with pool.acquire() as connection:
        q = 'SELECT ID FROM eg_cron_services WHERE script_name = $1;'
        CRON_ID = await connection.fetchval(q, 'duplicateCurrentAffairsL3L4L5.py')
        if not CRON_ID:
            print(">>  This Script is not registered in eg_cron_services table")
            return

        # L3 source assoc data
        for source_l3_id in source_l3_ids:
            l2_source_assoc_data = await getL2DataDs(connection, None, source_l3_id=source_l3_id)
            if not l2_source_assoc_data:
                print(">>  Source data not found")
            else:
                # Extract source L3 data ds form returned l3_source data with l2
                l3_source_assoc_data = list(l2_source_assoc_data.values())[0]
                # Checking if L3 is for banking current affairs or not.
                banking_current_affairs = True if source_l3_id == 75211 else None
                # Get target l2s to duplicate current affairs
                target_l2_ids_with_marking = await getTargetL2sWithMarking(connection, banking_current_affairs, optional_L0)
                l2_ids_target = list(target_l2_ids_with_marking.keys())
                if not target_l2_ids_with_marking:
                    print(">>  target exams(l2s) not found")
                else:
                    # Get l2s target associated(l3, l4 and l5) data ds
                    l2s_target_assoc_data_ds = await getL2DataDs(connection, l2_ids_target)
                    await duplicateCurrentAffairs(connection, l3_source_assoc_data, l2s_target_assoc_data_ds, target_l2_ids_with_marking)

        # Update eg_cron_services_log Table
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">>  CRON Updated (date: %s, CRON_ID: %s)" % (cron_start_date, CRON_ID))

    print('------------end-------------')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())