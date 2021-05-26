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

# Cron ID
CRON_ID = None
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


async def getTargetL2sWithMarking(connection):
    q = '''
        SELECT ID, current_affairs_marking
        FROM eg_exams
        WHERE LEVEL = 2 AND duplicate_current_affairs;
        '''
    resp_data = await connection.fetch(q)
    target_l2_ids_with_marking = [[_['id'], escape.json_decode(_['current_affairs_marking'])] for _ in resp_data]

    # Extract target l2_ids
    l2_ids_target = [_[0] for _ in target_l2_ids_with_marking]

    return target_l2_ids_with_marking, l2_ids_target


def getL2sDataDsWithL3L4L5(assoc_data):
    # Prepare DS for L2, L3, L4 and L5
    l2s_assoc_data_ds = dict()
    for data in assoc_data:
        if data['l2_id'] not in l2s_assoc_data_ds:
            l2s_assoc_data_ds[data['l2_id']] = dict()
        if data['l3_name'] not in l2s_assoc_data_ds[data['l2_id']]:
            l2s_assoc_data_ds[data['l2_id']][data['l3_name']] = dict()
            l2s_assoc_data_ds[data['l2_id']][data['l3_name']]['%s_l3_id' % L3_ID_KEY_PREFIX] = data['l3_id']

        if data['l4_name'] not in l2s_assoc_data_ds[data['l2_id']][data['l3_name']]:
            l2s_assoc_data_ds[data['l2_id']][data['l3_name']][data['l4_name']] = dict()
            l2s_assoc_data_ds[data['l2_id']][data['l3_name']][data['l4_name']]['%s_l4_id' % L3_ID_KEY_PREFIX] = data['l4_id']

        if data['l5_name'] not in l2s_assoc_data_ds[data['l2_id']][data['l3_name']][data['l4_name']]:
            l2s_assoc_data_ds[data['l2_id']][data['l3_name']][data['l4_name']][data['l5_name']] = data['l5_id']

    return l2s_assoc_data_ds


