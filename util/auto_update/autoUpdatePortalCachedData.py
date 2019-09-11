'''
This utility is used to update below keys daily
    total_tests               : Total no of l5s are in each portal
    total_exams               : Total no of l2s are in each portal
    total_question_attempted  : Total no of questions attempted by users in each portal
    trending_l2s              : JSON stringify data of tranding l2s.
'''
from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio
import json

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main(first_time):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get all clients id
            q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
            wl_ids = [_['id'] for _ in await connection.fetch(q)]
            for wid in wl_ids:
                q = '''
                    SELECT x1.total_exams, x2.total_tests FROM
                        (SELECT COUNT(1) AS total_exams FROM eg_%s_exam_subscription WHERE level = 2) AS x1,
                        (SELECT COUNT(1) as total_tests FROM eg_tests WHERE section_id IN (SELECT ID FROM eg_%s_section_subscription WHERE level=4)) AS x2
                    ''' % (wid, wid)
                total_exam_tests = await connection.fetchrow(q)
                # Get sect_data to calculate total_question_attempted
                q = '''
                    SELECT COUNT(ET.id) AS test_count, ET.ID, ET.sect_data AS sect_data
                        FROM eg_tests as ET
                        INNER JOIN eg_%s_user_report AS EUR ON EUR.test_id = ET.ID
                        GROUP BY ET.ID
                    ''' % wid
                L5_datas = await connection.fetch(q)
                if L5_datas:
                    L5_ids = []
                    # Calculate total_question_attempted
                    questions = 0
                    for data in L5_datas:
                        temp_questions = 0
                        L5_ids.append(data['id'])
                        sect_data = json.loads(data['sect_data'])
                        for val in sect_data.values():
                            temp_questions += val['q_count']
                        temp_questions *= data['test_count']
                        questions += temp_questions
                    # Get l2_name, total_attempted and image_url
                    q = '''
                        SELECT L2.exam_name AS l2_name, SUM(L5.test_count) AS test_attempted, EES.image_url AS image_url
                        FROM eg_exams AS L2
                        INNER JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
                        INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = L2.ID
                        INNER JOIN (
                            SELECT DISTINCT COUNT(ET.ID) AS test_count, ET.section_id
                            FROM eg_%s_user_report AS EUR
                            INNER JOIN eg_tests AS ET ON ET.ID = EUR.test_id
                            WHERE EUR.test_id = ANY($1::int[]) GROUP BY ET.ID
                        ) AS L5 ON L5.section_id = L4.ID
                        GROUP BY (L2.ID, EES.ID) ORDER BY SUM(L5.test_count) DESC LIMIT 10
                        ''' % (wid, wid)
                    user_attempted_tests = await connection.fetch(q, L5_ids)
                    if total_exam_tests and user_attempted_tests:
                        trending_l2s = []
                        total_test_attempted = 0
                        for test in user_attempted_tests:
                            trending_l2 = {
                                'name': test['l2_name'],
                                'attempted': int(test['test_attempted']),
                                'image': test['image_url'] if test['image_url'] else 'static/images/default_exam.png'
                            }
                            trending_l2s.append(trending_l2)
                        data = [
                            'total_tests',
                            'total_exams',
                            'total_question_attempted',
                            'trending_l2s'
                        ]
                        insert_q = ["($1, '%s', $%s)" % (x, str(idx+2)) for idx, x in enumerate(data)]
                        update_q = ["('%s', $%s)" % (x, str(idx+1)) for idx, x in enumerate(data)]
                        # Insert or update the calculated data
                        if first_time:
                            q = '''
                                INSERT INTO eg_cached_data_per_portal (origin_wl_id, key_name, key_value)
                                VALUES %s;
                                ''' % (', '.join(insert_q))
                            await connection.execute(q, wid, str(total_exam_tests['total_tests']), str(total_exam_tests['total_exams']), str(questions), json.dumps(trending_l2s))
                        else:
                            q = '''
                                UPDATE eg_cached_data_per_portal AS ECDPP
                                SET key_value = T.key_value
                                FROM (VALUES
                                    %s
                                ) AS T (key_name, key_value)
                                WHERE ECDPP.origin_wl_id = $5 AND ECDPP.key_name = T.key_name
                                ''' % (', '.join(update_q))
                            await connection.execute(q, str(total_exam_tests['total_tests']), str(total_exam_tests['total_exams']), str(questions), json.dumps(trending_l2s), wid)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(first_time=False))