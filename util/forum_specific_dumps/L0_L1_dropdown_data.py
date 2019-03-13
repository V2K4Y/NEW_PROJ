from dotenv import load_dotenv
from os import getenv, mkdir
from os.path import dirname, join, exists
import asyncpg, asyncio
import json
from collections import OrderedDict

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

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT L0.ID AS l0_id, L0.exam_name as l0_name, L1.ID AS l1_id, L1.exam_name AS l1_name,
                       L2.ID AS l2_id, L2.exam_name AS l2_name, L3.ID AS l3_id, L3.section_name AS l3_name,
                       L4.ID AS l4_id, L4.section_name AS l4_name,
                       L3.origin_wl_id AS l3_origin_wl_id, L4.origin_wl_id AS l4_origin_wl_id
                FROM eg_exams AS L0
                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                LEFT JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                LEFT JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                LEFT JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                WHERE L0.level=0
                ORDER BY L0.popularity, L1.popularity, L2.popularity, L3.popularity, L4.popularity;
                '''
            results = await connection.fetch(q)

    insight = OrderedDict()
    for res in results:
        if res['l3_origin_wl_id'] and res['l3_origin_wl_id'] != 1:
            continue
        if res['l4_origin_wl_id'] and res['l4_origin_wl_id'] != 1:
            continue
        l0_id, l1_id, l2_id, l3_id, l4_id = res['l0_id'], res['l1_id'], res['l2_id'], res['l3_id'], res['l4_id']
        # id check can be skipped due to inner join
        if l0_id not in insight:
            insight[l0_id] = OrderedDict((
                    ('name', res['l0_name']),
                    ('level', 0),
                    ('id', l0_id),
                    ('descendents', OrderedDict())
            ))
        if l1_id not in insight[l0_id]['descendents']:
            insight[l0_id]['descendents'][l1_id] = OrderedDict((
                ('name', res['l1_name']),
                ('level', 1),
                ('id', l1_id),
                ('descendents', OrderedDict())
            ))
        # id should be checked due to left join
        if l2_id:
            bucket = insight[l0_id]['descendents'][l1_id]['descendents']
            if l2_id not in bucket:
                bucket[l2_id] = OrderedDict((
                    ('name', res['l2_name']),
                    ('level', 2),
                    ('id', l2_id),
                    ('descendents', OrderedDict())
                ))
        if l3_id:
            bucket = insight[l0_id]['descendents'][l1_id]['descendents'][l2_id]['descendents']
            if l3_id not in bucket:
                bucket[l3_id] = OrderedDict((
                    ('name', res['l3_name']),
                    ('level', 3),
                    ('id', l3_id),
                    ('descendents', [])
                ))
        if l4_id:
            bucket = insight[l0_id]['descendents'][l1_id]['descendents'][l2_id]['descendents'][l3_id]['descendents']
            bucket.append({
                'name': res['l4_name'],
                'level': 4,
                'id': l4_id,
            })

    # Normalize L0
    dump_data = list(insight.values())
    # Normalize L1
    for L0 in dump_data:
        L0['descendents'] = list(L0['descendents'].values())
    # Normalize L2
    for L0 in dump_data:
        for L1 in L0['descendents']:
            L1['descendents'] = list(L1['descendents'].values())
    # Normalize L3
    for L0 in dump_data:
        for L1 in L0['descendents']:
            for L2 in L1['descendents']:
                L2['descendents'] = list(L2['descendents'].values())

    with open('L0_L1_dump.json', 'w', encoding='utf-8') as f:
        f.write(json.dumps(dump_data))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())