import json, string, re
import html2text
from hashlib import sha256
from collections import OrderedDict


RESOURCSES = dict()


def initResources():
    global RESOURCSES

    # We are using "HTML2Text" instead of other libraries like "BeautifulSoup" because it is faster than them
    h2t = html2text.HTML2Text()
    h2t.ignore_links = True
    RESOURCSES['h2t'] = h2t

    table_punctaion_remove = str.maketrans('', '', string.punctuation)
    RESOURCSES['table_punctaion_remove'] = table_punctaion_remove

    table_whitespace_remove = str.maketrans('', '', string.whitespace)
    RESOURCSES['table_whitespace_remove'] = table_whitespace_remove

    RESOURCSES['lang_mapping'] = {"1":{"fullname":"English","lang_code":"ENG","symbol":"E"},"2":{"fullname":"हिन्दी","lang_code":"HIN","symbol":"ह"},"3":{"fullname":"Bi-Lingual","lang_code":"BIL","symbol":"BL"},"4":{"fullname":"తెలుగు","lang_code":"TEL","symbol":"తే"},"5":{"fullname":"संस्कृत","lang_code":"SAN","symbol":"सं"},"6":{"fullname":"বাংলা","lang_code":"BEN","symbol":"ব"},"7":{"fullname":"मराठी","lang_code":"MAR","symbol":"म"},"8":{"fullname":"ગુજરાતી","lang_code":"GUJ","symbol":"ગુ"},"9":{"fullname":"ಕನ್ನಡ","lang_code":"KAN","symbol":"ಕ"},"10":{"fullname":"ଓଡ଼ିଆ","lang_code":"ODI","symbol":"ଓ"},"11":{"fullname":"മലയാളം","lang_code":"MLYM","symbol":"മീ"},"12":{"fullname":"தமிழ்","lang_code":"TAML","symbol":"டி"},"13":{"fullname":"اردو","lang_code":"URD","symbol":"ار"}}


def removeURL(text):
    return re.sub(r'http\S+', '', text)


def preprocessText(string_data):
    # Get text from HTML
    str1 = RESOURCSES['h2t'].handle(string_data)
    # Remove punctuations
    str2 = str1.translate(RESOURCSES['table_punctaion_remove'])
    # Remove whitespaces
    str3 = str2.translate(RESOURCSES['table_whitespace_remove'])
    # Remove URL if present (Weirdly the parameter "ignore_links" in "HTML2Text" doesn't ignores the URLs present in the string. Hence we expliitly do it via regex)
    str4 = re.sub(r'http\S+', '', str3)
    return str4


def getStringHash(string_data):
    return sha256(string_data.encode()).hexdigest()


def getLangNameFromCode(lang_code):
    return RESOURCSES['lang_mapping'][lang_code]['fullname']


def getFreshdeskLink(test_id, sec_id, qid):
    return "https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s" % (test_id, sec_id, qid)


async def getL5FromRowId(connection, origin_wl_id, level, row_id):
    if level == 2:
        q_args = "L4.exam_id"
    elif level == 3:
        q_args = "L4.parent_id"
    else:
        return None

    q = '''
        SELECT L5.ID AS l5_id
        FROM eg_sections AS L4
        INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
        INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
        INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
        WHERE %s = $1
        AND L4.origin_wl_id = $2 AND ETM.origin_wl_id = $2 AND ETM.visibility IN (9)
        ORDER BY L4.parent_id, L4.ID, L5.ID;
        ''' % (origin_wl_id, q_args)
    resp = await connection.fetch(q, row_id, origin_wl_id)
    return resp


async def detectWithinSameLevelByStringMethod(connection, origin_wl_id, level, row_id):
    '''
    Detect duplicate report within the same level using "String Comparison Method".
    The primary function to reduce the string into simple form is "preprocessText()".
    Currently its a 4 step process.
    '''
    data_mappings = OrderedDict()

    all_l5_id_nodes_in_l2 = await getL5FromRowId(connection, origin_wl_id, level, row_id)
    batch_size = 200
    for st_idx in range(0, len(all_l5_id_nodes_in_l2), batch_size):
        curr_batch_l5_ids = list(map(lambda node: node['l5_id'], all_l5_id_nodes_in_l2[st_idx : st_idx + batch_size]))
        q = '''
            SELECT L5.ID AS l5_id, L5.qdata, L5.test_name AS l5_name, L4.section_name AS l4_name, L3.section_name AS l3_name
            FROM eg_tests AS L5
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
            WHERE L5.ID = ANY($1::int[])
            ORDER BY L5.ID;
            '''
        l5_nodes_data_array = await connection.fetch(q, curr_batch_l5_ids)

        for l5_data_node in l5_nodes_data_array:
            qdata = json.loads(l5_data_node['qdata'])
            for sec_node in qdata['sec_details']:
                for idx_que, que_node in enumerate(sec_node['sec_questions']):
                    for lang_key, que_data in que_node['que'].items():
                        if que_node['qtmpl'] in [4, 5]:
                            # These are subjective questions and don't have options
                            processed_que = preprocessText(que_data['q_string'])
                        else:
                            processed_que = preprocessText(que_data['q_string'] + que_data['q_option'][0])
                        que_hash = getStringHash(processed_que)                                                     # "que_hash" is useful to detect sameness
                        location_hash = ''.join([str(l5_data_node['l5_id']), sec_node['sec_id'], str(idx_que+1)])   # "location_hash" is useful to ignore the cases when the duplicate arisese on exactly same question number in 2 languages
                        if que_hash in data_mappings:
                            curr_que_location = [l5_data_node['l3_name'], l5_data_node['l4_name'], l5_data_node['l5_name'], sec_node['sec_name'][lang_key], idx_que+1, lang_key, getFreshdeskLink(l5_data_node['l5_id'], sec_node['sec_id'], que_node['qid']), location_hash]
                            data_mappings[que_hash].append(curr_que_location)
                        else:
                            que_location = [l5_data_node['l3_name'], l5_data_node['l4_name'], l5_data_node['l5_name'], sec_node['sec_name'][lang_key], idx_que+1, lang_key, getFreshdeskLink(l5_data_node['l5_id'], sec_node['sec_id'], que_node['qid']), location_hash]
                            data_mappings[que_hash] = [que_location]

    csv_rows = [['L3', 'L4', 'L5', 'sec_name', 'que_number', 'language', 'Direct Link']]
    duplicates_count = 0
    for value_ds in data_mappings.values():
        # Delete the commoness coming due to same location but different language
        location_hash_history, del_idx_array = set(), []
        for idx_row, row in enumerate(value_ds):
            location_hash = row[-1]
            if location_hash in location_hash_history:
                del_idx_array.append(idx_row)
            location_hash_history.add(location_hash)
        for idx_row in reversed(del_idx_array):
            del value_ds[idx_row]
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
    return csv_rows, duplicates_count


################################# RESOURCE INITIALIZATIONS #####################################
initResources()
################################################################################################