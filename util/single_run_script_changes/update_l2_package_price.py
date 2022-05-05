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
    origin_wl_id = 1
    l0_id_pckg_validity_and_price_mapping = {517: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},518: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]},519: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]},520: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]},521: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},522: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]},523: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},524: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]},525: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},526: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]},527: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},528: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]},530: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},531: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},532: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]},533: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},534: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},535: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]},541: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]},742: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},939: {30: [279,199], 90: [479,299], 180: [719,399], 365: [1169,599]},1096: {30: [319,229], 90: [558,349], 180: [809,449], 365: [1299,666]}}
    l0_ids = list(l0_id_pckg_validity_and_price_mapping.keys())
    level_applicable = 2
    validity = [30,90,180,365]
    pack_type = 'PT_4'
    
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    print(">> Collecting packages related to L0 id: %s" % l0_ids)
    async with pool.acquire() as connection:
        q = '''
            SELECT L0.ID AS l0_id, EEP.validity::INTEGER, ARRAY_AGG(DISTINCT EEP.id) AS pack_ids
            FROM eg_exams AS L2
            INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
            INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
            INNER JOIN eg_sections as L3 ON L3.exam_id = L2.ID
            INNER JOIN eg_l3_id_package_map AS EPM ON EPM.l3_id = L3.ID
            INNER JOIN eg_exam_packages AS EEP ON EEP.ID = EPM.package_id
            INNER JOIN eg_%s_exam_package_wl_client AS EPWC ON EPWC.ID = EEP.ID
            WHERE L0.ID = ANY($1::INT[]) AND EEP.level_applicable = $2 AND EEP.validity = ANY($3::INT[]) AND EEP.pack_type = $4
            GROUP BY l0_id, L0.exam_name, EEP.validity;
            ''' % origin_wl_id
        db_result_package_ids = await connection.fetch(q, l0_ids, level_applicable, validity, pack_type)

    print(">> Creating DS to update the date into database")
    updated_pack_data = [
        [*l0_id_pckg_validity_and_price_mapping[_['l0_id']][_['validity']], _['pack_ids']]
        for _ in db_result_package_ids
    ]

    print(">> Updating date into database")
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_%s_exam_package_wl_client
                SET pack_orig_price = $1, pack_curr_price = $2
                WHERE ID = ANY($3::INT[]);
                ''' % origin_wl_id
            await connection.executemany(q, updated_pack_data)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())