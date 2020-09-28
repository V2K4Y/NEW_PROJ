import os, math
from dotenv import load_dotenv
import asyncpg, asyncio
import json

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    whitelist_client_ids = [1, 2]
    for wlc in whitelist_client_ids:
        # Agreegrate all the test_ids available in the eg_question_quality_check_tracking table
        async with pool.acquire() as connection:
            q = 'SELECT test_id, COUNT(1) AS qc_pass_count FROM eg_%s_question_quality_check_tracking WHERE status GROUP BY test_id;' % wlc
            test_qc_details = await connection.fetch(q)
        
        batch_size = 1000
        for st_idx in range(0, len(test_qc_details), batch_size):
            curr_batch_test_qc_details_list = test_qc_details[st_idx : st_idx + batch_size]
            curr_batch_test_qc_details = dict(curr_batch_test_qc_details_list)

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
                qc_completed = math.floor( (curr_batch_test_qc_details[test['test_id']] * 100) / total_question_all_lang) 
                qc_completed = 100 if qc_completed > 100 else qc_completed              # Handle deleted questions
                qc_completed_data_to_insert.append([qc_completed, test['test_id']])

            if (len(qc_completed_data_to_insert)) > 0:
                async with pool.acquire() as connection:
                    async with connection.transaction():
                        q = 'UPDATE eg_test_meta SET qc_completed=$1 WHERE ID=$2;'
                        await connection.executemany(q, qc_completed_data_to_insert)
            
            print('   | Updated calculated QC: %s/%s' % ((st_idx*batch_size)+len(curr_batch_test_qc_details_list), len(test_qc_details)), end='\r')
    
    # Update eg_cron_services_log Table
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = 'INSERT INTO eg_cron_services_log (cron_id) VALUES ($1);'
            await connection.execute(q, CRON_ID)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())