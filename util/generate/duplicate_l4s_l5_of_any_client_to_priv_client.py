import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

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


async def duplicateL5Data(connection, client_id, source_l5_id, new_l4_id, origin_source, l5_marking_data = None):
    def getUpdatedL5MarkingData(source_l5_data, l5_marking_data):
        # Update Marking for qdata and sect_data
        qdata = escape.json_decode(source_l5_data['qdata'])
        sect_data = escape.json_decode(source_l5_data['sect_data'])
        # update sect_data marking
        for sec_id in sect_data.keys():
            sect_data[sec_id]['slug_pos'] = [l5_marking_data['pos_mark']]
            sect_data[sec_id]['slug_neg'] = [l5_marking_data['neg_mark']]
            sect_data[sec_id]['max_marks'] = l5_marking_data['pos_mark'] * sect_data[sec_id]['q_count']
            sect_data[sec_id]['dist_pos'] = [[1, sect_data[sec_id]['q_count'], l5_marking_data['pos_mark']]]         # taken 1 constant vlaue for single question
            sect_data[sec_id]['dist_neg'] = [[1, sect_data[sec_id]['q_count'], l5_marking_data['neg_mark']]]         # taken 1 constant vlaue for single question

        # Update qdata(questions) marking
        for sec_idx, sec in enumerate(qdata['sec_details']):
            for q_idx, que in enumerate(sec['sec_questions']):
                qdata['sec_details'][sec_idx]['sec_questions'][q_idx]['neg_marks'] = l5_marking_data['neg_mark']
                qdata['sec_details'][sec_idx]['sec_questions'][q_idx]['max_marks'] = l5_marking_data['pos_mark']

        return [source_l5_data['test_name'], escape.json_encode(qdata), source_l5_data['answer'], escape.json_encode(sect_data), source_l5_data['duration'], source_l5_data['sol_passage']]

    async with connection.transaction():
        # Update eg_tests
        if l5_marking_data is None:
            q = '''
                INSERT INTO eg_tests(test_name, qdata, answer, sect_data, duration, section_id, sol_passage)
                    SELECT test_name, qdata, answer, sect_data, duration, $2, sol_passage
                    FROM eg_tests WHERE ID = $1
                RETURNING ID;
                '''
            new_l5_id = await connection.fetchval(q, source_l5_id, new_l4_id)
        else:
            q = '''
                SELECT test_name, qdata, answer, sect_data, duration, sol_passage
                FROM eg_tests WHERE ID = $1;
                '''
            source_l5_data = await connection.fetchrow(q, source_l5_id)
            modified_l5_data = getUpdatedL5MarkingData(source_l5_data, l5_marking_data)
            q = '''
                INSERT INTO eg_tests(test_name, qdata, answer, sect_data, duration, sol_passage, section_id)
                    VALUES($1, $2, $3, $4, $5, $6, $7)
                RETURNING ID;
                '''
            new_l5_id = await connection.fetchval(q, *modified_l5_data, new_l4_id)

        # Update eg_test_meta
        q = '''
            INSERT INTO eg_test_meta(ID, test_submitted_count, test_free, visibility, origin_source, popularity, lang_supported, origin_wl_id, 
                    custom_features, has_passage, qp_percent, qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, 
                    qc_review_completed, qc_review_pass_count, last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, 
                    test_qc_pass, last_date_marks_updated, total_question_count, topic_wise_test, has_sol_passage)
                SELECT $1, 0, test_free, 5, $4, popularity, lang_supported, $3, custom_features, has_passage, qp_percent, 
                    qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, qc_review_completed, qc_review_pass_count, 
                    last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, test_qc_pass, last_date_marks_updated, 
                    total_question_count, topic_wise_test, has_sol_passage
                FROM eg_test_meta WHERE ID = $2;
            '''
        await connection.execute(q, new_l5_id, source_l5_id, client_id, origin_source)

    return new_l5_id

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    source_l4_id = 79704
    target_l4_id = 80953
    target_origin_wl_id = int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))
    source_origin_wl_id = 1537
    origin_source = 'jeesnklp'

    async with pool.acquire() as connection:
        q = '''
            SELECT ET.ID FROM eg_tests AS ET
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
            WHERE ET.section_id=$1 AND ETM.origin_wl_id=$2 AND visibility = 9;
            '''
        for L5 in await connection.fetch(q, source_l4_id, source_origin_wl_id):
            await duplicateL5Data(connection, target_origin_wl_id, L5['id'], target_l4_id, origin_source)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())