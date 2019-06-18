import os, time, csv
import asyncpg, asyncio
from dotenv import load_dotenv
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def listL2Exams():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name
                FROM eg_exams AS L0
                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                ORDER BY L0.exam_name, L1.exam_name, L2.exam_name;
                '''
            results = await connection.fetch(q)

    data_rows = [["l0_name", "l1_name", "l2_name"]]
    for res in results:
        data_rows.append([res['l0_name'], res['l1_name'], res['l2_name']])

    with open('exams.csv', 'w') as f:
        writer = csv.writer(f)
        writer.writerows(data_rows)


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name, L4.section_name AS L4_name, L4.ID as l4_id
                FROM eg_exams AS L0
                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                WHERE L4.level=4 AND L4.origin_wl_id=1
                ORDER BY L0.exam_name, L1.exam_name, L2.exam_name, L3.section_name, L4.section_name;
                '''
            results = await connection.fetch(q)
            data, N, last_update = [], len(results), 0
            for curr_idx, res in enumerate(results):
                if time.time() - last_update > 2:
                    print("Progress:", round(curr_idx/N*100, 2), end="\r")
                    last_update = time.time()
                l0, l1, l2, l3, l4 = res['l0_name'], res['l1_name'], res['l2_name'], res['l3_name'], res['l4_name']

                # Get the count of questions in this L4
                q = "SELECT sect_data FROM eg_tests WHERE section_id=$1;"
                l5s_data = await connection.fetch(q, res['l4_id'])
                q_count = 0
                for l5d in l5s_data:
                    sect_data = escape.json_decode(l5d['sect_data'])
                    for val in sect_data.values():
                        q_count += val['q_count']

                # Update in dictionary
                data.append([l0, l1, l2, l3, l4, q_count])

    with open('que_distribution.csv', 'w') as f:
        writer = csv.writer(f)
        writer.writerow(["l0_name", "l1_name", "l2_name", "l3_name", "l4_name", "que_count"])
        writer.writerows(data)


def seo_transform(x):
    # Keeping only alphabets, numbers and space
    t1 = ''.join([i for i in x if i.isalnum() or i == ' ' or i == '/'])
    # Remove consecutive space
    t2 = ' '.join(t1.split())
    # (Converting space and '/' to '-') and (Converting overall to lowercase)
    t3 = t2.replace(' ', '-').replace('/', '-').lower()
    return t3

def seo_transform_2(x):
    # These separators will be skipped with '-'
    allowed_separators = [' ', '/']
    t1 = [i for i in x if i.isalnum() or i in allowed_separators]
    '''
    At this point only 2 kinds of characters remain: aplhanumeric & allowed_separators
    Make the following changes:
        1. Replace allowed_separators with '-' and make sure they are not consecutive
        2. Convert aplhanumeric to lowercase
    '''
    t2 = []
    for char in t1:
        if char in allowed_separators:
            if t2 and t2[-1] != '-':
                t2.append('-')
        else:
            t2.append(char.lower())
    return ''.join(t2)

def seo_transform_3(x):
    # These separators will be skipped with '-'
    allowed_separators = [' ', '/']
    t1 = ''.join([i for i in x if i.isalnum() or i in allowed_separators])
    '''
    At this point only 2 kinds of characters remain: aplhanumeric & allowed_separators
    Make the following changes:
        1. Replace allowed_separators with "seo_separator_symbol"
        2. Remove consecutive "seo_separator_symbol" that can occur if multipe "allowed_separators" were there
        2. Convert everythin to lowercase
    '''
    seo_separator_symbol = '-'
    # STEP 1
    for sep in allowed_separators:
        t1 = t1.replace(sep, seo_separator_symbol)
    # STEP 2
    t2 = t1.replace(seo_separator_symbol*2, seo_separator_symbol)
    # STEP 3
    return t2.lower()

    # for char in t1:
    #     if char in allowed_separators:
    #         if t2 and t2[-1] != '-':
    #             t2.append('-')
    #     else:
    #         t2.append(char.lower())
    # return ''.join(t2)

def time_it(func, data_points):
    t0 = time.time()
    for dp in data_points:
        func(dp)
    t1 = time.time()
    print("Time taken:", round(t1-t0, 2))

def seoCheck():
    a = "JEE (Main / Advanced)"
    data_points = [a] * 100000
    if 0:
        print(a, '-->', seo_transform(a))
        print(a, '-->', seo_transform_2(a))
    else:
        time_it(seo_transform, data_points)
        time_it(seo_transform_2, data_points)
        time_it(seo_transform_3, data_points)

if __name__ == '__main__':
    if 0:
        loop = asyncio.get_event_loop()
        loop.run_until_complete(listL2Exams())
    else:
        seoCheck()