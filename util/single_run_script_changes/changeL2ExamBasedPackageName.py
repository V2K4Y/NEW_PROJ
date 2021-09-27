import os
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients;"
        wl_clients = await connection.fetch(q)

        q = '''
            SELECT DISTINCT ON (EP.ID) EP.ID AS ID, L2.exam_name AS exam_name, EP.pack_name AS pack_name
            FROM eg_l3_id_package_map AS EPM
            INNER JOIN eg_exam_packages AS EP ON EP.ID=EPM.package_id
            INNER JOIN eg_sections AS L3 ON L3.ID = EPM.l3_id
            INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
            WHERE EP.pack_type = 'PT_4'
            '''
        l2_exam_name_with_pack_id_list = [[_['id'], _['exam_name'], _['pack_name']] for _ in await connection.fetch(q)]

    for client in wl_clients:
        print("Updating for : %s" % client['domain'])
        batch_size = 500
        for st_idx in range(0, len(l2_exam_name_with_pack_id_list), batch_size):
            curr_batch_l2_exam_name_with_pack_id_list = l2_exam_name_with_pack_id_list[st_idx : st_idx + batch_size]
            async with pool.acquire() as connection:
                async with connection.transaction():
                    if client['id'] == 1:
                        q = '''
                            UPDATE eg_exam_packages
                            SET pack_name = $2
                            WHERE ID = $1 AND pack_name = $3;
                            '''
                        await connection.executemany(q, curr_batch_l2_exam_name_with_pack_id_list)

                    q = '''
                        UPDATE eg_%s_exam_package_wl_client
                        SET pack_name = $2
                        WHERE ID = $1 AND pack_name = $3;
                        ''' % client['id']
                    await connection.executemany(q, curr_batch_l2_exam_name_with_pack_id_list)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())