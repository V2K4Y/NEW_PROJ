import asyncio, asyncpg
from uuid import uuid4
from tornado.web import escape
import dotenv, os

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    target_l5_ids = []
    sec_name_to_enable_optional_que_feature = None
    mx_que_attempt = 40     # Total number of optional questions in target section

    if not target_l5_ids:
        print('Please add atleast 1 L5 id')
        return

    print('Fetching data from DB')
    async with pool.acquire() as connection:
        q = '''
            SELECT L5.ID, L5.qdata, L5.sect_data
            FROM eg_tests AS L5
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            WHERE L5.ID = ANY($1::INT[]);
            '''
        db_result_l5_data = await connection.fetch(q, target_l5_ids)

    if not db_result_l5_data:
        print('Invalid L5 ids')
        return

    l5_data_list_to_update_into_db = list()
    for l5_data in db_result_l5_data:
        qdata = escape.json_decode(l5_data['qdata'])
        sect_data = escape.json_decode(l5_data['sect_data'])

        print('Checking the section in ', l5_data['id'])
        section_updated = False
        for sec in qdata['sec_details']:
            # Checking section name
            if sec_name_to_enable_optional_que_feature is not None and not any(sec_name_to_enable_optional_que_feature.lower() in sec_name.lower() for sec_name in list(sec['sec_name'].values())):
                continue
            
            if len(sect_data[sec['sec_id']]['slug_pos']) > 1:
                print("There are multiple +ve marks available so we can't enable this feature.")
                return
            section_updated = True

            sec['mx_que_attempt'] = mx_que_attempt
            sect_data[sec['sec_id']]['mx_que_attempt'] = mx_que_attempt
            sect_data[sec['sec_id']]['max_marks'] = mx_que_attempt * sect_data[sec['sec_id']]['slug_pos'][0]

        if section_updated:
            l5_data_list_to_update_into_db.append(
                [escape.json_encode(qdata), escape.json_encode(sect_data), l5_data['id']]
            )

    if l5_data_list_to_update_into_db:
        print('Updating Data into DB')
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    UPDATE eg_tests
                    SET qdata = $1, sect_data = $2
                    WHERE ID = $3;
                    '''
                await connection.executemany(q, l5_data_list_to_update_into_db)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())