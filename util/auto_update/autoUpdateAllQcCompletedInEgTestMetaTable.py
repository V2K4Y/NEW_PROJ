import os, json
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime 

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
    CRON_ID = 1
    cron_start_date = datetime.now()
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    whitelist_client_ids = [1, 2]
    for wlc in whitelist_client_ids:
        # Agreegrate all the test_ids available in the eg_question_quality_check_tracking table
        async with pool.acquire() as connection:
            q = 'SELECT MAX(date_created) FROM eg_cron_services_log WHERE cron_id=$1;'
            last_updated_date = await connection.fetchval(q, CRON_ID)
            q = '''
                SELECT test_id, COUNT(1) AS qc_pass_count, COUNT(qc_review_user_id) AS qc_review_pass_count
                FROM eg_%s_question_quality_check_tracking
                WHERE status AND test_id = ANY (
                    SELECT test_id FROM eg_test_meta AS ETM
                    INNER JOIN eg_%s_question_quality_check_tracking AS QQCT ON QQCT.test_id=ETM.ID
                    WHERE ETM.last_updated >= $1 OR QQCT.qc_date >= $1 OR QQCT.qc_review_date >= $1 OR QQCT.passed_qc_review_fail_date >= $1
                )
                GROUP BY test_id;
                ''' % (wlc, wlc)
            test_qc_details = await connection.fetch(q, last_updated_date)
        
        batch_size = 1000
        for st_idx in range(0, len(test_qc_details), batch_size):
            curr_batch_test_qc_details_list = test_qc_details[st_idx : st_idx + batch_size]
            curr_batch_test_qc_details = {
                x['test_id']: {
                    'qc': x['qc_pass_count'],
                    'qcr': x['qc_review_pass_count']
                } for x in curr_batch_test_qc_details_list
            }

            async with pool.acquire() as connection:
                q = '''
                    SELECT ET.ID AS test_id, ET.sect_data, ETM.lang_supported
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=ET.ID
                    WHERE origin_wl_id=$1 AND ET.ID=ANY($2::INT[]);
                    '''
                test_details = await connection.fetch(q, wlc, curr_batch_test_qc_details.keys())

            qc_completed_data_to_insert = []
            for test in test_details:
                sec_decoded = json.loads(test['sect_data'])
                lang_decoded = json.loads(test['lang_supported'])
                total_questions = sum([sec_data['q_count']  for sec_id, sec_data in sec_decoded.items()])
                total_question_all_lang = total_questions * len(lang_decoded)
                
                qc_completed = round( ((curr_batch_test_qc_details[test['test_id']]['qc'] * 100) / total_question_all_lang), 2)
                qc_completed = 100 if qc_completed > 100 else qc_completed              # Handle deleted questions

                qc_review_completed = round( ((curr_batch_test_qc_details[test['test_id']]['qcr'] * 100) / total_question_all_lang), 2)
                qc_review_completed = 100 if qc_review_completed > 100 else qc_review_completed              # Handle deleted questions
                
                qc_completed_data_to_insert.append([qc_completed, qc_review_completed, test['test_id']])

            if (len(qc_completed_data_to_insert)) > 0:
                async with pool.acquire() as connection:
                    async with connection.transaction():
                        q = 'UPDATE eg_test_meta SET qc_completed=$1, qc_review_completed=$2 WHERE ID=$3;'
                        await connection.executemany(q, qc_completed_data_to_insert)
            
            print('   | Updated : %s/%s' % ((st_idx*batch_size)+len(curr_batch_test_qc_details_list), len(test_qc_details)), end='\r')
    
    # Update eg_cron_services_log Table
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = 'INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);'
            await connection.execute(q, CRON_ID, cron_start_date)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())