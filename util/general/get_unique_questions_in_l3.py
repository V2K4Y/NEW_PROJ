import os, json, string, sys
from dotenv import load_dotenv
import html2text
import asyncpg, asyncio
from collections import OrderedDict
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

LANG_MAPPING = {"1":{"fullname":"English","lang_code":"ENG","symbol":"E"},"2":{"fullname":"हिन्दी","lang_code":"HIN","symbol":"ह"},"3":{"fullname":"Bi-Lingual","lang_code":"BIL","symbol":"BL"},"4":{"fullname":"తెలుగు","lang_code":"TEL","symbol":"తే"},"5":{"fullname":"संस्कृत","lang_code":"SAN","symbol":"सं"},"6":{"fullname":"বাংলা","lang_code":"BEN","symbol":"ব"},"7":{"fullname":"मराठी","lang_code":"MAR","symbol":"म"},"8":{"fullname":"ગુજરાતી","lang_code":"GUJ","symbol":"ગુ"},"9":{"fullname":"ಕನ್ನಡ","lang_code":"KAN","symbol":"ಕ"},"10":{"fullname":"ଓଡ଼ିଆ","lang_code":"ODI","symbol":"ଓ"},"11":{"fullname":"മലയാളം","lang_code":"MLYM","symbol":"മീ"},"12":{"fullname":"தமிழ்","lang_code":"TAML","symbol":"டி"},"13":{"fullname":"اردو","lang_code":"URD","symbol":"ار"}}


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    data_mappings = OrderedDict()

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])



   # To get below L5 ids, we have used API: https://testseries.edugorilla.com/api/v2/ecatalog/L4/<L2 ID>/<L3 ID> 
   # While using it, do make sure that admin user is logged in, otherwise test ids will not be available
    L3_ids = [47933]
    lang_to_check = ['1']
    async with pool.acquire() as connection:
        for l3_id in L3_ids:
            q = '''
                SELECT L5.ID
                FROM eg_tests AS L5
                LEFT JOIN eg_1_test_subscription AS LL5 ON LL5.ID = L5.ID
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                INNER JOIN eg_sections AS ES ON ES.ID = L5.section_id
                INNER JOIN eg_1_section_subscription AS SS ON SS.ID = ES.ID
                WHERE ES.parent_id = $1
                AND ES.level=4 AND  ETM.visibility IN (7, 9) AND ETM.origin_wl_id = 1;
            '''
            db_result_l5_ids = await connection.fetch(q, l3_id)
            curr_batch_l5_ids = set([key['id'] for key in db_result_l5_ids])
            print(">>>>>>>>>>>>>>>>>> Current L5 batch", curr_batch_l5_ids)
            
            q = '''
                SELECT L5.ID AS l5_id, L5.qdata, L5.answer, L5.test_name AS l5_name, L4.section_name AS l4_name, L3.section_name AS l3_name
                FROM eg_tests AS L5
                INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                WHERE L5.ID = ANY($1::int[])
                ORDER BY L5.ID;
                '''
            l5_nodes_data_array = await connection.fetch(q, curr_batch_l5_ids)

            data_mappings = {}
            for l5_data_node in l5_nodes_data_array:
                try:
                    qdata = json.loads(l5_data_node['qdata'])
                    answer = json.loads(l5_data_node['answer'])
                    for sec_node in qdata['sec_details']:
                        for idx_que, que_node in enumerate(sec_node['sec_questions']):
                            for lang_key, que_data in que_node['que'].items():
                                if lang_key not in lang_to_check:
                                    continue
                                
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
                except Exception as e:
                    print(e)
                    pass
            print(l3_id, len(data_mappings))
    


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())