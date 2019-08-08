import os, time, csv
import asyncpg, asyncio
from dotenv import load_dotenv
from tornado.web import escape
from collections import OrderedDict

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    def checkIfTestIsMockTest(l3, l4, l5):
        if 'mock' in l3.lower():
            return True
        elif 'mock' in l4.lower():
            return True
        elif 'mock' in l5.lower():
            return True

    async with pool.acquire() as connection:
        q = '''
            SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name, L4.section_name AS L4_name, L4.ID as l4_id
            FROM eg_exams AS L0
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
            INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
            WHERE L4.level=4 AND L4.origin_wl_id=1
            ORDER BY L0.popularity, L0.exam_name, L1.exam_name, L2.exam_name, L3.section_name, L4.section_name;
            '''
        results = await connection.fetch(q)

        ditsribution_ds = OrderedDict()
        N, last_update = len(results), 0          # Progress related variables

        for curr_idx, res in enumerate(results):
            if time.time() - last_update > 2:
                print("Progress:", round(curr_idx/N*100, 2), end="\r")
                last_update = time.time()
            l0, l1, l2, l3, l4 = res['l0_name'], res['l1_name'], res['l2_name'], res['l3_name'], res['l4_name']

            # Get the count of questions in this L4
            q = '''
                SELECT ET.test_name, ET.sect_data, ETM.lang_supported
                FROM eg_tests AS ET
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                WHERE ET.section_id=$1 AND ETM.origin_wl_id=1;
                '''
            l5s_data = await connection.fetch(q, res['l4_id'])
            mono_lang_q_count, all_lang_q_count, mock_test_q_count, mock_test_paper_count = 0, 0, 0, 0
            for l5d in l5s_data:
                sect_data = escape.json_decode(l5d['sect_data'])
                if checkIfTestIsMockTest(l3, l4, l5d['test_name']):
                    mock_test_paper_count += 1
                for val in sect_data.values():
                    mono_lang_q_count += val['q_count']
                    all_lang_q_count += val['q_count']*len(escape.json_decode(l5d['lang_supported']))
                    if checkIfTestIsMockTest(l3, l4, l5d['test_name']):
                        mock_test_q_count += val['q_count']

            # Store the hierarchy in ordered DS
            if l0 not in ditsribution_ds:
                ditsribution_ds[l0] = OrderedDict()
            if l1 not in ditsribution_ds[l0]:
                ditsribution_ds[l0][l1] = OrderedDict()
            if l2 not in ditsribution_ds[l0][l1]:
                ditsribution_ds[l0][l1][l2] = OrderedDict()
            if l3 not in ditsribution_ds[l0][l1][l2]:
                ditsribution_ds[l0][l1][l2][l3] = OrderedDict()
            ditsribution_ds[l0][l1][l2][l3][l4] = {
                'test_papers': len(l5s_data),
                'mono_lang_q_count': mono_lang_q_count,
                'all_lang_q_count': all_lang_q_count
                }

    # Generate Data for CSV
    csv_data_rows = []
    for L0, L1s in ditsribution_ds.items():
        for L1, L2s in L1s.items():
            for L2, L3s in L2s.items():
                for L3, L4s in L3s.items():
                    for L4, data in L4s.items():
                        csv_temp_row = dict()
                        csv_temp_row['l0_name'] = L0
                        csv_temp_row['l1_name'] = L1
                        csv_temp_row['l2_name'] = L2
                        csv_temp_row['l3_name'] = L3
                        csv_temp_row['l4_name'] = L4
                        csv_temp_row['test_papers'] = data['test_papers']
                        csv_temp_row['mono_lang_q_count'] = data['mono_lang_q_count']
                        csv_temp_row['all_lang_q_count'] = data['all_lang_q_count']
                        csv_data_rows.append(csv_temp_row)

    with open('que_distribution.csv', 'w') as f:
        fieldnames = ["l0_name", "l1_name", "l2_name", "l3_name", "l4_name", "test_papers", "mono_lang_q_count", "all_lang_q_count"]
        writer = csv.DictWriter(f, fieldnames, lineterminator='\n')
        writer.writeheader()
        writer.writerows(csv_data_rows)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())