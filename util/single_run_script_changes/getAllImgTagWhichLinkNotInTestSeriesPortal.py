import os, csv
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado import escape
from bs4 import BeautifulSoup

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    async with pool.acquire() as connection:
        q = '''
            SELECT L5.ID FROM eg_tests AS L5
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            WHERE ETM.origin_wl_id = 1
            ORDER BY L5.ID ASC;
            '''
        test_ids = await connection.fetch(q)
    
    total_test_ids = len(test_ids)
    batch_size = 100
    csv_file_path = "quetion_link_for_image_available_for_other_domain_not_test_series.csv"
    data_list_header = ["Image Location", "Position", "Language"]
    with open(csv_file_path, mode='a', newline='') as file:
        writer = csv.writer(file)
        writer.writerow(data_list_header)
        
    for row_idx in range(0, len(test_ids), batch_size):
        curr_batch_test_ids = [_['id'] for _ in test_ids[row_idx : row_idx + batch_size]]
        async with pool.acquire() as connection:
            q = "SELECT ID, qdata, answer, sol_passage FROM eg_tests WHERE ID = ANY($1::INT[]);"
            db_result = await connection.fetch(q, curr_batch_test_ids)
        quetion_link_for_image_available_for_other_domain_not_test_series = []
        for data in db_result:
            l5_id = data['id']
            qdata = escape.json_decode(data['qdata'])
            answer = escape.json_decode(data['answer'])
            is_sol_passage = False
            if data['sol_passage'] is not None:
                sol_passage = escape.json_decode(data['sol_passage'])
                is_sol_passage = True
                
            for sec_node in qdata['sec_details']:
                sec_id = sec_node['sec_id']
                for que_node in sec_node['sec_questions']:
                    qid = que_node['qid']
                    for qno_lang in que_node['que']:
                        q_string = que_node['que'][qno_lang]["q_string"]
                        q_option = que_node['que'][qno_lang]["q_option"]
                        question_soup = BeautifulSoup(q_string, 'html.parser')
                        for qno_img in question_soup.find_all('img'):
                            if qno_img.has_attr('src'):
                                if qno_img['src'] and (qno_img['src'][0:7] != "static/" and "testseries.edugorilla.com" not in qno_img['src']):
                                    quetion_link_for_image_available_for_other_domain_not_test_series.append(["https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid), "Quetion", qno_lang])
                                    break
                        for index, one_option in enumerate(q_option, start=1):
                            option_soup = BeautifulSoup(one_option, 'html.parser')
                            for option_img in option_soup.find_all('img'):
                                if option_img.has_attr('src'):
                                    if option_img['src'] and (option_img['src'][0:7] != "static/" and "testseries.edugorilla.com" not in option_img['src']):
                                        quetion_link_for_image_available_for_other_domain_not_test_series.append(["https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid), "Option No %s" %index, qno_lang])
                                        break
                        if sec_id in answer and qid in answer[sec_id]:
                            answare_string = answer[sec_id][qid][qno_lang][1]
                            if answare_string.strip() != '':
                                answare_string_soup = BeautifulSoup(answare_string, 'html.parser')
                                for ans_img in answare_string_soup.find_all('img'):
                                    if ans_img.has_attr('src'):
                                        if ans_img['src'] and (ans_img['src'][0:7] != "static/" and "testseries.edugorilla.com" not in ans_img['src']):
                                            quetion_link_for_image_available_for_other_domain_not_test_series.append(["https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid), "Answare", qno_lang])
                                            break
                        if "passages" in sec_node and "pid" in que_node:
                            if que_node["pid"] in sec_node["passages"]:
                                question_passage_soup = BeautifulSoup(sec_node['passages'][que_node['pid']][qno_lang], 'html.parser')
                                for qno_passage_img in question_passage_soup.find_all('img'):
                                    if qno_passage_img.has_attr('src'):
                                        if qno_passage_img['src'] and (qno_passage_img['src'][0:7] != "static/" and "testseries.edugorilla.com" not in qno_passage_img['src']):
                                            quetion_link_for_image_available_for_other_domain_not_test_series.append(["https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid), "Passage", qno_lang])
                                            break
                        if is_sol_passage and 'spid' in que_node:
                            if que_node['spid'] in sol_passage[sec_id]:
                                sol_passage_soup = BeautifulSoup(sol_passage[sec_id][que_node['spid']][qno_lang], 'html.parser')
                                for sol_passage_img in sol_passage_soup.find_all('img'):
                                    if sol_passage_img.has_attr('src'):
                                        if sol_passage_img['src'] and (sol_passage_img['src'][0:7] != "static/" and "testseries.edugorilla.com" not in sol_passage_img['src']):
                                            quetion_link_for_image_available_for_other_domain_not_test_series.append(["https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid), "Solution Passage", qno_lang])
                                            break
        with open(csv_file_path, mode='a', newline='') as file:
            for data in quetion_link_for_image_available_for_other_domain_not_test_series:
                writer = csv.writer(file)
                writer.writerow(data)
                
        print('>> Updated: %s/%s' % (row_idx + (len(curr_batch_test_ids)), total_test_ids))

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())