import os
from dotenv import load_dotenv
import asyncpg, asyncio
import csv, aiohttp, math
from tornado.web import escape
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
    base_url = 'http://192.168.9.13:8000'
    base_html = '''
        <style>
            img, table {
                max-width: 2.34in !important;
            }
        </style>
        <script>
            let typesetting_complete_set_interval = setInterval(() => {
                if(document.getElementById('typesetting_complete') !== null) {
                    clearInterval(typesetting_complete_set_interval);
                    let response_ds = [];
                    for(let content_node of document.getElementsByClassName("eg_content_147q23d")) {
                        let l5_id = content_node.dataset.l5_id;
                        let sec_id = content_node.dataset.sec_id;
                        let q_id = content_node.dataset.q_id;
                        let frequency = content_node.dataset.frequency;
                        let lang_code = content_node.dataset.lang_code;
                        
                        response_ds.push([`https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=${l5_id}&sec_id=${sec_id}&qid=${q_id}`, lang_code, frequency, content_node.clientHeight]);
                    }
                    document.getElementById('eg_dom_height_list_container').innerHTML = JSON.stringify(response_ds);
                }
            }, 100);
        </script>
        <div id="eg_dom_height_list_container"></div>
        %s
    '''
    
    async with pool.acquire() as connection:
        q = '''
            SELECT T.l5_id, ARRAY_AGG((T.sec_id, T.q_id, T.frequency)) AS que_details
            FROM (
                SELECT DISTINCT ON (EGQTM.que_signature)
                EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, COUNT(EBD.ID) AS frequency
                FROM eg_book_details AS EBD
                INNER JOIN eg_book_data AS EBDT ON EBD.ID = EBDT.book_id
                INNER JOIN eg_global_question_tag_mapping AS EGQTM ON EGQTM.l5_id = EBDT.test_id
                WHERE EGQTM.que_signature IS NOT NULL
                GROUP BY EGQTM.que_signature, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id
                HAVING COUNT(EBD.ID) >= 5
            ) AS T
            GROUP BY T.l5_id
            ORDER BY T.l5_id ASC;
            '''
        db_result_test_answer_data = await connection.fetch(q)
    batch_size = 5
    curr_batch_number = 0
    for id_index in range(0, len(db_result_test_answer_data), batch_size):
        curr_batch_l5_ids_list = []
        curr_batch_l5_id_sec_id_q_id_mapping = dict()
        curr_batch_number += 1
        print("Batch : %s/%s" %(curr_batch_number, math.ceil(len(db_result_test_answer_data) / batch_size)))
        for _ in db_result_test_answer_data[id_index : id_index + batch_size]:
            l5_id = _['l5_id']
            que_details = _['que_details']
            for que in que_details:
                curr_batch_l5_ids_list.append(l5_id)
                if l5_id not in curr_batch_l5_id_sec_id_q_id_mapping:
                    curr_batch_l5_id_sec_id_q_id_mapping[l5_id] = dict()
                if que[0] not in curr_batch_l5_id_sec_id_q_id_mapping[l5_id]:
                    curr_batch_l5_id_sec_id_q_id_mapping[l5_id][que[0]] = dict()
                curr_batch_l5_id_sec_id_q_id_mapping[l5_id][que[0]][que[1]] = que[2]

        async with pool.acquire() as connection:
            q = ''' 
                SELECT ID, answer
                FROM eg_tests
                WHERE ID = ANY($1::INT[]);
                '''
            db_result_l5_data = await connection.fetch(q, curr_batch_l5_ids_list)
        html_string = "<div>"
        for row in db_result_l5_data:
            l5_id = row['id']
            for sec_id, answer_node in escape.json_decode(row['answer']).items():
                if sec_id not in curr_batch_l5_id_sec_id_q_id_mapping[l5_id]:
                    continue
                for q_id in answer_node:
                    if q_id not in curr_batch_l5_id_sec_id_q_id_mapping[l5_id][sec_id]:
                        continue
                    que_frequency = curr_batch_l5_id_sec_id_q_id_mapping[l5_id][sec_id][q_id]
                    for lang_code in answer_node[q_id]:
                        ans_html = answer_node[q_id][lang_code][1]
                        html_string += '''
                            <div class='eg_content_147q23d' data-l5_id="%s" data-sec_id="%s" data-q_id="%s", data-frequency="%s" data-lang_code="%s" 
                            style='width:2.34in !important'>%s</div>
                            ''' % (l5_id, sec_id, q_id, que_frequency, lang_code, ans_html)
        html_string += "</div>"

        data = {"html_string": base_html % html_string}
        # Executing HTML on mathjax server.
        async with aiohttp.ClientSession() as session:
            resp = await session.post("%s/get_math_jaxed_html" % (base_url), data=data, headers={'Origin': ''})
            resp_content = await resp.text()

        soup = BeautifulSoup(resp_content, "html.parser")
        csv_data = escape.json_decode(soup.select("#eg_dom_height_list_container")[0].text)
        # Writing CSV
        with open('question_occurence.csv', 'a') as f:
            headers = ['Question Url', 'Langcode', 'Frequency', 'Height']
            writer = csv.writer(f, lineterminator='\n')
            if curr_batch_number == 1:
                writer.writerow(headers)
            writer.writerows(csv_data)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
