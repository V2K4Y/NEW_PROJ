import os, json, csv
from dotenv import load_dotenv
import asyncpg, asyncio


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

async def main():
    '''
    Get tag data from eg_tests table, and save it in a csv file.
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = 'SELECT ID FROM eg_tests;'
        test_ids = await connection.fetch(q)

        tags_list = []
        batch_size = 1000
        for rt_idx in range(0, len(test_ids), batch_size):
            print("Progress %:", round(rt_idx*100/len(test_ids), 2), end='\r')
            curr_batch_test_ids = [x['id'] for x in test_ids[rt_idx : rt_idx + batch_size]]

            q = 'SELECT ID, qdata FROM eg_tests WHERE ID=ANY($1::INT[]);'
            db_result_test_data = await connection.fetch(q, curr_batch_test_ids)

            for l5_node in db_result_test_data:
                qdata = json.loads(l5_node['qdata'])
                for sec_node in qdata['sec_details']:
                    used_topic_ids = {_['qt_id'] for _ in sec_node['sec_questions'] if _.get('qt_id')}
                    if 'sec_topic' in sec_node:
                        if isinstance(sec_node['sec_topic'], list):
                            print(sec_node['sec_topic'])
                            continue
                        for tag_id, tag_name in sec_node['sec_topic'].items():
                            tags_list.append(
                                [
                                    l5_node['id'],
                                    sec_node['sec_id'],
                                    tag_id,
                                    tag_name,
                                    tag_id in used_topic_ids
                                ]
                            )

    tags_list = sorted(tags_list, key=lambda x: x[3])
    tags_list.insert(0, ["L5 ID", "Sec ID", "Tag ID", "Tag Name", "Is Used in Current Test"])
    with open("tags_list.csv", "w", encoding='utf-8') as f:
        wr = csv.writer(f)
        wr.writerows(tags_list)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
