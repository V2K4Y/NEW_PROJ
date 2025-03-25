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


async def duplicateL5Data(connection, client_id, source_l5_id, new_l4_id, origin_source, l5_marking_data = None):
    def getUpdatedL5MarkingData(source_l5_data, l5_marking_data):
        # Update Marking for qdata and sect_data
        qdata = escape.json_decode(source_l5_data['qdata'])
        sect_data = escape.json_decode(source_l5_data['sect_data'])
        # update sect_data marking
        for sec_id in sect_data.keys():
            sect_data[sec_id]['slug_pos'] = [l5_marking_data['pos_mark']]
            sect_data[sec_id]['slug_neg'] = [l5_marking_data['neg_mark']]
            sect_data[sec_id]['max_marks'] = l5_marking_data['pos_mark'] * sect_data[sec_id]['q_count']
            sect_data[sec_id]['dist_pos'] = [[1, sect_data[sec_id]['q_count'], l5_marking_data['pos_mark']]]         # taken 1 constant vlaue for single question
            sect_data[sec_id]['dist_neg'] = [[1, sect_data[sec_id]['q_count'], l5_marking_data['neg_mark']]]         # taken 1 constant vlaue for single question

        # Update qdata(questions) marking
        for sec_idx, sec in enumerate(qdata['sec_details']):
            for q_idx, que in enumerate(sec['sec_questions']):
                qdata['sec_details'][sec_idx]['sec_questions'][q_idx]['neg_marks'] = l5_marking_data['neg_mark']
                qdata['sec_details'][sec_idx]['sec_questions'][q_idx]['max_marks'] = l5_marking_data['pos_mark']

        return [source_l5_data['test_name'], escape.json_encode(qdata), source_l5_data['answer'], escape.json_encode(sect_data), source_l5_data['duration'], source_l5_data['sol_passage']]

    async with connection.transaction():
        # Update eg_tests
        if l5_marking_data is None:
            q = '''
                INSERT INTO eg_tests(test_name, qdata, answer, sect_data, duration, section_id, sol_passage)
                    SELECT test_name, qdata, answer, sect_data, duration, $2, sol_passage
                    FROM eg_tests WHERE ID = $1
                RETURNING ID;
                '''
            new_l5_id = await connection.fetchval(q, source_l5_id, new_l4_id)
        else:
            q = '''
                SELECT test_name, qdata, answer, sect_data, duration, sol_passage
                FROM eg_tests WHERE ID = $1;
                '''
            source_l5_data = await connection.fetchrow(q, source_l5_id)
            modified_l5_data = getUpdatedL5MarkingData(source_l5_data, l5_marking_data)
            q = '''
                INSERT INTO eg_tests(test_name, qdata, answer, sect_data, duration, sol_passage, section_id)
                    VALUES($1, $2, $3, $4, $5, $6, $7)
                RETURNING ID;
                '''
            new_l5_id = await connection.fetchval(q, *modified_l5_data, new_l4_id)

        # Update eg_test_meta
        q = '''
            INSERT INTO eg_test_meta(ID, test_submitted_count, test_free, visibility, origin_source, popularity, lang_supported, origin_wl_id, 
                    custom_features, has_passage, qp_percent, qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, 
                    qc_review_completed, qc_review_pass_count, last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, 
                    test_qc_pass, last_date_marks_updated, total_question_count, topic_wise_test, has_sol_passage)
                SELECT $1, 0, test_free, visibility, $4, popularity, lang_supported, $3, custom_features, has_passage, qp_percent, 
                    qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, qc_review_completed, qc_review_pass_count, 
                    last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, test_qc_pass, last_date_marks_updated, 
                    total_question_count, topic_wise_test, has_sol_passage
                FROM eg_test_meta WHERE ID = $2;
            '''
        await connection.execute(q, new_l5_id, source_l5_id, client_id, origin_source)

    return new_l5_id


async def callApi(url, data, level=""):
    async with aiohttp.ClientSession() as session:
        # Hence 302 will indirectly signify that test creation was a success
        resp = await session.put(url, data = escape.json_encode(data), allow_redirects=False)
        response = await resp.read()
        if resp.status == 200:
            res_data = escape.json_decode(response)
            if res_data['status']:
                return res_data['result']['data']
            else:
                print(res_data['msg'])
                if "Level name already exists" in res_data['msg']:
                    print(">> Trying again with new name")
                    data['level_name'] = "%s new" % data['level_name']
                    return await callApi(url, data, level="L3")
                else:
                    raise Exception(await resp.read())
        else:
            print("Something went wrong during %s duplication !" % level)
            raise Exception(await resp.read())
        
