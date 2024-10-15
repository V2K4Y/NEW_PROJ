import json, string, os, sys
import html2text
from hashlib import sha256
from collections import OrderedDict
from dotenv import load_dotenv
import asyncpg, asyncio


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

LANG_MAPPING = {"1":{"fullname":"English","lang_code":"ENG","symbol":"E"},"2":{"fullname":"हिन्दी","lang_code":"HIN","symbol":"ह"},"3":{"fullname":"Bi-Lingual","lang_code":"BIL","symbol":"BL"},"4":{"fullname":"తెలుగు","lang_code":"TEL","symbol":"తే"},"5":{"fullname":"संस्कृत","lang_code":"SAN","symbol":"सं"},"6":{"fullname":"বাংলা","lang_code":"BEN","symbol":"ব"},"7":{"fullname":"मराठी","lang_code":"MAR","symbol":"म"},"8":{"fullname":"ગુજરાતી","lang_code":"GUJ","symbol":"ગુ"},"9":{"fullname":"ಕನ್ನಡ","lang_code":"KAN","symbol":"ಕ"},"10":{"fullname":"ଓଡ଼ିଆ","lang_code":"ODI","symbol":"ଓ"},"11":{"fullname":"മലയാളം","lang_code":"MLYM","symbol":"മീ"},"12":{"fullname":"தமிழ்","lang_code":"TAML","symbol":"டி"},"13":{"fullname":"اردو","lang_code":"URD","symbol":"ار"}}


def initResources():
    # We are initlizing resource everytime rather than ones globally, because for large number of tests it was observerd that some garbage value gets accumulated in the instance,
    # which affects the accuracy of duplicate detection, and even when data is duplicate, its starts getting shown as not duplicate.
    resources = dict()
    # We are using "HTML2Text" instead of other libraries like "BeautifulSoup" because it is faster than them
    h2t = html2text.HTML2Text()
    h2t.ignore_images, h2t.ignore_links = False, True
    resources['h2t'] = h2t

    table_punctaion_remove = str.maketrans('', '', string.punctuation)
    resources['table_punctaion_remove'] = table_punctaion_remove

    table_whitespace_remove = str.maketrans('', '', string.whitespace)
    resources['table_whitespace_remove'] = table_whitespace_remove
    return resources


def preprocessText(string_data):
    resources = initResources()
    # Get text from HTML
    str1 = resources['h2t'].handle(string_data)
    # Remove punctuations
    str2 = str1.translate(resources['table_punctaion_remove'])
    # Remove whitespaces
    str3 = str2.translate(resources['table_whitespace_remove'])
    return str3


def getStringHash(string_data):
    return sha256(string_data.encode()).hexdigest()


def getLangNameFromCode(lang_code):
    return LANG_MAPPING[lang_code]['fullname']


def getFreshdeskLink(test_id, sec_id, qid):
    return "https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s" % (test_id, sec_id, qid)


async def getL5FromRowId(connection, origin_wl_id, level, row_ids_array):
    if level == 2:
        q_args = "L4.exam_id"
    elif level == 3:
        q_args = "L4.parent_id"
    elif level == 5:
        q_args = "L5.ID"
    else:
        return None

    # Currently we check duplicats among the tests visibility between 7 (In-Review) and 9 (Published).
    # We don't consider the 5 (Archieved), because they are only kept for historical refernce.
    # We consider the "In-Review" ones because they will eventually go live, and hence play a vital role in duplicate correction.
    q = '''
        SELECT L5.ID AS l5_id
        FROM eg_sections AS L4
        INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
        INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
        INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
        WHERE %s = ANY($1::INT[])
        AND L4.origin_wl_id = $2 AND ETM.origin_wl_id = $2 AND ETM.visibility IN (7, 9)
        ORDER BY L4.parent_id, L4.ID, L5.ID;
        ''' % (origin_wl_id, q_args)
    resp = await connection.fetch(q, row_ids_array, origin_wl_id)
    return resp

def getHashedString(que_node, answer, que_data, lang_key, sec_node):
    processed_que = ''
    if 'pid' in que_node:
        pid = que_node['pid']
        passages = sec_node.get('passages')
        if passages is not None:
            passage_node = passages.get(pid)
            if passage_node:
                processed_que += preprocessText(passage_node[lang_key])

    if que_node['qtmpl'] in [4, 5]:
        # These are subjective questions and don't have options
        processed_que += preprocessText(que_data['q_string'])
    else:
        # Here we are concat the question string and correct option string to find duplicate questions
        processed_correct_option = ''
        if 1 in answer[sec_node['sec_id']][que_node['qid']][lang_key][0]:
            '''
            We are checking this condition here because some of the L5 contains the wrong data.
            If there is no element in the answer list that contains the value 1, we skipped this process.
            '''
            correct_option_index = answer[sec_node['sec_id']][que_node['qid']][lang_key][0].index(1)
            processed_correct_option = preprocessText(que_data['q_option'][correct_option_index])
        processed_que += '%s%s%s%s' % (preprocessText(que_data['q_string']), processed_correct_option, que_node['qtmpl'], len(que_data['q_option']))
    return getStringHash(processed_que)


