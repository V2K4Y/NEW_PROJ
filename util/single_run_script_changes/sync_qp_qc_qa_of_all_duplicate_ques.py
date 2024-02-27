import os
import csv
import sys
import asyncpg
import asyncio
from dotenv import load_dotenv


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


async def main(arguement=None):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    fetch_report = True

    q_sign_to_duplicate_count_mapping = dict()

    if fetch_report:
        async with pool.acquire() as connection:
            q = '''
                SELECT que_signature, COUNT(que_signature) AS dupliate_count
                FROM eg_global_question_tag_mapping
                WHERE que_signature IS NOT NULL
                GROUP BY que_signature
                HAVING COUNT(que_signature) > 1;
                '''
            db_result_all_q_signs_and_count = await connection.fetch(q)
            if db_result_all_q_signs_and_count:
                q_sign_to_duplicate_count_mapping = {
                    _['que_signature']: _['dupliate_count'] for _ in db_result_all_q_signs_and_count
                }

    async def syncPassedQP():
        q = '''
            SELECT EGQTM.que_signature, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id::VARCHAR, qp_passed_table.latest_qp_user_id, qp_passed_table.latest_qp_date
            FROM eg_global_question_tag_mapping AS EGQTM
            LEFT JOIN eg_1_question_question_pass_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id
            INNER JOIN (
                SELECT EGQTM.que_signature AS que_signature, (ARRAY_AGG(EQQPT.qp_user_id ORDER BY EQQPT.ID DESC))[1] AS latest_qp_user_id, (ARRAY_AGG(EQQPT.qp_date ORDER BY EQQPT.ID DESC))[1] AS latest_qp_date
                FROM eg_global_question_tag_mapping AS EGQTM
                INNER JOIN eg_1_question_question_pass_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id
                GROUP BY EGQTM.que_signature
                HAVING COUNT(EGQTM.ID) > 1 AND (ARRAY_AGG(EQQPT.status ORDER BY EQQPT.ID DESC))[1] IS TRUE
            ) AS qp_passed_table ON qp_passed_table.que_signature = EGQTM.que_signature
            GROUP BY EGQTM.que_signature, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id, qp_passed_table.latest_qp_user_id, qp_passed_table.latest_qp_date
            HAVING (ARRAY_AGG(EQQPT.status ORDER BY EQQPT.ID DESC))[1] IS NOT TRUE
            '''
        if fetch_report:
            async with pool.acquire() as connection:
                q = '''
                    SELECT EGQTM1.que_signature, COUNT(EGQTM1.q_id) AS total_not_passed_duplicates
                    FROM (
                        %s
                    ) AS EGQTM1
                    GROUP BY EGQTM1.que_signature
                    ''' % q
                db_result_q_sign_to_passed_duplicate_count_mapping = await connection.fetch(q)

            # Iterate and show the numbers
            not_attempted_or_qp_passed_count, q_sign_groups_affected = 0, 0
            for q_sign_idx, row in enumerate(db_result_q_sign_to_passed_duplicate_count_mapping, start=1):
                print('>> Processing Question QP Data for QSign: %s / %s' % (q_sign_idx, len(db_result_q_sign_to_passed_duplicate_count_mapping)), end='\r')
                q_sign = row['que_signature']
                total_not_passed_duplicates = row['total_not_passed_duplicates']
                all_duplicates = q_sign_to_duplicate_count_mapping[q_sign]
                if all_duplicates == total_not_passed_duplicates:
                    continue
                q_sign_groups_affected += 1
                not_attempted_or_qp_passed_count += total_not_passed_duplicates
                # Write to CSV
                with open('syncPassedQP.csv', 'a', newline='\n') as csv_file:
                    csv_writer = csv.writer(csv_file)
                    csv_writer.writerow((q_sign, all_duplicates, total_not_passed_duplicates))
            print('=>> Total que sign we found for whom we sync the data whose duplicates are either not QP passed or have not been attempted but latest is QP:', q_sign_groups_affected)
            print('=>> Total que of the mentioned que sign that we get that are either not QP passed or have not been attempted but latest is QP:', not_attempted_or_qp_passed_count)
        else:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_1_question_question_pass_tracking (test_id, sec_id, q_id, lang_code, qp_user_id, qp_date, status, auto)
                            SELECT EGQTM1.l5_id, EGQTM1.sec_id, EGQTM1.q_id, EGQTM1.lang_id::VARCHAR, EGQTM1.latest_qp_user_id, EGQTM1.latest_qp_date, TRUE, TRUE
                            FROM (
                                %s
                            ) AS EGQTM1
                        ON CONFLICT DO NOTHING;
                        ''' % q
                    await connection.execute(q)
        print('=>> Synced all passed QP')

    async def syncFailedQP():
        q = '''
            SELECT EGQTM.que_signature, MAX(EQQPT.ID) AS ID, (ARRAY_AGG(DISTINCT qp_failed_table.latest_qp_review_fail_user_id))[1] AS qp_review_fail_user_id, (ARRAY_AGG(DISTINCT qp_failed_table.latest_qp_review_fail_comment))[1] AS qp_review_fail_comment, (ARRAY_AGG(DISTINCT qp_failed_table.latest_qp_review_fail_screenshots))[1] AS qp_review_fail_screenshots, (ARRAY_AGG(DISTINCT qp_failed_table.qp_review_fail_date))[1] AS qp_review_fail_date
            FROM eg_global_question_tag_mapping AS EGQTM
            LEFT JOIN eg_1_question_question_pass_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id
            INNER JOIN (
                SELECT EGQTM.que_signature AS que_signature, (ARRAY_AGG(EQQPT.qp_review_fail_user_id ORDER BY EQQPT.ID DESC))[1] AS latest_qp_review_fail_user_id, (ARRAY_AGG(EQQPT.qp_review_fail_comment ORDER BY EQQPT.ID DESC))[1] AS latest_qp_review_fail_comment, (ARRAY_AGG(EQQPT.qp_review_fail_screenshots ORDER BY EQQPT.ID DESC))[1] AS latest_qp_review_fail_screenshots, (ARRAY_AGG(EQQPT.qp_review_fail_date ORDER BY EQQPT.ID DESC))[1] AS qp_review_fail_date
                FROM eg_global_question_tag_mapping AS EGQTM
                INNER JOIN eg_1_question_question_pass_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id
                GROUP BY EGQTM.que_signature
                HAVING COUNT(EGQTM.ID) > 1 AND (ARRAY_AGG(EQQPT.status ORDER BY EQQPT.ID DESC))[1] IS NOT TRUE
            ) AS qp_failed_table ON qp_failed_table.que_signature = EGQTM.que_signature
            GROUP BY EGQTM.que_signature, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id
            HAVING (ARRAY_AGG(EQQPT.status ORDER BY EQQPT.ID DESC))[1] IS TRUE
            '''
        if fetch_report:
            async with pool.acquire() as connection:
                q = '''
                    SELECT EGQTM1.que_signature, COUNT(EGQTM1.ID) AS total_passed_duplicates
                    FROM (
                        %s
                    ) AS EGQTM1
                    GROUP BY EGQTM1.que_signature;
                    ''' % q
                db_result_q_sign_to_passed_duplicate_count_mapping = await connection.fetch(q)

            # Iterate and show the numbers
            not_attempted_or_qp_failed_count, q_sign_groups_affected = 0, 0
            for q_sign_idx, row in enumerate(db_result_q_sign_to_passed_duplicate_count_mapping, start=1):
                print('>> Processing Question QP Data for QSign: %s / %s' % (q_sign_idx, len(db_result_q_sign_to_passed_duplicate_count_mapping)), end='\r')
                q_sign = row['que_signature']
                if q_sign not in q_sign_to_duplicate_count_mapping:
                    continue
                total_passed_duplicates = row['total_passed_duplicates']
                all_duplicates = q_sign_to_duplicate_count_mapping[q_sign]
                if all_duplicates == total_passed_duplicates:
                    continue
                q_sign_groups_affected += 1
                not_attempted_or_qp_failed_count += total_passed_duplicates
                # Write to CSV
                with open('syncFailedQP.csv', 'a', newline='\n') as csv_file:
                    csv_writer = csv.writer(csv_file)
                    csv_writer.writerow((q_sign, all_duplicates, total_passed_duplicates))
            print('=>> Total que sign we found for whom we sync the data whose duplicates are either not QP failed or have not been attempted but latest is QP Failed:', q_sign_groups_affected)
            print('=>> Total que of the mentioned que sign that we get that are either not QP failed or have not been attempted but latest is QP Failed:', not_attempted_or_qp_failed_count)
        else:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_1_question_question_pass_tracking as EQQPT
                        SET auto = TRUE, status = NULL, qp_review_fail_user_id = EGQTM1.qp_review_fail_user_id, qp_review_fail_comment = EGQTM1.qp_review_fail_comment, qp_review_fail_screenshots = EGQTM1.qp_review_fail_screenshots, qp_review_fail_date = EGQTM1.qp_review_fail_date
                        FROM (
                            %s
                        ) AS EGQTM1
                        WHERE EGQTM1.ID = EQQPT.ID;
                        ''' % q
                    await connection.execute(q)
        print('=>> Synced all failed QP')

    async def syncPassedQC():
        q = '''
            SELECT EGQTM.que_signature, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id, (ARRAY_AGG(DISTINCT qc_failed_table.qc_user_id))[1] AS qc_user_id, (ARRAY_AGG(DISTINCT qc_failed_table.qc_date))[1] AS qc_date
            FROM eg_global_question_tag_mapping AS EGQTM
            LEFT JOIN eg_1_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
            INNER JOIN (
                SELECT EGQTM.que_signature AS que_signature, (ARRAY_AGG(EQQCT.qc_user_id ORDER BY EQQCT.ID DESC))[1] AS qc_user_id, (ARRAY_AGG(EQQCT.qc_review_fail_comment ORDER BY EQQCT.ID DESC))[1] AS qc_review_fail_comment, (ARRAY_AGG(EQQCT.qc_review_fail_screenshots ORDER BY EQQCT.ID DESC))[1] AS qc_review_fail_screenshots, (ARRAY_AGG(EQQCT.qc_date ORDER BY EQQCT.ID DESC))[1] AS qc_date
                FROM eg_global_question_tag_mapping AS EGQTM
                INNER JOIN eg_1_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
                GROUP BY EGQTM.que_signature
                HAVING COUNT(EGQTM.ID) > 1 AND (ARRAY_AGG(EQQCT.status ORDER BY EQQCT.ID DESC))[1] IS TRUE AND (ARRAY_AGG(EQQCT.qc_review_user_id ORDER BY EQQCT.ID DESC))[1] IS NULL
            ) AS qc_failed_table ON qc_failed_table.que_signature = EGQTM.que_signature
            GROUP BY EGQTM.que_signature, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id
            HAVING (ARRAY_AGG(COALESCE(EQQCT.status, FALSE) ORDER BY EQQCT.ID DESC))[1] IS NOT TRUE
            '''

        if fetch_report:
            async with pool.acquire() as connection:
                q = '''
                    SELECT EGQTM1.que_signature, COUNT(EGQTM1.q_id) AS total_not_passed_duplicates
                    FROM (
                        %s
                    ) AS EGQTM1
                    GROUP BY EGQTM1.que_signature
                    ''' % q
                db_result_q_sign_to_passed_duplicate_count_mapping = await connection.fetch(q)

            # Iterate and show the numbers
            not_attempted_or_qp_passed_count, q_sign_groups_affected = 0, 0
            for q_sign_idx, row in enumerate(db_result_q_sign_to_passed_duplicate_count_mapping, start=1):
                print('>> Processing Question QP Data for QSign: %s / %s' % (q_sign_idx, len(db_result_q_sign_to_passed_duplicate_count_mapping)), end='\r')
                q_sign = row['que_signature']
                total_not_passed_duplicates = row['total_not_passed_duplicates']
                all_duplicates = q_sign_to_duplicate_count_mapping[q_sign]
                if all_duplicates == total_not_passed_duplicates:
                    continue
                q_sign_groups_affected += 1
                not_attempted_or_qp_passed_count += total_not_passed_duplicates
                # Write to CSV
                with open('syncPassedQC.csv', 'a', newline='\n') as csv_file:
                    csv_writer = csv.writer(csv_file)
                    csv_writer.writerow((q_sign, all_duplicates, total_not_passed_duplicates))
            print('=>> Total que sign we found for whom we sync the data whose duplicates are either not QC passed or have not been attempted but latest is QC:', q_sign_groups_affected)
            print('=>> Total que of the mentioned que sign that we get that are either not QC passed or have not been attempted but latest is QC:', not_attempted_or_qp_passed_count)
        else:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_1_question_quality_check_tracking (test_id, sec_id, q_id, lang_code, qc_user_id, qc_date, status, auto)
                            SELECT data_to_update.l5_id, data_to_update.sec_id, data_to_update.q_id, data_to_update.lang_id::VARCHAR, data_to_update.qc_user_id, data_to_update.qc_date, TRUE, TRUE
                            FROM (
                                %s
                            ) AS data_to_update
                        ON CONFLICT DO NOTHING;
                        ''' % q
                    await connection.execute(q)
        print('=>> Synced all passed QC')

    async def syncFailedQC():
        q = '''
            SELECT EGQTM.que_signature, MAX(EQQCT.ID) AS ID, (ARRAY_AGG(DISTINCT qc_failed_table.qc_review_user_id))[1] AS qc_review_user_id, (ARRAY_AGG(DISTINCT qc_failed_table.qc_review_fail_comment))[1] AS qc_review_fail_comment, (ARRAY_AGG(DISTINCT qc_failed_table.qc_review_fail_screenshots))[1] AS qc_review_fail_screenshots, (ARRAY_AGG(DISTINCT qc_failed_table.qc_review_date))[1] AS qc_review_date
            FROM eg_global_question_tag_mapping AS EGQTM
            LEFT JOIN eg_1_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
            INNER JOIN (
                SELECT EGQTM.que_signature AS que_signature, (ARRAY_AGG(EQQCT.qc_review_user_id ORDER BY EQQCT.ID DESC))[1] AS qc_review_user_id, (ARRAY_AGG(EQQCT.qc_review_fail_comment ORDER BY EQQCT.ID DESC))[1] AS qc_review_fail_comment, (ARRAY_AGG(EQQCT.qc_review_fail_screenshots ORDER BY EQQCT.ID DESC))[1] AS qc_review_fail_screenshots, (ARRAY_AGG(EQQCT.qc_review_date ORDER BY EQQCT.ID DESC))[1] AS qc_review_date
                FROM eg_global_question_tag_mapping AS EGQTM
                INNER JOIN eg_1_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
                GROUP BY EGQTM.que_signature
                HAVING COUNT(EGQTM.ID) > 1 AND (ARRAY_AGG(EQQCT.status ORDER BY EQQCT.ID DESC))[1] IS NOT TRUE AND (ARRAY_AGG(EQQCT.qc_review_user_id ORDER BY EQQCT.ID DESC))[1] IS NULL
            ) AS qc_failed_table ON qc_failed_table.que_signature = EGQTM.que_signature
            GROUP BY EGQTM.que_signature, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id
            HAVING (ARRAY_AGG(COALESCE(EQQCT.status, FALSE) ORDER BY EQQCT.ID DESC))[1] IS TRUE
            '''
        if fetch_report:
            async with pool.acquire() as connection:
                q = '''
                    SELECT EGQTM1.que_signature, COUNT(EGQTM1.ID) AS total_passed_duplicates
                    FROM (
                        %s
                    ) AS EGQTM1
                    GROUP BY EGQTM1.que_signature;
                    ''' % q
                db_result_q_sign_to_passed_duplicate_count_mapping = await connection.fetch(q)

            # Iterate and show the numbers
            not_attempted_or_qc_failed_count, q_sign_groups_affected = 0, 0
            for q_sign_idx, row in enumerate(db_result_q_sign_to_passed_duplicate_count_mapping, start=1):
                print('>> Processing Question QC Data for QSign: %s / %s' % (q_sign_idx, len(db_result_q_sign_to_passed_duplicate_count_mapping)), end='\r')
                q_sign = row['que_signature']
                if q_sign not in q_sign_to_duplicate_count_mapping:
                    continue
                total_passed_duplicates = row['total_passed_duplicates']
                all_duplicates = q_sign_to_duplicate_count_mapping[q_sign]
                if all_duplicates == total_passed_duplicates:
                    continue
                q_sign_groups_affected += 1
                not_attempted_or_qc_failed_count += total_passed_duplicates
                # Write to CSV
                with open('syncFailedQC.csv', 'a', newline='\n') as csv_file:
                    csv_writer = csv.writer(csv_file)
                    csv_writer.writerow((q_sign, all_duplicates, total_passed_duplicates))
            print('=>> Total que sign we found for whom we sync the data whose duplicates are either not QC failed or have not been attempted but latest is QC Failed:', q_sign_groups_affected)
            print('=>> Total que of the mentioned que sign that we get that are either not QC failed or have not been attempted but latest is QC Failed:', not_attempted_or_qc_failed_count)
        else:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_1_question_quality_check_tracking AS EQQCT
                        SET auto = TRUE, status = NULL, qc_review_user_id = data_to_update.qc_review_user_id, qc_review_fail_comment = data_to_update.qc_review_fail_comment, qc_review_fail_screenshots = data_to_update.qc_review_fail_screenshots, qc_review_date = data_to_update.qc_review_date
                        FROM (
                            %s
                        ) AS data_to_update
                        WHERE data_to_update.ID = EQQCT.ID;
                        ''' % q
                    await connection.execute(q)

        print('=>> Synced all failed QC')        

    async def syncPassedQA():
        q = '''
            SELECT EGQTM.que_signature, MAX(EQQCT.ID) AS ID, (ARRAY_AGG(DISTINCT qc_failed_table.passed_qc_review_fail_user_id))[1] AS passed_qc_review_fail_user_id, (ARRAY_AGG(DISTINCT qc_failed_table.passed_qc_review_fail_comment))[1] AS passed_qc_review_fail_comment, (ARRAY_AGG(DISTINCT qc_failed_table.passed_qc_review_fail_screenshots))[1] AS passed_qc_review_fail_screenshots, (ARRAY_AGG(DISTINCT qc_failed_table.passed_qc_review_fail_date))[1] AS passed_qc_review_fail_date
            FROM eg_global_question_tag_mapping AS EGQTM
            LEFT JOIN eg_1_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
            INNER JOIN (
                SELECT EGQTM.que_signature AS que_signature, (ARRAY_AGG(EQQCT.passed_qc_review_fail_user_id ORDER BY EQQCT.ID DESC))[1] AS passed_qc_review_fail_user_id, (ARRAY_AGG(EQQCT.passed_qc_review_fail_comment ORDER BY EQQCT.ID DESC))[1] AS passed_qc_review_fail_comment, (ARRAY_AGG(EQQCT.passed_qc_review_fail_screenshots ORDER BY EQQCT.ID DESC))[1] AS passed_qc_review_fail_screenshots, (ARRAY_AGG(EQQCT.passed_qc_review_fail_date ORDER BY EQQCT.ID DESC))[1] AS passed_qc_review_fail_date
                FROM eg_global_question_tag_mapping AS EGQTM
                INNER JOIN eg_1_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
                GROUP BY EGQTM.que_signature
                HAVING COUNT(EGQTM.ID) > 1 AND (ARRAY_AGG(EQQCT.status ORDER BY EQQCT.ID DESC))[1] IS TRUE AND (ARRAY_AGG(EQQCT.passed_qc_review_fail_user_id ORDER BY EQQCT.ID DESC))[1] IS NOT NULL
            ) AS qc_failed_table ON qc_failed_table.que_signature = EGQTM.que_signature
            GROUP BY EGQTM.que_signature, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id
            HAVING (ARRAY_AGG(COALESCE(EQQCT.status, FALSE) ORDER BY EQQCT.ID DESC))[1] IS NOT TRUE
            '''
        if fetch_report:
            async with pool.acquire() as connection:
                q = '''
                    SELECT EGQTM1.que_signature, COUNT(EGQTM1.ID) AS total_failed_duplicates
                    FROM (
                        %s
                    ) AS EGQTM1
                    GROUP BY EGQTM1.que_signature;
                    ''' % q
                db_result_q_sign_to_failed_duplicate_count_mapping = await connection.fetch(q)

            # Iterate and show the numbers
            not_attempted_or_qa_failed_count, q_sign_groups_affected = 0, 0
            for q_sign_idx, row in enumerate(db_result_q_sign_to_failed_duplicate_count_mapping, start=1):
                print('>> Processing Question QC Data for QSign: %s / %s' % (q_sign_idx, len(db_result_q_sign_to_failed_duplicate_count_mapping)), end='\r')
                q_sign = row['que_signature']
                if q_sign not in q_sign_to_duplicate_count_mapping:
                    continue
                total_failed_duplicates = row['total_failed_duplicates']
                all_duplicates = q_sign_to_duplicate_count_mapping[q_sign]
                if all_duplicates == total_failed_duplicates:
                    continue
                q_sign_groups_affected += 1
                not_attempted_or_qa_failed_count += total_failed_duplicates
                # Write to CSV
                with open('syncPassedQA.csv', 'a', newline='\n') as csv_file:
                    csv_writer = csv.writer(csv_file)
                    csv_writer.writerow((q_sign, all_duplicates, total_failed_duplicates))
            print('=>> Total que sign we found for whom we sync the data whose duplicates are either not QA passed or have not been attempted but latest is QA Passed:', q_sign_groups_affected)
            print('=>> Total que of the mentioned que sign that we get that are either not QA passed or have not been attempted but latest is QA Passed:', not_attempted_or_qa_failed_count)
        else:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_1_question_quality_check_tracking AS EQQCT
                        SET auto = TRUE, status = NULL, passed_qc_review_fail_user_id = data_to_update.passed_qc_review_fail_user_id, passed_qc_review_fail_comment = data_to_update.passed_qc_review_fail_comment, passed_qc_review_fail_screenshots = data_to_update.passed_qc_review_fail_screenshots, passed_qc_review_fail_date = data_to_update.passed_qc_review_fail_date
                        FROM (
                            %s
                        ) AS data_to_update
                        WHERE data_to_update.ID = EQQCT.ID;
                        ''' % q
                    await connection.execute(q)
        print('=>> Synced all passed QA')

    async def syncFailedQA():
        q = '''
            SELECT EGQTM.que_signature, MAX(EQQCT.ID) AS ID, (ARRAY_AGG(DISTINCT qc_failed_table.passed_qc_review_fail_user_id))[1] AS passed_qc_review_fail_user_id, (ARRAY_AGG(DISTINCT qc_failed_table.passed_qc_review_fail_comment))[1] AS passed_qc_review_fail_comment, (ARRAY_AGG(DISTINCT qc_failed_table.passed_qc_review_fail_screenshots))[1] AS passed_qc_review_fail_screenshots, (ARRAY_AGG(DISTINCT qc_failed_table.passed_qc_review_fail_date))[1] AS passed_qc_review_fail_date
            FROM eg_global_question_tag_mapping AS EGQTM
            LEFT JOIN eg_1_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
            INNER JOIN (
                SELECT EGQTM.que_signature AS que_signature, (ARRAY_AGG(EQQCT.passed_qc_review_fail_user_id ORDER BY EQQCT.ID DESC))[1] AS passed_qc_review_fail_user_id, (ARRAY_AGG(EQQCT.passed_qc_review_fail_comment ORDER BY EQQCT.ID DESC))[1] AS passed_qc_review_fail_comment, (ARRAY_AGG(EQQCT.passed_qc_review_fail_screenshots ORDER BY EQQCT.ID DESC))[1] AS passed_qc_review_fail_screenshots, (ARRAY_AGG(EQQCT.passed_qc_review_fail_date ORDER BY EQQCT.ID DESC))[1] AS passed_qc_review_fail_date
                FROM eg_global_question_tag_mapping AS EGQTM
                INNER JOIN eg_1_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
                GROUP BY EGQTM.que_signature
                HAVING COUNT(EGQTM.ID) > 1 AND (ARRAY_AGG(EQQCT.status ORDER BY EQQCT.ID DESC))[1] IS NOT TRUE AND (ARRAY_AGG(EQQCT.passed_qc_review_fail_user_id ORDER BY EQQCT.ID DESC))[1] IS NOT NULL
            ) AS qc_failed_table ON qc_failed_table.que_signature = EGQTM.que_signature
            GROUP BY EGQTM.que_signature, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id
            HAVING (ARRAY_AGG(COALESCE(EQQCT.status, FALSE) ORDER BY EQQCT.ID DESC))[1] IS TRUE
            '''
        if fetch_report:
            async with pool.acquire() as connection:
                q = '''
                    SELECT EGQTM1.que_signature, COUNT(EGQTM1.ID) AS total_failed_duplicates
                    FROM (
                        %s
                    ) AS EGQTM1
                    GROUP BY EGQTM1.que_signature;
                    ''' % q
                db_result_q_sign_to_passed_duplicate_count_mapping = await connection.fetch(q)

            # Iterate and show the numbers
            not_attempted_or_qa_failed_count, q_sign_groups_affected = 0, 0
            for q_sign_idx, row in enumerate(db_result_q_sign_to_passed_duplicate_count_mapping, start=1):
                print('>> Processing Question QC Data for QSign: %s / %s' % (q_sign_idx, len(db_result_q_sign_to_passed_duplicate_count_mapping)), end='\r')
                q_sign = row['que_signature']
                if q_sign not in q_sign_to_duplicate_count_mapping:
                    continue
                total_failed_duplicates = row['total_failed_duplicates']
                all_duplicates = q_sign_to_duplicate_count_mapping[q_sign]
                if all_duplicates == total_failed_duplicates:
                    continue
                q_sign_groups_affected += 1
                not_attempted_or_qa_failed_count += total_failed_duplicates
                # Write to CSV
                with open('syncFailedQA.csv', 'a', newline='\n') as csv_file:
                    csv_writer = csv.writer(csv_file)
                    csv_writer.writerow((q_sign, all_duplicates, total_failed_duplicates))
            print('=>> Total que sign we found for whom we sync the data whose duplicates are either not QA failed or have not been attempted but latest is QA Failed:', q_sign_groups_affected)
            print('=>> Total que of the mentioned que sign that we get that are either not QA failed or have not been attempted but latest is QA Failed:', not_attempted_or_qa_failed_count)
        else:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_1_question_quality_check_tracking AS EQQCT
                        SET auto = TRUE, status = NULL, passed_qc_review_fail_user_id = data_to_update.passed_qc_review_fail_user_id, passed_qc_review_fail_comment = data_to_update.passed_qc_review_fail_comment, passed_qc_review_fail_screenshots = data_to_update.passed_qc_review_fail_screenshots, passed_qc_review_fail_date = data_to_update.passed_qc_review_fail_date
                        FROM (
                            %s
                        ) AS data_to_update
                        WHERE data_to_update.ID = EQQCT.ID;
                        ''' % q
                    await connection.execute(q)

        print('=>> Synced all failed QA')

    function_mapping = {
        '1': syncPassedQP,
        '2': syncFailedQP,
        '3': syncPassedQC,
        '4': syncFailedQC,
        '5': syncPassedQA,
        '6': syncFailedQA
    }

    await function_mapping[arguement]()

if __name__ == '__main__':
    arg = sys.argv[1]
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(arg))