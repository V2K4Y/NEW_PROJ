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
        <script>
            let typesetting_complete_set_interval = setInterval(() => {
                if(document.getElementById('typesetting_complete') !== null) {
                    clearInterval(typesetting_complete_set_interval);
                    let response_ds = [];
                    for(let content_node of document.getElementsByClassName("eg_content_147q23d")) {
                        if (content_node.querySelector('table') !== null) {
                            let max_width_for_table = 1.6133333333333333 * 96;
                            if (content_node.closest('.solution_container') !== null) {
                                max_width_for_table = 2.1333333333333333 * 96;
                            }
                            let tables_in_content_node = content_node.querySelectorAll('table');
                            for (let table_node of tables_in_content_node) {
                                table_node.style.setProperty("max-width", max_width_for_table + "px", "important");
                                if (table_node.clientWidth > max_width_for_table || table_node.querySelector('tr').querySelectorAll('td').length >= 8 || table_node.querySelector('tr').querySelectorAll('th').length >= 8) {
                                    let l5_id = content_node.dataset.l5_id;
                                    let sec_id = content_node.dataset.sec_id;
                                    let q_id = content_node.dataset.q_id;
                                    let frequency = content_node.dataset.frequency;
                                    let lang_code = content_node.dataset.lang_code;
                                    let l2_id = content_node.dataset.l2_id;
                                    let l3_id = content_node.dataset.l3_id;
                                    let question_topic_id = content_node.dataset.question_topic_id;
                                    response_ds.push([l5_id, sec_id, q_id, lang_code, l2_id, l3_id, question_topic_id]);
                                    break;
                                }
                            }
                        }
                    }
                    document.getElementById('eg_question_container').innerHTML = JSON.stringify(response_ds);
                }
            }, 100);
        </script>
        <div id="eg_question_container"></div>
        %s
    '''
    
    async with pool.acquire() as connection:
        q = '''
            SELECT T.l5_id, ARRAY_AGG((T.sec_id, T.q_id, T.l2_id, T.que_topic_id)) AS que_details
            FROM (
                SELECT DISTINCT ON (EGQTM.que_signature)
                EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EBD.l2_id, EGQTM.que_topic_id
                FROM eg_book_details AS EBD
                INNER JOIN eg_book_data AS EBDT ON EBD.ID = EBDT.book_id
                INNER JOIN eg_global_question_tag_mapping AS EGQTM ON EGQTM.l5_id = EBDT.test_id
                WHERE EGQTM.que_signature IS NOT NULL
                GROUP BY EGQTM.que_signature, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EBD.l2_id, EGQTM.que_topic_id
            ) AS T
            GROUP BY T.l5_id
            ORDER BY T.l5_id ASC;
            '''
        db_result_test_answer_data = await connection.fetch(q)
    batch_size = 1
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
                curr_batch_l5_id_sec_id_q_id_mapping[l5_id][que[0]][que[1]] = [que[2], que[3]]
        async with pool.acquire() as connection:
            q = ''' 
                SELECT L4.parent_id AS l3_id, L5.ID AS l5_id, L5.qdata, L5.answer, L5.sol_passage
                FROM eg_tests AS L5
                INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                WHERE L5.ID = ANY($1::INT[]);
                '''
            db_result_l5_data = await connection.fetch(q, curr_batch_l5_ids_list)
        html_string = "<div>"
        for row in db_result_l5_data:
            l3_id = row['l3_id']
            l5_id = row['l5_id']
            sol_passage = dict()
            if row['sol_passage']:
                sol_passage = escape.json_decode(row['sol_passage'])
            answer_data = escape.json_decode(row['answer'])
            question_data = escape.json_decode(row['qdata'])
            for sec_details in question_data['sec_details']:
                sec_id = sec_details['sec_id']
                if sec_id not in curr_batch_l5_id_sec_id_q_id_mapping[l5_id]:
                    continue
                for q_data in sec_details['sec_questions']:
                    if q_data['qid'] not in curr_batch_l5_id_sec_id_q_id_mapping[l5_id][sec_id]:
                        continue
                    l2_id = curr_batch_l5_id_sec_id_q_id_mapping[l5_id][sec_id][q_data['qid']][0]
                    question_topic_id = curr_batch_l5_id_sec_id_q_id_mapping[l5_id][sec_id][q_data['qid']][1]
                    for lang_code in q_data['que']:
                        passage_html = "<span class='que_container'>%s</span>" % sec_details['passages'][q_data['pid']][lang_code] if q_data.get('pid') else ''
                        ques_html = "<span class='que_container'>%s</span>" % q_data['que'][lang_code]['q_string']
                        option_html = "<span class='que_container'>%s</span>" % ''.join(q_data['que'][lang_code]['q_option'])
                        sol_passage_html = "<span class='solution_container'>%s</span>" % sol_passage[sec_id][q_data['spid']][lang_code] if q_data.get('spid') else ''
                        ans_html = "<span class='solution_container'>%s</span>" % answer_data[sec_id][q_data['qid']][lang_code][1]
                        combined_html = passage_html + ques_html + option_html + ans_html + sol_passage_html
                        soup = BeautifulSoup(combined_html, "html.parser")
                        if soup.find('table'):
                            html_string += '''
                                <div class='eg_content_147q23d' data-l5_id="%s" data-sec_id="%s" data-q_id="%s" data-lang_code="%s" data-l3_id="%s" data-l2_id="%s" data-question_topic_id="%s">%s</div>
                            ''' % (l5_id, sec_id, q_data['qid'], lang_code, l3_id, l2_id, question_topic_id, combined_html)
        html_string += "</div>"
        data = {"html_string": base_html % html_string}

        # Executing HTML on mathjax server.
        async with aiohttp.ClientSession() as session:
            resp = await session.post("%s/get_math_jaxed_html" % (base_url), data=data, headers={'Origin': ''})
            resp_content = await resp.text()

        soup = BeautifulSoup(resp_content, "html.parser")
        csv_data = escape.json_decode(soup.select("#eg_question_container")[0].text)
        # Writing CSV
        with open('question_with_wider_table.csv', 'a') as f:
            headers = ['Test id', 'Section id', 'Question id' 'Langcode', 'L2 id', 'L3 id', 'Question topic id']
            writer = csv.writer(f, lineterminator='\n')
            if curr_batch_number == 1:
                writer.writerow(headers)
            writer.writerows(csv_data)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