async def detectWithinSameLevelByStringMethod(origin_wl_id, level, row_ids_array, token):
    '''
    Detect duplicate report within the same level using "String Comparison Method".
    The primary function to reduce the string into simple form is "preprocessText()".
    Currently its a 4 step process.
    '''
    data_mappings = OrderedDict()

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        all_l5_id_nodes_in_level = await getL5FromRowId(connection, origin_wl_id, level, row_ids_array)
        batch_size = 200
        for st_idx in range(0, len(all_l5_id_nodes_in_level), batch_size):
            curr_batch_l5_ids = list(map(lambda node: node['l5_id'], all_l5_id_nodes_in_level[st_idx : st_idx + batch_size]))
            q = '''
                SELECT L5.ID AS l5_id, L5.qdata, L5.answer, L5.test_name AS l5_name, L4.section_name AS l4_name, L3.section_name AS l3_name
                FROM eg_tests AS L5
                INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                WHERE L5.ID = ANY($1::int[])
                ORDER BY L5.ID;
                '''
            l5_nodes_data_array = await connection.fetch(q, curr_batch_l5_ids)

            for l5_data_node in l5_nodes_data_array:
                qdata = json.loads(l5_data_node['qdata'])
                answer = json.loads(l5_data_node['answer'])
                for sec_node in qdata['sec_details']:
                    for idx_que, que_node in enumerate(sec_node['sec_questions']):
                        for lang_key, que_data in que_node['que'].items():
                            que_hash = getHashedString(que_node, answer, que_data, lang_key, sec_node)    # "que_hash" is useful to detect sameness
                            location_hash = ''.join([str(l5_data_node['l5_id']), sec_node['sec_id'], str(idx_que+1)])   # "location_hash" is useful to ignore the cases when the duplicate arisese on exactly same question number in 2 languages
                            if que_hash in data_mappings:
                                if location_hash == data_mappings[que_hash][-1][-1]:
                                    # Ignore the commoness coming due to same location but different language
                                    continue
                                curr_que_location = [l5_data_node['l3_name'], l5_data_node['l4_name'], l5_data_node['l5_name'], sec_node['sec_name'][lang_key], idx_que+1, lang_key, getFreshdeskLink(l5_data_node['l5_id'], sec_node['sec_id'], que_node['qid']), location_hash]
                                data_mappings[que_hash].append(curr_que_location)
                            else:
                                que_location = [l5_data_node['l3_name'], l5_data_node['l4_name'], l5_data_node['l5_name'], sec_node['sec_name'][lang_key], idx_que+1, lang_key, getFreshdeskLink(l5_data_node['l5_id'], sec_node['sec_id'], que_node['qid']), location_hash]
                                data_mappings[que_hash] = [que_location]

    csv_rows = [['L3', 'L4', 'L5', 'sec_name', 'que_number', 'language', 'Direct Link']]
    duplicates_count = 0
    for value_ds in data_mappings.values():
        # Consider only the cases where the count is more than 1 after cases coming from locations sameness is removed
        if len(value_ds) == 1:
            continue
        duplicates_count += 1
        for row in value_ds:
            # Make a copy and ignore location hash coming at end
            que_location = row[:-1]
            # Convert language name into human readable
            que_location[-2] = getLangNameFromCode(que_location[-2])
            # Append to CSV rows
            csv_rows.append(que_location)
        csv_rows.append([""])
    
    # Json file data
    final_json_ds = {
        'csv_rows': csv_rows,
        'duplicates_count': duplicates_count,
        'total_l5_counts': len(all_l5_id_nodes_in_level)
    }

    # name of json file
    csv_filename = "%s/%s.json" % (os.getenv('TEMP_DUMP_FOLDER'), token)
    with open(csv_filename, 'w') as f:
        f.write(json.dumps(final_json_ds))

################################# RESOURCE INITIALIZATIONS #####################################
initResources()
################################################################################################

if __name__ == "__main__":
    row_ids = json.loads(sys.argv[1])
    level = int(sys.argv[2])
    client_id = int(sys.argv[3])
    token = sys.argv[4]
    loop = asyncio.get_event_loop()
    out = loop.run_until_complete(detectWithinSameLevelByStringMethod(client_id, level, row_ids, token))
    print(out)
