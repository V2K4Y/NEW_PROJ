import os, json
from dotenv import load_dotenv
import asyncpg, asyncio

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


async def main(db_commit):
    l2_id = 124
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    if db_commit:
        # Create a new table to store the updated qdata
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    CREATE TABLE eg_temp_test_to_solve_passage_conflict (
                        ID INTEGER NOT NULL,
                        qdata TEXT NOT NULL,
                        PRIMARY KEY(ID),
                        FOREIGN KEY(ID) REFERENCES eg_tests(ID)
                    );
                    '''
                await connection.execute(q)
        print(">> eg_temp_test_to_solve_passage_conflict table created")
    
    # Get all qdata according to the l2_id
    print(">> Gathering test data")
    async with pool.acquire() as connection:
        q = '''
            SELECT ET.ID, ET.qdata
            FROM eg_tests AS ET
            INNER JOIN eg_sections AS ES ON ES.ID=ET.section_id
            WHERE ES.exam_id=$1;
            '''
        tests_of_l2 = await connection.fetch(q, l2_id)

    batch_size = 10
    for qd_idx in range(0, len(tests_of_l2), batch_size):
        curr_batch_tests_of_l2 = tests_of_l2[qd_idx : qd_idx + batch_size]
        updated_qdata_for_insert = []
        for test in curr_batch_tests_of_l2:
            qdata_updated = False
            test_id = test['id']
            qdata = json.loads(test['qdata'])
            for sec_idx, sec in enumerate(qdata['sec_details']):
                passages = sec.get('passages')
                if passages is not None:
                    # If the section has package key the set qdata_updated as true
                    qdata_updated = True
                    for q_idx, question in enumerate(sec['sec_questions']):
                        pid = question.get('pid')
                        if pid is not None:
                            question_passage = passages[pid]
                            for lang_id, que in question['que'].items():
                                question_string = que['q_string']
                                question_string_with_passage = '%s <br> %s' % (question_passage[lang_id], question_string)
                                qdata['sec_details'][sec_idx]['sec_questions'][q_idx]['que'][lang_id]['q_string'] = question_string_with_passage
                                # delete pid
                                del qdata['sec_details'][sec_idx]['sec_questions'][q_idx]['pid']
                        else:
                            continue
                    # delete passage
                    del qdata['sec_details'][sec_idx]['passages']
                else:
                    continue
            
            # If qdata updated then save that qdata
            if qdata_updated:
                updated_qdata_for_insert.append([test_id, json.dumps(qdata)])
        
        # Insert the updated qdata
        if len(updated_qdata_for_insert) > 0:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = 'INSERT INTO eg_temp_test_to_solve_passage_conflict (ID, qdata) VALUES ($1, $2);'
                    await connection.executemany(q, updated_qdata_for_insert)
            print('>> Updated qdata: %s' % (batch_size + qd_idx))
        else:
            print('>> Skipped qdata: %s' % (batch_size + qd_idx))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=True))