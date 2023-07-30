import os, csv
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado import escape
from bs4 import BeautifulSoup
from aiohttp import ClientSession
from uuid import uuid4
from hashlib import sha256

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

async def downloadExternalImage(url, l1_hashed_id):
    try:
        async with ClientSession() as session:
            async with session.get(url) as response:
                if response.status == 200:
                    content_type = response.headers.get("content-type")
                    if content_type and "image" in content_type:
                        file_extension = content_type.split("/")[-1]
                        if file_extension:
                            file_name = uuid4().hex
                            image_folder_path_location = "static/media/wl_client/1/qdump/%s" % l1_hashed_id
                            if not os.path.exists(image_folder_path_location):
                                os.makedirs(image_folder_path_location)
                            final_file_name_with_extension = "%s/%s.%s" % (image_folder_path_location, file_name, file_extension)
                            with open(final_file_name_with_extension, 'wb') as f:
                                while True:
                                    chunk = await response.content.read(1024)
                                    if not chunk:
                                        break
                                    f.write(chunk)
                            return final_file_name_with_extension
    except Exception:
        print("Getting Error for downloading image!")
        pass
    return False

async def getFileHash(x):
    if isinstance(x, str):
        fname, ext = os.path.splitext(x)
        fname = sha256((fname+fname[::-1]).encode()).hexdigest()[:32]
        ext = ext.lower()
        return fname+ext
    raise IndexError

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
    batch_size = 50
    csv_file_path = "quetion_link_for_image_available_for_other_domain_not_test_series.csv"
    data_list_header = ["Image Location", "Position", "Language"]
    with open(csv_file_path, mode='a', newline='') as file:
        writer = csv.writer(file)
        writer.writerow(data_list_header)
        
    for row_idx in range(0, len(test_ids), batch_size):
        curr_batch_test_ids = [_['id'] for _ in test_ids[row_idx : row_idx + batch_size]]
        async with pool.acquire() as connection:
            q = '''
                SELECT L5.ID, L5.qdata, L5.answer, L5.sol_passage, L1.id AS l1_id
                FROM eg_exams AS L1
                INNER JOIN eg_1_exam_subscription AS LL1 ON LL1.ID = L1.ID
                INNER JOIN eg_exams AS L2 ON L2.parent_id = LL1.ID
                INNER JOIN eg_sections AS L4 ON L4.exam_id= L2.id
                INNER JOIN eg_tests AS L5 ON L5.section_id = L4.id
                WHERE L5.ID = ANY($1::INT[]);
                '''
            db_result = await connection.fetch(q, curr_batch_test_ids)
        quetion_link_for_image_available_for_other_domain_not_test_series = []
        qdata_to_update_in_db = []
        sol_passage_data_to_update_in_db =  []
        ans_data_to_update_in_db = []
        l5_ids_to_update_in_db = []
        for data in db_result:
            l5_id = data['id']
            l1_id = await getFileHash(str(data['l1_id']))
            is_qdata_updated, is_answare_updated, is_sol_passage_updated = False, False, False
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
                                if qno_img['src'] and (qno_img['src'][0:7] != "static/" and qno_img['src'][0:8] != "/static/" and "testseries.edugorilla.com" not in qno_img['src']):
                                    if "data:image/" in qno_img['src']:
                                        continue
                                    url = await downloadExternalImage(qno_img['src'], l1_id)
                                    if url:
                                        qno_img['src'] = url
                                        is_qdata_updated = True
                                    else:
                                        quetion_link_for_image_available_for_other_domain_not_test_series.append(["https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid), "Quetion", qno_lang])
                                    break
                        for index, one_option in enumerate(q_option, start=1):
                            option_soup = BeautifulSoup(one_option, 'html.parser')
                            for option_img in option_soup.find_all('img'):
                                if option_img.has_attr('src'):
                                    if option_img['src'] and (option_img['src'][0:7] != "static/" and option_img['src'][0:8] != "/static/" and "testseries.edugorilla.com" not in option_img['src']):
                                        if "data:image/" in option_img['src']:
                                            continue
                                        url = await downloadExternalImage(option_img['src'], l1_id)
                                        if url:
                                            option_img['src'] = url
                                            is_qdata_updated = True
                                        else:
                                            quetion_link_for_image_available_for_other_domain_not_test_series.append(["https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid), "Option No %s" %index, qno_lang])
                                        break
                        if sec_id in answer and qid in answer[sec_id]:
                            answare_string = answer[sec_id][qid][qno_lang][1]
                            if answare_string.strip() != '':
                                answare_string_soup = BeautifulSoup(answare_string, 'html.parser')
                                for ans_img in answare_string_soup.find_all('img'):
                                    if ans_img.has_attr('src'):
                                        if ans_img['src'] and (ans_img['src'][0:7] != "static/" and ans_img['src'][0:8] != "/static/" and "testseries.edugorilla.com" not in ans_img['src']):
                                            if "data:image/" in ans_img['src']:
                                                continue
                                            url = await downloadExternalImage(ans_img['src'], l1_id)
                                            if url:
                                                ans_img['src'] = url
                                                is_answare_updated = True
                                            else:
                                                quetion_link_for_image_available_for_other_domain_not_test_series.append(["https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid), "Answare", qno_lang])
                                            break
                        if "passages" in sec_node and "pid" in que_node:
                            if que_node["pid"] in sec_node["passages"]:
                                question_passage_soup = BeautifulSoup(sec_node['passages'][que_node['pid']][qno_lang], 'html.parser')
                                for qno_passage_img in question_passage_soup.find_all('img'):
                                    if qno_passage_img.has_attr('src'):
                                        if qno_passage_img['src'] and (qno_passage_img['src'][0:7] != "static/" and qno_passage_img['src'][0:8] != "/static/" and "testseries.edugorilla.com" not in qno_passage_img['src']):
                                            if "data:image/" in qno_passage_img['src']:
                                                continue
                                            url = await downloadExternalImage(qno_passage_img['src'], l1_id)
                                            if url:
                                                qno_passage_img['src'] = url
                                                is_qdata_updated = True
                                            else:
                                                quetion_link_for_image_available_for_other_domain_not_test_series.append(["https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid), "Passage", qno_lang])
                                            break
                        if is_sol_passage and 'spid' in que_node:
                            if que_node['spid'] in sol_passage[sec_id]:
                                sol_passage_soup = BeautifulSoup(sol_passage[sec_id][que_node['spid']][qno_lang], 'html.parser')
                                for sol_passage_img in sol_passage_soup.find_all('img'):
                                    if sol_passage_img.has_attr('src'):
                                        if sol_passage_img['src'] and (sol_passage_img['src'][0:7] != "static/" and sol_passage_img['src'][0:8] != "/static/" and "testseries.edugorilla.com" not in sol_passage_img['src']):
                                            if "data:image/" in sol_passage_img['src']:
                                                continue
                                            url = await downloadExternalImage(sol_passage_img['src'], l1_id)
                                            if url:
                                                sol_passage_img['src'] = url
                                                is_sol_passage_updated = True
                                            else:
                                                quetion_link_for_image_available_for_other_domain_not_test_series.append(["https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid), "Solution Passage", qno_lang])
                                            break
            if is_qdata_updated:
                qdata_to_update_in_db.append([escape.json_encode(qdata), l5_id])
            if is_answare_updated:
                ans_data_to_update_in_db.append([escape.json_encode(answer), l5_id])
            if is_sol_passage_updated:
                sol_passage_data_to_update_in_db.append([escape.json_encode(sol_passage), l5_id])
            if is_qdata_updated or is_answare_updated or is_sol_passage_updated:
                l5_ids_to_update_in_db.append(l5_id)
            
        async with pool.acquire() as connection:
            async with connection.transaction():
                if qdata_to_update_in_db:
                    q = '''
                        UPDATE eg_tests SET qdata = $1 WHERE ID = $2;
                        '''
                    await connection.executemany(q, qdata_to_update_in_db)
                if ans_data_to_update_in_db:
                    q = '''
                        UPDATE eg_tests SET answer = $1 WHERE ID = $2;
                        '''
                    await connection.executemany(q, ans_data_to_update_in_db)
                if sol_passage_data_to_update_in_db:
                    q = '''
                        UPDATE eg_tests SET sol_passage = $1 WHERE ID = $2;
                        '''
                    await connection.executemany(q, sol_passage_data_to_update_in_db)
                if l5_ids_to_update_in_db:
                    q = '''
                        UPDATE eg_test_meta SET last_updated = NOW() WHERE ID = ANY($1::INT[]);
                        '''
                    await connection.execute(q, l5_ids_to_update_in_db)
        with open(csv_file_path, mode='a', newline='') as file:
            for data in quetion_link_for_image_available_for_other_domain_not_test_series:
                writer = csv.writer(file)
                writer.writerow(data)
                
        print('>> Updated: %s/%s' % (row_idx + (len(curr_batch_test_ids)), total_test_ids))

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())