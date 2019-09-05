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
            q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
            wl_ids = [_['id'] for _ in await connection.fetch(q)]
            for wid in wl_ids:
                q = '''
                    SELECT x1.total_exams, x2.total_tests FROM
                        (SELECT COUNT(1) AS total_exams FROM eg_%s_exam_subscription WHERE level = 2) AS x1,
                        (SELECT COUNT(1) as total_tests FROM eg_tests WHERE section_id IN (SELECT ID FROM eg_%s_section_subscription WHERE level=4)) AS x2
                    ''' % (wid, wid)
                total_exam_tests = await connection.fetchrow(q)
                q = '''
                    SELECT DISTINCT COUNT(EUR.test_id) AS test_count, EE.exam_name, ET.sect_data, EES.image_url
                    FROM eg_tests as ET
                    INNER JOIN eg_%s_user_report AS EUR ON EUR.test_id = ET.ID
                    INNER JOIN eg_sections AS ES ON ES.id = ET.section_id
                    INNER JOIN eg_exams AS EE ON EE.ID = ES.exam_id
                    INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = EE.ID
                    GROUP BY (EE.exam_name, ET.sect_data, EES.image_url) ORDER BY COUNT(EUR.test_id) DESC
                    ''' % (wid, wid)
                user_attempted_tests = await connection.fetch(q)

                if total_exam_tests and user_attempted_tests:
                    questions = 0
                    trending_l2s = []
                    for idx, test in enumerate(user_attempted_tests):
                        sect_data = json.loads(test['sect_data'])
                        for val in sect_data.values():
                            questions += val['q_count']
                        if idx < 10:
                            trending_l2 = {
                                'name': test['exam_name'],
                                'attempted': test['test_count'],
                                'image': test['image_url'] if test['image_url'] else 'static/images/default_exam.png'
                            }
                            trending_l2s.append(trending_l2)
                    if first_time:
                        q = '''
                            INSERT INTO eg_cached_data_per_portal (origin_wl_id, key_name, key_value)
                            VALUES
                                ($1, 'total_tests', $2),
                                ($1, 'total_exams', $3),
                                ($1, 'total_question_attempted', $4),
                                ($1, 'trending_l2s', $5);
                            '''
                        await connection.execute(q, wid, str(total_exam_tests['total_tests']), str(total_exam_tests['total_exams']), str(questions), json.dumps(trending_l2s))
                    else:
                        q = '''
                            UPDATE eg_cached_data_per_portal AS ECDPP
                            SET key_value = T.key_value
                            FROM (VALUES
                                ('total_tests', $1),
                                ('total_exams', $2),
                                ('total_question_attempted', $3),
                                ('trending_l2s', $4)
                            ) AS T (key_name, key_value)
                            WHERE ECDPP.origin_wl_id = $5 AND ECDPP.key_name = T.key_name
                            '''
                        await connection.execute(q, str(total_exam_tests['total_tests']), str(total_exam_tests['total_exams']), str(questions), json.dumps(trending_l2s), wid)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(first_time=True))