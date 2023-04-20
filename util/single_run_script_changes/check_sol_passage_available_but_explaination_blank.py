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
    
    async with pool.acquire() as connection:
        q = '''
            SELECT L5.ID FROM eg_tests AS L5
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            WHERE ETM.origin_wl_id = 1 and ETM.has_sol_passage
            ORDER BY L5.ID ASC;
            '''
        test_ids = await connection.fetch(q)
    
    total_test_ids = len(test_ids)
    quetion_link_for_sol_passage_available_but_sol_blank = []
    batch_size = 100
    for row_idx in range(0, len(test_ids), batch_size):
        curr_batch_test_ids = [_['id'] for _ in test_ids[row_idx : row_idx + batch_size]]

        async with pool.acquire() as connection:
            q = "SELECT ID, qdata, answer FROM eg_tests WHERE ID = ANY($1::INT[]);"
            db_result = await connection.fetch(q, curr_batch_test_ids)
        for data in db_result:
            l5_id = data['id']
            qdata = escape.json_decode(data['qdata'])
            answer = escape.json_decode(data['answer'])
            for sec_node in qdata['sec_details']:
                sec_id = sec_node['sec_id']

                for que_node in sec_node['sec_questions']:
                    if 'spid' not in que_node:
                        continue
                    qid = que_node['qid']
                    for lang_code in answer[sec_id][qid]:
                        if answer[sec_id][qid][lang_code][1].strip() == '':
                            quetion_link_for_sol_passage_available_but_sol_blank.append("https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s"%(l5_id, sec_id, qid))
        print('>> Updated: %s/%s' % ( (row_idx+ len(curr_batch_test_ids)), total_test_ids))
    with open('data.json', 'w', encoding='utf-8') as f:
        f.write(escape.json_encode(list(set(quetion_link_for_sol_passage_available_but_sol_blank))))

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
