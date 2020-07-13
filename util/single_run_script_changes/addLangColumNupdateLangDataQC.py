import os, json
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)

    async with pool.acquire() as connection:
        async with connection.transaction():
            for wlc in wl_clients:
                q = "ALTER TABLE eg_%s_question_quality_check_tracking ADD COLUMN lang_code VARCHAR(2);" % wlc['id'] 
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_question_quality_check_tracking DROP CONSTRAINT eg_%s_question_quality_check_tracking_test_id_sec_id_q_id_key;" % (wlc['id'], wlc['id'])
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_question_quality_check_tracking ADD UNIQUE (test_id, sec_id, q_id, lang_code);" % wlc['id']
                await connection.execute(q)
                print(">> Table altered for: %s" % wlc['domain'])

    for wlc in wl_clients:
        print(">> Update existing data for: %s" % wlc['domain'])
        qc_ids_1st_lang_n_eng = []
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT QQCT.ID AS qc_id, ETM.lang_supported
                    FROM eg_%s_question_quality_check_tracking AS QQCT
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=QQCT.test_id
                    ''' % wlc['id']
                result = await connection.fetch(q)
                
                batch_size = 1000
                for res_idx in range(0, len(result), batch_size):
                    curr_batch_result = result[res_idx : res_idx + batch_size]
                    qc_list_for_update = []
                    for res in curr_batch_result:
                        lang_code  = "1"
                        lang_supported = json.loads(res['lang_supported'])
                        if len(lang_supported) == 1:
                            lang_code = lang_supported[0]
                        else:
                            if lang_supported[0] != "1":
                                qc_ids_1st_lang_n_eng.append(res['qc_id'])
                                continue
                        qc_list_for_update.append([lang_code, res['qc_id']])
                    # Update the the lang_code
                    q = 'UPDATE eg_%s_question_quality_check_tracking SET lang_code=$1 WHERE ID=$2;' % wlc['id']
                    await connection.executemany(q, qc_list_for_update)

                if len(qc_ids_1st_lang_n_eng) == 0:
                    q = 'ALTER TABLE eg_%s_question_quality_check_tracking ALTER COLUMN lang_code SET NOT NULL;' % wlc['id']
                    await connection.execute(q)
                else:
                    with open('%s.json' % wlc['domain'], 'w', encoding='utf-8') as f:
                        f.write(json.dumps(qc_ids_1st_lang_n_eng))
                    print(">> Can't add not null constrain: %s" % wlc['domain'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())