async def getL2DataDs(connection, l2_ids, l3_id = None):
    cond_q = "L2.ID = ANY($1::int[])"
    argument = l2_ids
    if l3_id:
        cond_q = "L3.ID = $1"
        argument = l3_id

    # Get L2 all associated data(l3, l4 and l5)
    q = '''
        SELECT L2.ID AS l2_id, L3.ID AS l3_id, L3.section_name AS l3_name, L4.ID AS l4_id, L4.section_name AS l4_name, L5.test_name AS l5_name, L5.ID AS l5_id
        FROM eg_tests AS L5
        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
        INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
        INNER JOIN eg_exams AS L2 ON L2.ID  = L4.exam_id
        INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID = L3.ID
        INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
        WHERE ETM.visibility = 9 AND %s;
        ''' % (os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'), cond_q)
    
    l2s_data = await connection.fetch(q, argument)
    
    return getL2sDataDsWithL3L4L5(l2s_data)


async def duplicateL3(connection, destination_l2_id, source_l3_id):
    # Duplicate L3
    async with connection.transaction():
        q = '''
            INSERT INTO eg_sections(section_name, exam_id, popularity, level, origin_wl_id)
                SELECT section_name, $1, popularity, level, origin_wl_id
                FROM eg_sections WHERE ID = $2
            RETURNING ID;
            '''
        l3_id = await connection.fetchval(q, destination_l2_id, source_l3_id)
        # Insert L3 into section subscription
        q = '''
            INSERT INTO eg_%s_section_subscription(ID, popularity, level)
                SELECT $1, popularity, level
                FROM eg_sections WHERE ID = $2;
            ''' % os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')
        await connection.execute(q, l3_id, source_l3_id)

        q = '''
            INSERT INTO eg_l3_tag_name_mapping(l3_id, question_tags, l3_tag_id)
            SELECT $1, question_tags, l3_tag_id
            FROM eg_l3_tag_name_mapping WHERE l3_id = $2;
            '''
        await connection.execute(q, l3_id, source_l3_id)

    q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'duplicate_current_affairs_secret_key';"
    secret_key = await connection.fetchval(q)
    url = "%s/wl_admin/content/add_categories" % HOME_URL
    data = {
        'l2_id': destination_l2_id,
        'l3_id': l3_id,
        'level_val': 3,
        'eg_hosttable_prefix': 1,
        'secret_key': secret_key
    }
    await callApi(url, data, level="L3")

    return l3_id


async def duplicateL4(connection, new_l3_id, destination_l2_id, source_l4_id):
    # Duplicate L4
    async with connection.transaction():
        q = '''
            INSERT INTO eg_sections(section_name, parent_id, exam_id, popularity, level, origin_wl_id)
                SELECT section_name, $1, $2, popularity, level, origin_wl_id
                FROM eg_sections WHERE ID = $3
            RETURNING ID;
            '''
        l4_id = await connection.fetchval(q, new_l3_id, destination_l2_id, source_l4_id)

        q = '''
            INSERT INTO eg_%s_section_subscription(ID, popularity, level)
                SELECT $1, popularity, level
                FROM eg_sections WHERE ID = $2;
            ''' % os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')
        await connection.execute(q, l4_id, source_l4_id)

    q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'duplicate_current_affairs_secret_key';"
    secret_key = await connection.fetchval(q)
    url = "%s/wl_admin/content/add_categories" % HOME_URL
    data = {
        'l3_id': new_l3_id,
        'l4_id': l4_id,
        'level_val': 4,
        'eg_hosttable_prefix': 1,
        'secret_key': secret_key
    }
    await callApi(url, data, level="L4")

    return l4_id


async def duplicateL5(connection, source_l5, l4_id, l5_marking_data):
    # L5 data with updated marks to insert
    # duplicate L5s
    
    q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'duplicate_current_affairs_secret_key';"
    secret_key = await connection.fetchval(q)
    url = "%s/admin/taxonomy_duplicate" % HOME_URL
    data = {'source_l5_id': source_l5, 'destination_l4_id': l4_id, 'l5_marking_data': l5_marking_data, 'secret_key': secret_key}
    return await callApi(url, data, level="L5")


async def duplicateCurrentAffairs(connection, l3_source_assoc_data, l2s_target_assoc_data_ds, target_l2_ids_with_marking):
    # Check l3, l4 and l5s in target l2s if not then insert
    for l3 in l3_source_assoc_data.keys():
        # Get source l3_id and remove that item from dict
        source_l3_id = l3_source_assoc_data[l3].pop('%s_l3_id' % L3_ID_KEY_PREFIX)
        for target_l2 in target_l2_ids_with_marking:
            target_l2_id = target_l2[0]
            l5_marking_data = target_l2[1]
            
            if target_l2_id not in l2s_target_assoc_data_ds:
                print("!!!!!!!!!!!!!!!!!!!!!!!!!!!  exam have no any section_subscription for l2_id - %s" % target_l2_id)
                continue
            if l3 not in l2s_target_assoc_data_ds[target_l2_id]:
                # Insert L3 section data
                l3_id = await duplicateL3(connection, target_l2_id, source_l3_id)
                l2s_target_assoc_data_ds[target_l2_id][l3] = dict()
            else:
                l3_id = l2s_target_assoc_data_ds[target_l2_id][l3]['%s_l3_id' % L3_ID_KEY_PREFIX]

            for l4 in l3_source_assoc_data[l3].keys():
                # Extract source l4_id by copy the dict into new variable to prevent from lose of l4_id
                l2_source_assoc_data_new = l3_source_assoc_data[l3][l4].copy()
                source_l4_id = l2_source_assoc_data_new.pop('%s_l4_id' % L3_ID_KEY_PREFIX)
                if l4 not in l2s_target_assoc_data_ds[target_l2_id][l3]:
                    # Insert L4 section data
                    l4_id = await duplicateL4(connection, l3_id, target_l2_id, source_l4_id)
                    l2s_target_assoc_data_ds[target_l2_id][l3][l4] = dict()
                else:
                    # Extract current l4_id
                    l4_id = l2s_target_assoc_data_ds[target_l2_id][l3][l4]['%s_l4_id' % L3_ID_KEY_PREFIX]
                
                for l5 in l2_source_assoc_data_new.keys():
                    if l5 not in l2s_target_assoc_data_ds[target_l2_id][l3][l4].keys():
                        # duplicate L5s
                        l5_id = await duplicateL5(connection, l3_source_assoc_data[l3][l4][l5], l4_id, l5_marking_data)
                        if l5_id:
                            l2s_target_assoc_data_ds[target_l2_id][l3][l4][l5] = l5_id
                            print(">>>>>>>>>>>>>>>>>>>>>>>>>>>>>> test duplicated for (l2_id: %s, l3_id: %s, l4_id: %s, l5_id: %s)" % (target_l2_id, l3_id, l4_id, l5_id))
                    else:
                        print("!!!!!!!!!!!!!!!!!!!!!!!!!!!!! test already exists (l2_id: %s, l3_id: %s, l4_id: %s, l5_id: %s)" % (target_l2_id, l3_id, l4_id, l2s_target_assoc_data_ds[target_l2_id][l3][l4][l5]))


async def main():
    global CRON_ID
    print('-----------start------------')
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], max_size=1, min_size=1)
    # L3 Source id to duplicate current affairs data(this will be unchaged) 
    l3_id_source = 33826
    async with pool.acquire() as connection:
        q = 'SELECT ID FROM eg_cron_services WHERE script_name = $1'
        CRON_ID = await connection.fetchval(q, 'duplicateCurrentAffairsL3L4L5.py')
        # L3 source assoc data
        l2_source_assoc_data = await getL2DataDs(connection, None, l3_id=l3_id_source)
        if not l2_source_assoc_data:
            return print(">>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>", 'Source data not found')
        
        # Extract source L3 data ds form returned l3_source data with l2
        l3_source_assoc_data = list(l2_source_assoc_data.values())[0]
        # Get target l2s to duplicate current affairs
        target_l2_ids_with_marking, l2_ids_target = await getTargetL2sWithMarking(connection)
        if not target_l2_ids_with_marking:
            return print(">>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>", 'target exams(l2s) not found')

        # Get l2s target associated(l3, l4 and l5) data ds
        l2s_target_assoc_data_ds = await getL2DataDs(connection, l2_ids_target)
        await duplicateCurrentAffairs(connection, l3_source_assoc_data, l2s_target_assoc_data_ds, target_l2_ids_with_marking)
        # Update eg_cron_services_log Table

        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">>>>>>>>>>>>>>>>>>>>>>>> CRON Updated (date: %s, CRON_ID: %s)" % (cron_start_date, CRON_ID))

    print('------------end-------------')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())