async def createL3(client_url, connection, destination_l2_id, l3_name, user_id, l3_tag_id):
    # Duplicate L3
    q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'duplicate_current_affairs_secret_key';"
    secret_key = await connection.fetchval(q)
    url = "%s/wl_admin/content/add_categories" % client_url
    data = {
        'l2_id': destination_l2_id,
        'eg_hosttable_prefix': 3184, # www.rankboostjee.in
        'whitelabel_priviledge_client_id': int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')),
        'level_name': l3_name,
        'level_val': 3,
        'l3_tag_id': l3_tag_id,
        'user_id': user_id,
        'secret_key': secret_key
    }
    l3_id = await callApi(url, data, level="L3")
    return l3_id


async def createL4(client_url, connection, new_l3_id, destination_l2_id, l4_name, user_id):
    # Duplicate L4
    q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'duplicate_current_affairs_secret_key';"
    secret_key = await connection.fetchval(q)
    url = "%s/wl_admin/content/add_categories" % client_url
    data = {
        'l2_id': destination_l2_id,
        'eg_hosttable_prefix': 3184, # www.rankboostjee.in
        'whitelabel_priviledge_client_id': int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')),
        'l3_id': new_l3_id,
        'level_name': l4_name,
        'level_val': 4,
        'user_id': user_id,
        'secret_key': secret_key
    }
    l4_id = await callApi(url, data, level="L4")
    return l4_id


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    target_origin_wl_id = 3184 # www.rankboostjee.in
    source_origin_wl_id = 1537 # jeesankalp
    client_url = "https://www.rankboostjee.in"
    target_l2_id = 290
    destination_l2_id = 290
    origin_source = 'jeesnklp'
    # Create levels as present on client
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT L3.ID, L3.exam_id, COALESCE(LL3.section_name, L3.section_name) AS l3_name, TNM.l3_tag_id AS tag_id
                FROM eg_sections L3
                INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                INNER JOIN eg_l3_tag_name_mapping AS TNM ON TNM.l3_id = L3.ID
                WHERE L3.exam_id = $1 AND L3.ID IN (
                    SELECT L3.ID
                    FROM eg_sections L3
                    INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID AND ETM.visibility IN (9) AND ETM.origin_wl_id IN (1, %s)
                )
                ORDER BY l3_name
                ''' % (source_origin_wl_id, source_origin_wl_id, source_origin_wl_id, source_origin_wl_id)
            db_result_row_l3s = await connection.fetch(q, target_l2_id)
            for index, db_res_l3_row in enumerate(db_result_row_l3s):
                print()
                print(">> Copying data of %s out of %s" % (index+1, len(db_result_row_l3s)))
                print()
                new_l3_id = await createL3(client_url, connection, destination_l2_id, db_res_l3_row['l3_name'], 1, db_res_l3_row['tag_id'])
                print("> New L3 Id created sucessfully: ", new_l3_id)
                # Get all L4s in source l3
                q = '''
                    SELECT L4.ID, COALESCE(LL4.section_name, L4.section_name) AS l4_name
                    FROM eg_sections L4
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    WHERE L4.parent_id = $1 AND L4.ID IN (
                        SELECT L4.ID
                        FROM eg_sections AS L4
                        INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                        INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                        INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID AND ETM.visibility IN (9) AND ETM.origin_wl_id IN (1, %s)
                    )
                    ORDER BY l4_name
                    ''' % (source_origin_wl_id, source_origin_wl_id, source_origin_wl_id)
                db_result_row_l4s = await connection.fetch(q, db_res_l3_row['id'])
                for db_res_l4_row in db_result_row_l4s:
                    new_l4_id = await createL4(client_url, connection, new_l3_id, destination_l2_id, db_res_l4_row['l4_name'], 1)
                    print("> New L4 Id created sucessfully: ", new_l4_id)
                    q = '''
                        SELECT ET.ID FROM eg_tests AS ET
                        INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                        WHERE ET.section_id = $1 AND ETM.origin_wl_id = ANY($2::INT[]) AND visibility = 9;
                        '''
                    for L5 in await connection.fetch(q, db_res_l4_row['id'], [1, source_origin_wl_id]):
                        print("> Copying test for the above L4 id")
                        await duplicateL5Data(connection, target_origin_wl_id, L5['id'], new_l4_id, origin_source)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())

'''
NOTE: If an issue occurs during the execution of this script, use the 'delete_unnecessary_l2_duplicated_data.py' script to delete the data.
'''