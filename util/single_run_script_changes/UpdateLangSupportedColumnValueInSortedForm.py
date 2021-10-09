import os
import asyncio
import asyncpg
from dotenv import load_dotenv
from tornado import escape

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
    L5_ids = [61892, 61891, 61893, 12045, 26028, 12042, 26034, 25975, 10602, 11994, 10608, 10644, 12040, 10633, 12600, 26449, 10646, 26447, 10607, 11997, 11999, 12049, 12010, 12013, 12007, 11995, 12032, 12024, 12005, 12047, 12363, 12365, 12044, 25974, 26033, 25976, 25980, 25981, 26030, 26031, 26035, 26036, 26037, 26029, 26032, 25979, 25973, 10603, 10606, 10638, 10611, 10614, 10612, 10613, 10618, 10604, 10620, 10621, 10622, 10623, 10624, 10625, 10628, 10629, 10630, 10605, 10610, 10619, 10626, 10631, 10632, 10609, 10615, 10627, 10637, 10634, 10617, 10616, 10636, 10641, 10640, 10647, 10639, 10645, 10642, 10643, 12002, 12035, 11996, 12029, 12360, 12379, 12369, 12373, 12602, 12598, 12601, 12597, 12965, 12966, 12967, 12968, 12969, 12970, 12971, 12972, 12973, 12964, 10601, 22517, 22518, 22523, 22516, 22519, 22520, 22522, 22521, 22515, 22514, 25964, 25965, 25966, 25967, 25968, 25969, 25970, 25971, 25962, 25963, 26009, 25982, 25983, 25984, 25985, 25986, 25987, 25988, 25989, 25990, 25991, 26010, 26011, 26012, 26013, 26014, 26015, 26016, 26017, 26018, 26019, 26020, 26021, 26022, 26023, 26024, 26025, 26026, 26027, 25977, 25978, 26008, 26455, 26454, 26453, 26456, 26458, 26459, 26460, 26461, 26462, 26463, 26464, 26465, 26466, 26467, 26468, 26469, 26470, 26471, 26472, 26473, 26474, 26475, 26476, 26477, 26450, 26452, 26448, 26451, 25972, 10635, 60294, 60672, 60293, 60314, 60316, 60664, 60315, 60665, 60666]
    
    if not L5_ids:
        print('Please enter L5-Id')
        return

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = "SELECT ID, lang_supported FROM eg_test_meta WHERE ID = ANY($1::INT[]) ORDER BY ID ASC;"
        db_result_l5_data = await connection.fetch(q, L5_ids)

    if not db_result_l5_data:
        print('Invalid L5-Ids')
        return

    print(">> Generating DS to update lang_supported in table")

    l5_id_and_lang_supported_list_to_update = list()
    for row in db_result_l5_data:
        lang_supported = escape.json_decode(row['lang_supported']) if row['lang_supported'] else list()
        lang_supported.sort()
        lang_supported = escape.json_encode(lang_supported)
        l5_id_and_lang_supported_list_to_update.append([lang_supported, row['id']])

    print(">> Updating lang_supported in table")

    batch_size = 100
    for index in range(0, len(l5_id_and_lang_supported_list_to_update), batch_size):
        curr_batch_l5_id_and_lang_supported_list_to_update = l5_id_and_lang_supported_list_to_update[index: index + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    UPDATE eg_test_meta
                    SET lang_supported = $1
                    WHERE ID = $2;
                    '''
                await connection.executemany(q, curr_batch_l5_id_and_lang_supported_list_to_update)

    print(">>> Updated lang_supported")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
