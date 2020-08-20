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
    ORIGIN_WL_ID = 139
    L0_ID = 535
    TYPE_1_L1_IDS = [303, 315]
    TYPE_2_L1_IDS = [223, 1261, 1293, 563]
    
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    print(">> Collecting packages related to L0 id: %s" % L0_ID)
    async with pool.acquire() as connection:
        q = '''
            SELECT L1.ID AS l1_id, EP.ID AS pack_id, EP.validity::INTEGER
            FROM eg_exam_packages AS EP
            INNER JOIN eg_%s_exam_package_wl_client AS EPWC ON EPWC.ID=EP.ID
            INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id=EP.ID
            INNER JOIN eg_exams AS L2 ON L2.ID=EPMT.exam_id
            INNER JOIN eg_exams AS L1 ON L1.ID=L2.parent_id
            WHERE EP.pack_type='PT_4' AND L1.parent_id=$1;
            ''' % ORIGIN_WL_ID
        packages = await connection.fetch(q, L0_ID)

    # If there is no package available then return
    if len(packages) == 0:
        print(">> No package available")
        return

    updated_pack_data = list()
    for pack in packages:
        if pack['l1_id'] in TYPE_1_L1_IDS:
            if pack['validity'] == 30:
                current_price = 129
            elif pack['validity'] == 90:
                current_price = 249
            elif pack['validity'] == 365:
                current_price = 449
        
        elif pack['l1_id'] in TYPE_2_L1_IDS:
            if pack['validity'] == 30:
                current_price = 99
            elif pack['validity'] == 90:
                current_price = 199
            elif pack['validity'] == 365:
                current_price = 399
        
        else:
            continue
        
        original_price = current_price * 2
        updated_pack_data.append([current_price, original_price, pack['pack_id']])

    print(">> Updating package data")
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_%s_exam_package_wl_client AS A
                SET
                    pack_curr_price=B.pack_curr_price,
                    pack_orig_price=B.pack_orig_price
                FROM (VALUES ($1::NUMERIC, $2::NUMERIC, $3::INTEGER)) AS B (pack_curr_price, pack_orig_price, pack_id)
                WHERE B.pack_id=A.ID;
                '''  % ORIGIN_WL_ID
            await connection.executemany(q, updated_pack_data)
    print(">> Updated")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())