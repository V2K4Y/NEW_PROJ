import os
import asyncio
import asyncpg
from dotenv import load_dotenv
from tornado import escape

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    sentences_to_check = {
        '1': [
            'Hence, the correct option is (%s).',
            'Hence, correct option is (%s).',
            'Hence, is the correct option is (%s).'
        ],
        '2': [
            'अतः विकल्प (%s) सही है।',
            'अत: विकल्प (%s) सही हैI',
            'अत: विकल्प (%s) सही है।'
        ]
    }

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
    for row_idx in range(0, len(test_ids), batch_size):
        curr_batch_test_ids = [_['id'] for _ in test_ids[row_idx : row_idx + batch_size]]

        async with pool.acquire() as connection:
            q = "SELECT ID, qdata, answer FROM eg_tests WHERE ID = ANY($1::INT[]);"
            test_data = await connection.fetch(q, curr_batch_test_ids)

        questions_data = list()
        data_to_update_in_db = []
        l5_ids_to_update_in_db = []
        for data in test_data:
            l5_id = data['id']
            qdata = escape.json_decode(data['qdata'])
            answer = escape.json_decode(data['answer'])
            solution_updated = False
            for sec_node in qdata['sec_details']:
                sec_id = sec_node['sec_id']

                for que_node in sec_node['sec_questions']:
                    if que_node['qtmpl'] not in [1, 2, 3]:
                        continue

                    qid = que_node['qid']
                    answer_node = answer[sec_id][qid]

                    start_answer_ascii = 65
                    for lang_code in answer[sec_id][qid]:
                        answer_data = answer[sec_id][qid][lang_code]
                        solution_string = answer_data[1].strip()

                        if solution_string == '':
                            continue

                        final_answer_arr = []
                        for answer_index, value in enumerate(answer_data[0], start=0):
                            if value == 1:
                                final_answer_arr.append(chr(start_answer_ascii+answer_index))
                        correct_answer_string = ", ".join(final_answer_arr)

                        if lang_code not in sentences_to_check:
                            continue

                        for lang_code in sentences_to_check:
                            for sentence in sentences_to_check[lang_code]:
                                sentence = sentence % correct_answer_string
                                if sentence in solution_string:
                                    solution_string = solution_string.replace('<p>%s</p>' % sentence, '')
                                    solution_string = solution_string.replace('<p>%s<br/></p>' % sentence, '')
                                    solution_string = solution_string.replace('<p><span><br>%s</span></p>' % sentence, '')
                                    solution_string = solution_string.replace('<p><span></span><br>%s</p>' % sentence, '')
                                    solution_string = solution_string.replace(sentence, '')
                                    answer_data[1] = solution_string
                                    solution_updated = True

            if solution_updated:
                data_to_update_in_db.append([escape.json_encode(answer), l5_id])
                l5_ids_to_update_in_db.append(l5_id)

        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    UPDATE eg_tests SET answer = $1 WHERE ID = $2;
                    '''
                await connection.executemany(q, data_to_update_in_db)
                q = '''
                    UPDATE eg_test_meta SET last_updated = NOW() WHERE ID = ANY($1::INT[]);
                    '''
                await connection.execute(q, l5_ids_to_update_in_db)
        print('>> Updated: %s/%s' % ( (row_idx+ len(curr_batch_test_ids)), total_test_ids))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
