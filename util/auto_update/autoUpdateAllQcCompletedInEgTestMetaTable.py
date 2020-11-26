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
                SELECT test_id, COUNT(1) AS qc, COUNT(qc_review_user_id) AS qcr
                FROM eg_%s_question_quality_check_tracking
                WHERE status AND (qc_date >= $1 OR qc_review_date >= $1)
                GROUP BY test_id;
                ''' % (wlc)
            test_qc_details = await connection.fetch(q, last_updated_date)

            q = '''
                SELECT test_id, COUNT(1) AS qaf
                FROM eg_%s_question_quality_check_tracking
                WHERE status IS NULL AND qc_review_user_id IS NOT NULL AND (qc_date >= $1 OR qc_review_date >= $1)
                GROUP BY test_id;
                ''' % (wlc)
            test_qa_fail_details = await connection.fetch(q, last_updated_date)

            q = '''
                SELECT test_id, COUNT(1) AS qp
                FROM eg_%s_question_question_pass_tracking
                WHERE status AND (qp_date >= $1 OR qp_review_fail_date >= $1)
                GROUP BY test_id;
                ''' % (wlc)
            test_q_pass_details = await connection.fetch(q, last_updated_date)

        def updateTestQualityDetailsDS(koi, dict_ds, target_ds):
            for row in dict_ds:
                test_id = row['test_id']
                if test_id not in target_ds:
                    target_ds[test_id] = {
                        'qc': 0,                          # QC PASSED
                        'qcr': 0,                         # QCR PASSED / QA PASSED
                        'qaf': 0,                         # QA Failed
                        'qp': 0                           # Question PASS
                    }
                target_ds[test_id][koi] = row[koi]

        test_quality_details = dict()

        updateTestQualityDetailsDS('qc', test_qc_details, test_quality_details)
        updateTestQualityDetailsDS('qcr', test_qc_details, test_quality_details)
        updateTestQualityDetailsDS('qaf', test_qa_fail_details, test_quality_details)
        updateTestQualityDetailsDS('qp', test_q_pass_details, test_quality_details)

        all_tests_ids = list(test_quality_details.keys())
        batch_size = 500
        for st_idx in range(0, len(all_tests_ids), batch_size):
            curr_batch_test_qc_details_list = all_tests_ids[st_idx : st_idx + batch_size]
            async with pool.acquire() as connection:
                q = '''
                    SELECT ET.ID AS test_id, ET.sect_data, ETM.lang_supported
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=ET.ID
                    WHERE origin_wl_id=$1 AND ET.ID=ANY($2::INT[]);
                    '''
                test_details = await connection.fetch(q, wlc, curr_batch_test_qc_details_list)

            qc_completed_data_to_insert = []
            for test in test_details:
                sec_decoded = json.loads(test['sect_data'])
                lang_decoded = json.loads(test['lang_supported'])
                total_questions = sum([sec_data['q_count']  for sec_id, sec_data in sec_decoded.items()])
                total_question_all_lang = total_questions * len(lang_decoded)
                
                qc_pass_count = test_quality_details[test['test_id']]['qc']
                qc_pass_percent = round( ((qc_pass_count * 100) / total_question_all_lang), 2)
                qc_pass_percent = 100 if qc_pass_percent > 100 else qc_pass_percent              # Handle deleted questions

                qa_pass_count = test_quality_details[test['test_id']]['qcr']
                qa_pass_percent = round( ((qa_pass_count * 100) / total_question_all_lang), 2)
                qa_pass_percent = 100 if qa_pass_percent > 100 else qa_pass_percent              # Handle deleted questions
                
                qa_failed_count = test_quality_details[test['test_id']]['qaf']

                qp_count = test_quality_details[test['test_id']]['qp']
                qp_percent = round( ((qp_count * 100) / total_question_all_lang), 2)
                qp_percent = 100 if qp_percent > 100 else qp_percent              # Handle deleted questions

                qc_completed_data_to_insert.append([qc_pass_count, qc_pass_percent, qa_pass_count, qa_pass_percent, qa_failed_count, qp_count, qp_percent, test['test_id']])

            if (len(qc_completed_data_to_insert)) > 0:
                async with pool.acquire() as connection:
                    async with connection.transaction():
                        q = 'UPDATE eg_test_meta SET qc_pass_count=$1, qc_completed=$2, qa_pass_count=$3, qc_review_completed=$4, qa_failed_count=$5, qp_count=$6, qp_percent=$7 WHERE ID=$8;'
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