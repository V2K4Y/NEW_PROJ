import os
import asyncpg
import asyncio
from dotenv import load_dotenv
from tornado.web import escape 
import csv 
from os.path import exists

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'port': os.getenv('DB_PORT'),
    'database': os.getenv('DB_NAME')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def checkShortExplanation(question_element, pool):
    async with pool.acquire() as connection:
        q = "SELECT answer FROM eg_tests WHERE id = $1;"
        answer = await connection.fetchval(q, question_element['l5_id'])
        answer = escape.json_decode(answer)
    short_explanation = False
    if len(answer[question_element['sec_id']][question_element['q_id']][str(question_element['lang_id'])]) == 3:
            short_explanation = True
    return short_explanation

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT DISTINCT l5_id
            FROM eg_global_question_tag_mapping 
            ORDER BY l5_id;
            '''
        test_ids = await connection.fetch(q)

    batch_size = 10
    for id_index in range(0, len(test_ids), batch_size):
        print('>> Fetching Question QC Data Batch: %s / %s' % (id_index // batch_size + 1, len(test_ids) // batch_size + 1))
        current_batch_test_ids = [_['l5_id'] for _ in test_ids[id_index: id_index + batch_size]]

        async with pool.acquire() as connection:
            q = '''
                SELECT EGQTM.que_signature AS que_signature, EGQTM.lang_id AS lang_id,
                (ARRAY_AGG(EGQCT.qc_review_date ORDER BY EGQCT.qc_review_date DESC))[1] AS latest_qc_review_date,
                (ARRAY_AGG((EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQCT.status) ORDER BY EGQCT.ID DESC))[1] AS que_data
                FROM eg_global_question_tag_mapping as EGQTM
                INNER JOIN eg_1_question_quality_check_tracking AS EGQCT ON EGQCT.test_id = EGQTM.l5_id AND EGQCT.sec_id = EGQTM.sec_id AND EGQCT.q_id = EGQTM.q_id AND EGQCT.lang_code = EGQTM.lang_id::VARCHAR
                WHERE EGQTM.l5_id = ANY($1::INT[])
                GROUP BY EGQTM.que_signature, EGQTM.lang_id
                HAVING COUNT(EGQTM.ID) > 1;
                '''
            db_result_qc_data = await connection.fetch(q, current_batch_test_ids)

        question_data = []
        for qc_data in db_result_qc_data:
            que_data = qc_data['que_data']
            if que_data[3]:
                continue
            
            orignal_question_obj = {
                'l5_id'  : que_data[0],
                'sec_id' : que_data[1],
                'q_id'   : que_data[2],
                'lang_id': qc_data['lang_id']
            }

            short_explanation = await checkShortExplanation(orignal_question_obj, pool)
            if not short_explanation:
                continue

            async with pool.acquire() as connection:
                q = '''
                    SELECT EGQTM.l5_id AS l5_id, EGQTM.sec_id AS sec_id, EGQTM.q_id AS q_id, EGQTM.lang_id::VARCHAR AS lang_id
                    FROM eg_global_question_tag_mapping AS EGQTM
                    LEFT JOIN eg_1_question_quality_check_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id
                    WHERE que_signature = (
                        SELECT que_signature
                        FROM eg_global_question_tag_mapping
                        WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = $4
                    ) AND NOT (EGQTM.l5_id = $1 AND EGQTM.sec_id = $2 AND EGQTM.q_id = $3 AND EGQTM.lang_id = $4)
                    GROUP BY EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id, EQQPT.qc_user_id
                    HAVING (ARRAY_AGG(DISTINCT EQQPT.status ORDER BY EQQPT.status))[1] IS TRUE;
                    '''
                db_result_question_data = await connection.fetch(q, que_data[0], que_data[1], que_data[2], qc_data['lang_id'])
            if db_result_question_data:
                question_data.append([*que_data, qc_data['lang_id'], short_explanation])
                for question_element in db_result_question_data:
                    short_explanation = await checkShortExplanation(question_element, pool)
                    question_data.append([question_element['l5_id'], question_element['sec_id'], question_element['q_id'], True, question_element['lang_id'], short_explanation])
                question_data.append([])
        if question_data:
            filename = os.path.join(os.path.dirname(__file__), 'Question_QC_data.csv')
            file_exist = exists(filename)
            if not file_exist:
                # field names
                fields = ['L5 ID', 'Section ID', 'Question ID', 'QC Status', 'Lang ID', 'Short Explanation']  
            
            # writing to csv file
            with open(filename, 'a', newline='\n') as csvfile:
                # creating a csv writer object
                csvwriter = csv.writer(csvfile)
                if not file_exist:
                    # writing the fields
                    csvwriter.writerow(fields)
                # writing the data rows
                csvwriter.writerows(question_data)
    print('>>> All Questions QC data fetched')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
