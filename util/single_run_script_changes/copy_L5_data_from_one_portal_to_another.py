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


async def duplicateL5Data(connection, new_l5_ids_mapping, from_client, to_client, to_client_section_id):
    print(">> Copying L5 Data ...")
    for new_l5_id in new_l5_ids_mapping:
        # Update eg_test_meta
            q = '''
                INSERT INTO eg_test_meta(ID, test_submitted_count, test_free, visibility, origin_source, popularity, lang_supported, origin_wl_id, 
                        custom_features, has_passage, qp_percent, qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, 
                        qc_review_completed, qc_review_pass_count, last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, 
                        test_qc_pass, last_date_marks_updated, total_question_count, topic_wise_test, has_sol_passage)
                    SELECT $1, 0, test_free, visibility, origin_source, popularity, lang_supported, %s, custom_features, has_passage, qp_percent, 
                        qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, qc_review_completed, qc_review_pass_count, 
                        last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, test_qc_pass, last_date_marks_updated, 
                        total_question_count, topic_wise_test, has_sol_passage
                    FROM eg_test_meta WHERE ID = $2;
                ''' % (to_client)
            await connection.execute(q, new_l5_id, new_l5_ids_mapping[new_l5_id])

            # Update eg_question_quality_check_tracking
            q = '''
                INSERT INTO eg_%s_question_quality_check_tracking(test_id, sec_id, q_id, lang_code, status, qc_user_id, qc_date, qc_review_user_id, 
                        passed_qc_review_fail_comment, qc_review_date, qc_review_fail_comment, qc_review_fail_screenshots, passed_qc_review_fail_screenshots, 
                        passed_qc_review_fail_user_id, passed_qc_review_fail_date, auto)
                    SELECT $1, $2, q_id, lang_code, status, 1, qc_date, 
                    CASE 
                    WHEN qc_review_user_id IS NOT NULL THEN 1
                    ELSE NULL
                    END as qc_review_user_id,
                    passed_qc_review_fail_comment, qc_review_date, qc_review_fail_comment, qc_review_fail_screenshots, passed_qc_review_fail_screenshots, passed_qc_review_fail_user_id, passed_qc_review_fail_date, 
                        TRUE
                    FROM eg_%s_question_quality_check_tracking WHERE test_id = $3;
                ''' % (to_client, from_client)
            await connection.execute(q, new_l5_id, to_client_section_id, new_l5_ids_mapping[new_l5_id])

            # Update eg_question_question_pass_tracking
            q = '''
                INSERT INTO eg_%s_question_question_pass_tracking(test_id, sec_id, q_id, lang_code, qp_user_id, qp_date, qp_review_fail_user_id, qp_review_fail_date, 
                        qp_review_fail_comment, qp_review_fail_screenshots, status, auto)
                    SELECT $1, $2, q_id, lang_code, 1, qp_date,
                    CASE 
                    WHEN qp_review_fail_user_id IS NOT NULL THEN 1
                    ELSE NULL
                    END as qp_review_fail_user_id,
                    qp_review_fail_date, qp_review_fail_comment, qp_review_fail_screenshots, status, TRUE
                    FROM eg_%s_question_question_pass_tracking WHERE test_id = $3;
                ''' % (to_client, from_client)
            await connection.execute(q, new_l5_id, to_client_section_id, new_l5_ids_mapping[new_l5_id])

            # Update eg_global_question_tag_mapping
            q = '''
                INSERT INTO eg_global_question_tag_mapping(l5_id, sec_id, q_id, que_topic_id, lang_id, difficulty_level, que_signature, que_template, total_option, order_sign_idx_0, pid, last_updated)
                    SELECT $1, $2, q_id, que_topic_id, lang_id, difficulty_level, que_signature, que_template, total_option, order_sign_idx_0, pid, last_updated
                    FROM eg_global_question_tag_mapping WHERE l5_id = $3;
                '''
            await connection.execute(q, new_l5_id, to_client_section_id, new_l5_ids_mapping[new_l5_id])

            print(">> %s out of %s copied" % (list(new_l5_ids_mapping.keys()).index(new_l5_id)+1, len(new_l5_ids_mapping.keys())),end="\r")


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    from_client = 78 # https://test.plutusias.com/
    to_client = 752 # https://test.yojnaias.com/
    to_client_section_id = 60109 

    print(">> Executing ....")
    async with pool.acquire() as connection:
        q = '''
            SELECT ET.ID FROM eg_tests AS ET
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
            INNER JOIN eg_%s_section_subscription AS EES ON EES.ID = ET.section_id
            WHERE ETM.origin_wl_id = $1;
            ''' % (from_client)
        db_result_l5_ids = await connection.fetch(q, from_client) # client id from where we have to transfer
        print(">> L5 Ids fetched.")
        
        new_l5_ids_mapping = dict()
        async with connection.transaction():
            print(">> Preparing L5 data ...")
            for l5_id in db_result_l5_ids:
                q = '''
                    INSERT INTO eg_tests(test_name, qdata, answer, sect_data, duration, section_id, sol_passage)
                        SELECT test_name, qdata, answer, sect_data, duration, %s, sol_passage
                        FROM eg_tests WHERE ID = $1
                    RETURNING ID;
                    ''' % (to_client_section_id)
                new_l5_id = await connection.fetchval(q, l5_id['id'])
                new_l5_ids_mapping[new_l5_id] = l5_id['id']
            await duplicateL5Data(connection, new_l5_ids_mapping, from_client, to_client, str(to_client_section_id))
            print("\n>> L5 Data copied")
        print(">> Execution completed")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
