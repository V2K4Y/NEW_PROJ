import os, json, string, sys
from dotenv import load_dotenv
import html2text
import asyncpg, asyncio
from collections import OrderedDict
from bs4 import BeautifulSoup
from hashlib import sha256
sys.path.append("../../handlers/services")    # path is added to import the function from file which is in different folder.
from detect_duplictes import getHashedString, getFreshdeskLink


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


async def getL5FromRowId(connection, level, level_ids_array, include_in_review, include_current_affairs):
    if level == 2:
        q_args = "L4.exam_id"
    elif level == 3:
        q_args = "L4.parent_id"
    elif level == 5:
        q_args = "L5.ID"
    else:
        return None

    # Check for current affairs.
    optional_condition_include_current_affairs = ""
    optional_q_include_current_affairs = ""
    l3_l4_names_to_exclude = []
    if not include_current_affairs:
        l3_l4_names_to_exclude = [['Current Affairs', 'Current Affair']]
        optional_condition_include_current_affairs = "AND L3.section_name != ALL($3::TEXT[]) AND L4.section_name != ALL($3::TEXT[])"
        optional_q_include_current_affairs = '''
            INNER JOIN eg_l3_tag_name_mapping AS ELTN ON ELTN.l3_id = L3.ID
            INNER JOIN eg_l3_tags AS ELT ON ELT.ID = ELTN.l3_tag_id AND ELT.tag_name_1 != 'Current Affairs'
        '''

    visibility = [9]
    if include_in_review:
        visibility = [7,9]

    # Currently we check duplicats among the tests visibility between 7 (In-Review) and 9 (Published).
    # We don't consider the 5 (Archieved), because they are only kept for historical refernce.
    # We consider the "In-Review" ones because they will eventually go live, and hence play a vital role in duplicate correction.
    q = '''
        SELECT L5.ID AS l5_id
        FROM eg_sections AS L3
        INNER JOIN eg_1_section_subscription AS LL3 ON LL3.ID = L3.ID
        INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
        INNER JOIN eg_1_section_subscription AS LL4 ON LL4.ID = L4.ID
        INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
        INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
        %s
        WHERE %s = $1
        AND L4.origin_wl_id = 1 AND ETM.origin_wl_id = 1 AND ETM.visibility = ANY($2::INT[]) %s
        ORDER BY L4.parent_id, L4.ID, L5.ID;
        ''' % (optional_q_include_current_affairs, q_args, optional_condition_include_current_affairs)
    resp = await connection.fetch(q, level_ids_array, visibility, *l3_l4_names_to_exclude)
    return resp


async def hasImage(que_node, answer, que_data, lang_key, sec_node):
    passage = ""
    if 'pid' in que_node:
        pid = que_node['pid']
        passages = sec_node.get('passages')
        if not passages:
            passage_node = passages.get(pid)
            passage = passage_node[lang_key]

    question_string = que_data['q_string']
    options = que_data['q_option']
    explanation = answer[sec_node['sec_id']][que_node['qid']][lang_key][1]

    html_string = passage + question_string + ''.join(options) + explanation
    if not html_string:
        return False
    soup = BeautifulSoup(html_string, "html.parser")
    for img in soup.find_all('img'):
        src = img.get('src', '').strip()
        if src:
            return True


async def main():
    current_level_id_hash_and_location_mapping = OrderedDict()
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    level = 2                                                                   # Allowed levels: 2, 3, 5
    level_ids_array = [300]                                                     # In this, only add IDs associated with previous level
    lang_to_check = ['1']                                                       # Leave it empty array, if you want to pick questions of all language
    include_in_review = False                                                   # Without this, only "Published" test will be considered
    include_ids_from_l1 = []                                                    # In case some L1 ids are also needed to get unique question count, then provide that ids.
    include_questions_with_images = True                                        # If you want to exclude questions with images, then set it to False
    include_current_affairs = True                                              # If you want to exclude current affairs, then set it to False

    async with pool.acquire() as connection:
        if include_ids_from_l1 and level == 2:
            q = '''
                SELECT L2.ID
                FROM eg_exams AS L2
                INNER JOIN eg_1_exam_subscription AS LL2 ON LL2.ID = L2.ID
                INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                WHERE L1.ID = ANY($1::INT[]);
                '''
            db_result_l2_ids = await connection.fetch(q, include_ids_from_l1)
            level_ids_array.extend([row['id'] for row in db_result_l2_ids])

        overall_unique_hashes = set()
        for level_id in level_ids_array:
            db_result_l5_ids = await getL5FromRowId(connection, level, level_id, include_in_review, include_current_affairs)
            curr_batch_l5_ids = set([key['l5_id'] for key in db_result_l5_ids])
            print(">>>>>>>>>>>>>>>>>> Current L5 batch", len(curr_batch_l5_ids))
            
            q = '''
                SELECT L5.ID AS l5_id, L5.qdata, L5.answer, L5.test_name AS l5_name, L4.section_name AS l4_name, L3.section_name AS l3_name
                FROM eg_tests AS L5
                INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                WHERE L5.ID = ANY($1::int[])
                ORDER BY L5.ID;
                '''
            l5_nodes_data_array = await connection.fetch(q, curr_batch_l5_ids)

            current_level_id_hash_and_location_mapping = {}
            for l5_data_node in l5_nodes_data_array:
                try:
                    qdata = json.loads(l5_data_node['qdata'])
                    answer = json.loads(l5_data_node['answer'])
                    for sec_node in qdata['sec_details']:
                        for idx_que, que_node in enumerate(sec_node['sec_questions']):
                            for lang_key, que_data in que_node['que'].items():
                                if len(lang_to_check) > 0 and lang_key not in lang_to_check:
                                    continue

                                # Check if image inclusion is False and question contains the image
                                if not include_questions_with_images and await hasImage(que_node, answer, que_data, lang_key, sec_node):
                                    continue

                                que_hash = getHashedString(que_node, answer, que_data, lang_key, sec_node)    # "que_hash" is useful to detect sameness
                                location_hash = ''.join([str(l5_data_node['l5_id']), sec_node['sec_id'], str(idx_que+1)])   # "location_hash" is useful to ignore the cases when the duplicate arisese on exactly same question number in 2 languages
                                if que_hash in current_level_id_hash_and_location_mapping:
                                    if location_hash == current_level_id_hash_and_location_mapping[que_hash][-1][-1]:
                                        # Ignore the commoness coming due to same location but different language
                                        continue
                                    curr_que_location = [l5_data_node['l3_name'], l5_data_node['l4_name'], l5_data_node['l5_name'], sec_node['sec_name'][lang_key], idx_que+1, lang_key, getFreshdeskLink(l5_data_node['l5_id'], sec_node['sec_id'], que_node['qid']), location_hash]
                                    current_level_id_hash_and_location_mapping[que_hash].append(curr_que_location)
                                else:
                                    que_location = [l5_data_node['l3_name'], l5_data_node['l4_name'], l5_data_node['l5_name'], sec_node['sec_name'][lang_key], idx_que+1, lang_key, getFreshdeskLink(l5_data_node['l5_id'], sec_node['sec_id'], que_node['qid']), location_hash]
                                    current_level_id_hash_and_location_mapping[que_hash] = [que_location]
                except Exception as e:
                    print(e)
                    pass
            print("    | Level Id: ", level_id)
            print("    | Unique question count in current level: ", len(current_level_id_hash_and_location_mapping))
            overall_unique_hashes.update(current_level_id_hash_and_location_mapping.keys())

        print(">> Overall unique hashes: ", len(overall_unique_hashes))



if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())