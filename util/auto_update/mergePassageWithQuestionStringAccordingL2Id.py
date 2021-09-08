import os, json
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime
from dateutil import tz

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'] ,min_size=1, max_size=1)

    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    
    # Get all test ids which do have passage or explanation passage 
    print(">> Gathering all test ids which do have passage or explanation passage")
    async with pool.acquire() as connection:
        q = '''
            SELECT DISTINCT ON (ECS.ID) ECS.ID, ECSL.date_created AS max_date_created
            FROM eg_cron_services AS ECS  
            LEFT JOIN eg_cron_services_log AS ECSL ON ECSL.cron_id = ECS.ID
            WHERE ECS.script_name = $1
            ORDER BY ECS.ID, ECSL.date_created DESC
        '''
        db_cron_res = await connection.fetchrow(q, 'mergePassageWithQuestionStringAccordingL2Id.py')
        last_updated_date = db_cron_res['max_date_created']
        cron_id = db_cron_res['id']

        optional_q = ''
        optional_q_args = list()

        if last_updated_date:
            optional_q = ' AND (date_created >= $1 OR last_updated >= $1)'
            optional_q_args.append(last_updated_date)

        q = 'SELECT ID FROM eg_test_meta WHERE has_passage %s;' % optional_q
        tests = await connection.fetch(q, *optional_q_args)
            
        async with connection.transaction():
            # Delete qdata from eg_temp_test_to_solve_passage_conflict table if has_passage in eg_test_meta is false
            q = '''
                DELETE FROM eg_temp_test_to_solve_passage_conflict
                WHERE ID IN (
                    SELECT EGTTSPC.ID
                    FROM eg_temp_test_to_solve_passage_conflict AS EGTTSPC
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = EGTTSPC.ID
                    WHERE ETM.has_passage IS FALSE
                );
                '''
            await connection.execute(q)
            print('>> Deleted qdata from eg_temp_test_to_solve_passage_conflict table if has_passage in eg_test_meta is false')

    batch_size = 200
    for ts_idx in range(0, len(tests), batch_size):
        curr_batch_tests = tests[ts_idx : ts_idx + batch_size]
        curr_batch_test_ids = [x['id'] for x in curr_batch_tests]
        async with pool.acquire() as connection:
            # Get all qdata according to batch
            print(">> Gathering test data")
            q = 'SELECT ID, qdata, answer, sol_passage FROM eg_tests WHERE ID = ANY($1::INT[]);'
            curr_batch_test_data = await connection.fetch(q, curr_batch_test_ids)
        
        updated_qdata_for_insert = []
        for test_data in curr_batch_test_data:
            test_id = test_data['id']
            qdata = json.loads(test_data['qdata'])
            answer = json.loads(test_data['answer'])
            sol_passage = json.loads(test_data['sol_passage']) if test_data['sol_passage'] else dict()
            for sec in qdata['sec_details']:
                passages = sec.get('passages')
                if passages:
                    for question in sec['sec_questions']:
                        pid = question.get('pid')
                        if pid is not None:
                            question_passage = passages[pid]
                            for lang_id, que in question['que'].items():
                                question_string = que['q_string']
                                question_string_with_passage = '%s <br/> %s' % (question_passage[lang_id], question_string)
                                que['q_string'] = question_string_with_passage
                            # delete pid
                            del question['pid']
                    # delete passage
                    del sec['passages']

                # merge explanation passage
                if sol_passage:
                    for question in sec['sec_questions']:
                        spid = question.get('spid')
                        if spid is not None:
                            explanation_passage = sol_passage[sec['sec_id']][spid]
                            for lang_id, exp in answer[sec['sec_id']][question['qid']].items():
                                explanation_string = exp[1]
                                explanation_string_with_passage = '%s %s' % (explanation_passage[lang_id], explanation_string)
                                exp[1] = explanation_string_with_passage 
                            # delete spid
                            del question['spid']

            merged_answer = json.dumps(answer) if sol_passage else None
            updated_qdata_for_insert.append([test_id, json.dumps(qdata), merged_answer])
        
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_temp_test_to_solve_passage_conflict (ID, qdata, answer)
                    VALUES ($1, $2, $3)
                    ON CONFLICT (ID)
                    DO UPDATE SET qdata = $2, answer = $3;
                    '''
                await connection.executemany(q, updated_qdata_for_insert)
        print('>> Updated qdata and answer: %s/%s' % ( (ts_idx + len(curr_batch_tests)), len(tests)))

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, cron_id, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())