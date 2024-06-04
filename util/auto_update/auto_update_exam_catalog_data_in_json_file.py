import os, asyncpg, asyncio
from dotenv import load_dotenv
import os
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def allExamCatalog(pool, client_id, is_previous=False):
    previous_year_query_filter = ''
    if is_previous:
        previous_year_query_filter = "AND (L2.exam_name ILIKE '%PREVIOUS%' OR L3.section_name ILIKE '%PREVIOUS%' OR L4.section_name ILIKE '%PREVIOUS%')"

    async with pool.acquire() as connection:
        q = '''
            SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L2_INSIGHT.test_count, L2.ID AS l2_id
            FROM eg_exams AS L0
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            INNER JOIN (
                SELECT L2.ID, COUNT(1) AS test_count
                FROM eg_exams AS L2
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                WHERE L4.level=4 AND L4.origin_wl_id=$1 AND ETM.origin_wl_id=$1 AND ETM.visibility=9 %s
                GROUP BY L2.ID
            ) AS L2_INSIGHT ON L2_INSIGHT.ID = L2.ID
            ORDER BY L0.exam_name, L1.exam_name, L2.exam_name;
            ''' % (client_id, previous_year_query_filter)
        catalogue_data = await connection.fetch(q, client_id)

    batch_size = 300
    batched_l2_ids = []
    current_batch_size = 0
    q_count_for_l2 = {}
    # Get question counts for l2 in batches
    for idx, data in enumerate(catalogue_data):
        current_batch_size += data['test_count']
        batched_l2_ids.append(data['l2_id'])
        if current_batch_size > batch_size or idx + 1 == len(catalogue_data):
            async with pool.acquire() as connection:
                q = '''
                    SELECT L2.ID, ARRAY_AGG((L5.sect_data, ETM.lang_supported)) AS sec_data
                    FROM eg_exams AS L2
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE L2.ID = ANY($1::INT[]) AND L4.level=4 AND L4.origin_wl_id=$2 AND ETM.origin_wl_id=$2 AND ETM.visibility=9 %s
                    GROUP BY L2.ID
                    ''' % (client_id, previous_year_query_filter)
                l2_sec_data = await connection.fetch(q, batched_l2_ids, client_id)

            for l2_data in l2_sec_data:
                q_count = 0
                for sec_data in l2_data['sec_data']:
                    langs_count = len(escape.json_decode(sec_data[1]))
                    try:
                        for sec_values in (escape.json_decode(sec_data[0])).values():
                            q_count += sec_values['q_count'] * langs_count
                    except:
                        pass
                q_count_for_l2[l2_data['id']] = q_count

            current_batch_size = 0
            batched_l2_ids = []
    return [(_['l0_name'], _['l1_name'], _['l2_name'], _['test_count'], q_count_for_l2[_['l2_id']]) for _ in catalogue_data]

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    exam_catalog_path_file = '../../static/json/exam_catalog.json'
    exam_catalog_data = {
        'all_exam': [],
        'previous_year': []
    }

    whitelabel_priviledge_client_id = int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))
    exam_catalog_data['all_exam'] = await allExamCatalog(pool, whitelabel_priviledge_client_id)
    exam_catalog_data['previous_year'] = await allExamCatalog(pool, whitelabel_priviledge_client_id, True)

    with open(exam_catalog_path_file, 'w', encoding="utf-8") as f:
        f.write(escape.json_encode(exam_catalog_data))

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())