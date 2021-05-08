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


def updateTestQualityDetailsDS(koi, dict_ds, target_ds):
    for row in dict_ds:
        test_id = row['test_id']
        if test_id not in target_ds:
            target_ds[test_id] = {
                # Below array DS has following idea: [count, date]
                'que_pass': [0, None],                      # Question PASS
                'qc_pass' : [0, None],                      # QC PASSED
                'qcr_pass': [0, None],                      # QCR PASSED / QA PASSED
                'qcr_fail' : [0, None]                      # QA Failed
            }
        target_ds[test_id][koi] = [row[koi], row["last_date_%s" % koi]]


async def main():
    CRON_ID = 1
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    whitelist_client_ids = [1, 2]
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    for wlc_id in whitelist_client_ids:
        async with pool.acquire() as connection:
            q = 'SELECT MAX(date_created) FROM eg_cron_services_log WHERE cron_id=$1;'
            last_updated_date = await connection.fetchval(q, CRON_ID)
            if last_updated_date is None:
                last_updated_date = datetime.min.replace(tzinfo=tz.gettz('UTC'))
                print('>> Cron last run update date is none. New min date:', last_updated_date)
            else:
                print('>> Cron last run last update date is:', last_updated_date)

            test_ids_with_activity_changes = set()

            # Include all tests IDs with "Que Pass" and "Que Fail" changes in the given time-range
            q = '''
                SELECT test_id
                FROM eg_%s_question_question_pass_tracking
                WHERE qp_date >= $1 OR qp_review_fail_date >= $1 OR force_recheck
                GROUP BY test_id;
                ''' % wlc_id
            db_result = await connection.fetch(q, last_updated_date)
            test_ids_with_activity_changes |= {_['test_id'] for _ in db_result}

            # Include all tests IDs with "QC Pass", "QC Review Pass" and "QC Review Fail" changes in the given time-range
            q = '''
                SELECT test_id
                FROM eg_%s_question_quality_check_tracking
                WHERE qc_date >= $1 OR qc_review_date >= $1 OR force_recheck
                GROUP BY test_id;
                ''' % wlc_id
            db_result = await connection.fetch(q, last_updated_date)
            test_ids_with_activity_changes |= {_['test_id'] for _ in db_result}

        test_ids_with_activity_changes = list(test_ids_with_activity_changes)

        batch_size = 500
        for st_idx in range(0, len(test_ids_with_activity_changes), batch_size):
            curr_batch_test_ids = test_ids_with_activity_changes[st_idx : st_idx + batch_size]

            # We open a new connection for each batch to prevent holding connection for longer duration
            # because each batch's calculation can take time
            async with pool.acquire() as connection:
                q = '''
                    SELECT ET.ID AS test_id, ET.sect_data, ETM.lang_supported
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=ET.ID
                    WHERE origin_wl_id=$1 AND ET.ID=ANY($2::INT[]);
                    '''
                db_result_test_details = await connection.fetch(q, wlc_id, curr_batch_test_ids)

                q = '''
                    SELECT test_id, COUNT(1) AS que_pass, MAX(qp_date) AS last_date_que_pass
                    FROM eg_%s_question_question_pass_tracking
                    WHERE status AND test_id = ANY($1::INT[])
                    GROUP BY test_id;
                    ''' % wlc_id
                db_result_test_q_pass_details = await connection.fetch(q, curr_batch_test_ids)

                q = '''
                    SELECT test_id, COUNT(1) AS qc_pass, MAX(qc_date) AS last_date_qc_pass, COUNT(qc_review_user_id) AS qcr_pass, MAX(qc_review_date) AS last_date_qcr_pass
                    FROM eg_%s_question_quality_check_tracking
                    WHERE status AND test_id = ANY($1::INT[])
                    GROUP BY test_id;
                    ''' % wlc_id
                db_result_test_qc_details = await connection.fetch(q, curr_batch_test_ids)

                q = '''
                    SELECT test_id, COUNT(1) AS qcr_fail, MAX(qc_review_date) AS last_date_qcr_fail
                    FROM eg_%s_question_quality_check_tracking
                    WHERE status IS NULL AND qc_review_user_id IS NOT NULL AND test_id = ANY($1::INT[])
                    GROUP BY test_id;
                    ''' % wlc_id
                db_result_test_qa_fail_details = await connection.fetch(q, curr_batch_test_ids)

            test_quality_details = dict()
            updateTestQualityDetailsDS('que_pass', db_result_test_q_pass_details, test_quality_details)
            updateTestQualityDetailsDS('qc_pass', db_result_test_qc_details, test_quality_details)
            updateTestQualityDetailsDS('qcr_pass', db_result_test_qc_details, test_quality_details)
            updateTestQualityDetailsDS('qcr_fail', db_result_test_qa_fail_details, test_quality_details)

            db_executemany_data_ds = []
            for db_row_test in db_result_test_details:
                sec_decoded = json.loads(db_row_test['sect_data'])
                lang_decoded = json.loads(db_row_test['lang_supported'])
                total_questions = sum([sec_data['q_count']  for sec_id, sec_data in sec_decoded.items()])
                total_question_all_lang = total_questions * len(lang_decoded)

                if db_row_test['test_id'] not in test_quality_details:
                    # There can be certain tests in which no question level activity data is tracked. We can skip those cases.
                    continue

                test_quality_details_handle = test_quality_details[db_row_test['test_id']]

                # Que Pass Calculation
                qp_count, last_date_qp_activity = *test_quality_details_handle['que_pass'],
                qp_percent = round(((qp_count * 100) / total_question_all_lang), 2)
                qp_percent = 100 if qp_percent > 100 else qp_percent                                                # Handle deleted questions

                # QC Pass Calculation
                qc_pass_count, last_date_qc_pass_activity = *test_quality_details_handle['qc_pass'],
                qc_pass_percent = round(((qc_pass_count * 100) / total_question_all_lang), 2)
                qc_pass_percent = 100 if qc_pass_percent > 100 else qc_pass_percent                                 # Handle deleted questions

                # QC Review Pass Calculation
                qcr_pass_count, last_date_qc_review_pass_activity = *test_quality_details_handle['qcr_pass'],
                qc_review_pass_percent = round(((qcr_pass_count * 100) / total_question_all_lang), 2)
                qc_review_pass_percent = 100 if qc_review_pass_percent > 100 else qc_review_pass_percent            # Handle deleted questions

                # QC Review Fail Calculation
                qcr_fail_count, last_date_qc_review_fail_activity = *test_quality_details_handle['qcr_fail'],

                # Append to DB executemany query
                db_executemany_data_ds.append([
                    qp_percent, qp_count, last_date_qp_activity,
                    qc_pass_percent, qc_pass_count, last_date_qc_pass_activity,
                    qc_review_pass_percent, qcr_pass_count, last_date_qc_review_pass_activity,
                    qcr_fail_count, last_date_qc_review_fail_activity,
                    db_row_test['test_id']
                ])

            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_test_meta SET
                            qp_percent=$1, qp_count=$2, last_date_qp_activity=$3,
                            qc_completed=$4, qc_pass_count=$5, last_date_qc_pass_activity=$6,
                            qc_review_completed=$7, qc_review_pass_count=$8, last_date_qc_review_pass_activity=$9,
                            qc_review_fail_count=$10, last_date_qc_review_fail_activity=$11
                        WHERE ID=$12;
                        '''
                    await connection.executemany(q, db_executemany_data_ds)

                    q = 'UPDATE eg_%s_question_question_pass_tracking SET force_recheck = NULL WHERE test_id = ANY($1::INT[]);' % wlc_id
                    await connection.execute(q, curr_batch_test_ids)

                    q = 'UPDATE eg_%s_question_quality_check_tracking SET force_recheck = NULL WHERE test_id = ANY($1::INT[]);' % wlc_id
                    await connection.execute(q, curr_batch_test_ids)

            print('   | Updated : %s/%s' % ((st_idx * batch_size) + len(curr_batch_test_ids), len(test_ids_with_activity_changes)), end='\r')

    # Update eg_cron_services_log Table
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = 'INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);'
            await connection.execute(q, CRON_ID, cron_start_date)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())