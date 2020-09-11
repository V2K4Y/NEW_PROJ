import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado import escape
from tqdm import tqdm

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    # Fetching all L2 ids from eg_exams table
    async with pool.acquire() as connection:
        q = 'SELECT l2_id, used_questions FROM eg_quiz_used_question ORDER BY ID;'
        used_question_data = await connection.fetch(q)

    error_insert_l2_ids = []
    for used_question in tqdm(used_question_data):
        data_to_insert = []
        async with pool.acquire() as connection:
            q = '''
                SELECT ID, qdata FROM eg_quizes WHERE l2_id=$1 ORDER BY ID;
                '''
            quiz_data = await connection.fetch(q, int(used_question['l2_id']))
        
        for data in quiz_data:
            qdata = escape.json_decode(data['qdata'])
            sec_q_ids = [question_data['qid'] for question_data in qdata['sec_details'][0]['sec_questions']]
            used_questions = escape.json_decode(used_question['used_questions'])
            for test_id in used_questions:
                test_q_ids = used_questions[test_id]
                for q_id in test_q_ids:
                    if q_id in sec_q_ids:
                        quiz_id = int(data['id'])
                        sec_id = qdata['sec_details'][0]['sec_id']
                        data_to_insert.append([q_id, int(test_id), quiz_id, sec_id])
        try:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    # Insert values into table. 
                    q = 'INSERT INTO eg_generated_quiz_ids_data (q_id, test_id, quiz_id, section_id) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING;'
                    await connection.executemany(q, data_to_insert)
        except:
            error_insert_l2_ids.append(used_question['l2_id'])
    print("Issue in L2s: %s" % json.dumps(error_insert_l2_ids))
    

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
