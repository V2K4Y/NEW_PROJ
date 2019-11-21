'''
This utility is used to update below keys saved for all the clients:
    • total_tests                 : Total no of l5s are in each portal
    • total_exams                 : Total no of l2s are in each portal
    • total_question_attempted    : Total no of total_attempted_questions attempted by users in each portal
    • trending_l2s                : JSON stringify data of tranding l2s.
'''

from dotenv import load_dotenv
import asyncpg, asyncio
import os, json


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


def seo_transform(x):
    # Keeping only alphabets, numbers and space
    t1 = ''.join([i for i in x if i.isalnum() or i == ' ' or i == '/'])
    # Remove consecutive space
    t2 = ' '.join(t1.split())
    # (Converting space and '/' to '-') and (Converting overall to lowercase)
    t3 = t2.replace(' ', '-').replace('/', '-').lower()
    return t3

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get all clients id
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")

            # Update cache for all the clients
            for wlc in wl_clients:
                print('Updating for client:', wlc['domain'])

                # Get total L2 and L5 count for the client
                q = '''
                    SELECT x1.total_exams, x2.total_tests FROM
                        (SELECT COUNT(1) AS total_exams FROM eg_%s_exam_subscription WHERE level = 2) AS x1,
                        (SELECT COUNT(1) as total_tests FROM eg_tests WHERE section_id IN (SELECT ID FROM eg_%s_section_subscription WHERE level=4)) AS x2
                    ''' % (wlc['id'], wlc['id'])
                total_exam_tests = await connection.fetchrow(q)

                # Get user attempted L5 test data to calculate the trending L2
                q = '''
                    SELECT L5.ID, L5.sect_data, COUNT(L5.ID) AS attempted_l5_count
                    FROM eg_tests as L5
                    INNER JOIN eg_%s_user_report AS EUR ON EUR.test_id = L5.ID
                    GROUP BY L5.ID
                    ''' % wlc['id']
                attempted_L5_test_data = await connection.fetch(q)

                # Calculate total_attempted_questions from attempted L5 insight
                attempted_L5_ids, total_attempted_questions = [], 0
                for L5 in attempted_L5_test_data:
                    attempted_L5_ids.append(L5['id'])
                    sect_data = json.loads(L5['sect_data'])
                    total_questions_in_L5 = sum(map(lambda x: x['q_count'], sect_data.values()))
                    total_attempted_questions += total_questions_in_L5 * L5['attempted_l5_count']

                # Get trending "l2_id", "l2_name", "total_attempted" and "image_url" from attempted L5 insight
                q = '''
                    SELECT L2.ID AS l2_id, L2.exam_name AS l2_name, attemped_l2_data.attempted_count, LL2.image_url
                    FROM eg_exams AS L2
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    INNER JOIN (
                        SELECT L4.exam_id AS l2_id, SUM(attemped_l5_data.attempted_count) AS attempted_count
                        FROM eg_sections AS L4
                        INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                        INNER JOIN (
                            SELECT L5.section_id AS l4_id, COUNT(L5.ID) AS attempted_count
                            FROM eg_%s_user_report AS EUR
                            INNER JOIN eg_tests AS L5 ON L5.ID = EUR.test_id
                            WHERE L5.ID = ANY($1::int[])
                            GROUP BY L5.ID
                        ) AS attemped_l5_data ON attemped_l5_data.l4_id = L4.ID
                        GROUP BY L4.exam_id
                    ) AS attemped_l2_data ON attemped_l2_data.l2_id = L2.ID
                    ORDER BY attemped_l2_data.attempted_count DESC LIMIT 10
                    ''' % (wlc['id'], wlc['id'], wlc['id'])
                trending_l2s_data = await connection.fetch(q, attempted_L5_ids)

                trending_l2s_formatted_data = []
                for L2 in trending_l2s_data:
                    trending_l2 = {
                        'name': L2['l2_name'],
                        'attempted': int(L2['attempted_count']),
                        'image': L2['image_url'] if L2['image_url'] else 'static/images/default_exam.png',
                        'url': '/tests/%s/%s' % (L2['l2_id'], seo_transform(L2['l2_name']))
                    }
                    trending_l2s_formatted_data.append(trending_l2)

                # Aggregate all keys in a single place to prepare for DB INSERT / UPDATE
                db_keys_data = {
                    'total_exams': str(total_exam_tests['total_exams']),
                    'total_tests': str(total_exam_tests['total_tests']),
                    'total_question_attempted': str(total_attempted_questions),
                    'trending_l2s': json.dumps(trending_l2s_formatted_data)
                }

                # INSERT / UPDATE values in database
                db_insert_update_data = [(wlc['id'], key_name, key_value) for key_name, key_value in db_keys_data.items()]
                q = '''
                    INSERT INTO eg_cached_data_per_portal(origin_wl_id, key_name, key_value)
                    VALUES($1, $2, $3)
                    ON CONFLICT (origin_wl_id, key_name)
                    DO UPDATE SET key_value=$3;
                    '''
                await connection.executemany(q, db_insert_update_data)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())