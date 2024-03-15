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

async def main():
    l5_ids = [119445, 119744, 119446, 119447, 119449, 119448, 119753, 119452, 119451, 119450, 119444, 160093, 119442, 119441, 119440, 119439, 119438, 119437, 119436, 119435, 119743, 119745, 119756, 119750, 119751, 119752, 119754, 119755]
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = "SELECT ID, qdata, answer FROM eg_tests WHERE ID = ANY($1::INT[]);"
        test_data = await connection.fetch(q, l5_ids)

    data_to_update_in_db = []
    l5_ids_to_update_in_db = []
    backup_all_data = dict()
    for data in test_data:
        l5_id = data['id']
        is_data_updated = False

        qdata = escape.json_decode(data['qdata'])
        answer = escape.json_decode(data['answer'])
        backup_all_data[l5_id] = [data['qdata'], data['answer']]

        for sec_node in qdata['sec_details']:
            sec_id = sec_node['sec_id']

            for que_node in sec_node['sec_questions']:
                qid = que_node['qid']
                qtmpl = que_node['qtmpl']

                if qtmpl not in [1, 2]:
                    continue

                for lang_code in que_node['que']:
                    q_option = que_node['que'][lang_code]['q_option']
                    if len(q_option) != 5:
                        continue

                    answer_data = answer[sec_id][qid][lang_code][0]
                    if qtmpl == 1:
                        if answer_data[4] == 1:
                            q_option.pop(-2)
                            answer_data.pop(-2)
                        else:
                            q_option.pop(-1)
                            answer_data.pop(-1)
                    else:
                        remove_index = q_option.index(0)
                        q_option.pop(remove_index)
                        answer_data.pop(remove_index)
                    is_data_updated = True

        if is_data_updated:
            data_to_update_in_db.append([escape.json_encode(qdata), escape.json_encode(answer), l5_id])
            l5_ids_to_update_in_db.append(l5_id)
        print("Data prepared for test id: %s" % l5_id)

    backup_all_data = escape.json_encode(backup_all_data)
    with open("backup_data.json", "w") as json_file:
        json_file.write(backup_all_data)

    print("Inserting data into DB.....")
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_tests SET qdata = $1, answer = $2 WHERE ID = $3;
                '''
            await connection.executemany(q, data_to_update_in_db)
            q = '''
                UPDATE eg_test_meta SET last_updated = NOW() WHERE ID = ANY($1::INT[]);
                '''
            await connection.execute(q, l5_ids_to_update_in_db)
    print("Data is inserted successfully into DB!")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())