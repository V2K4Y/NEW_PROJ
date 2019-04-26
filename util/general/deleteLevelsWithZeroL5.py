from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio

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


async def crossCheck(connection, empty_l3s_id=None, empty_l4s_id=None):
    if empty_l3s_id is not None:
        q = "SELECT ID FROM eg_sections WHERE parent_id = ANY($1::int[]) AND level=4;"
        res = await connection.fetch(q, empty_l3s_id)
        if not await crossCheck(connection, None, [_['id'] for _ in res]):
            print("@@ ERROR: L3s are not empty")
        else:
            print(">> No L5s exist among the %s L3s submitted" % len(empty_l3s_id))

    if empty_l4s_id is not None:
        q = "SELECT * FROM eg_tests WHERE section_id = ANY($1::int[]);"
        res = await connection.fetch(q, empty_l4s_id)
        if res:
            print("@@ ERROR: %s tests exist among the %s L4s submitted" % (len(res), len(empty_l4s_id)))
            raise Exception
        else:
            print(">> No L5s exist among the %s L4s submitted" % len(empty_l4s_id))
            return True

async def main(db_commit=False):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Find L3s with 0 L5
            empty_l3s_id = []
            empty_l3s_location = []
            q = '''
                SELECT L3.ID AS l3_id, COUNT(L5.ID) AS total_l5
                FROM eg_sections AS L3
                LEFT JOIN eg_sections AS L4 ON L4.parent_id = L3.id
                LEFT JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                WHERE L4.level=4
                GROUP BY(L3.ID) ORDER BY L3.ID
                '''
            results = await connection.fetch(q)
            for res in results:
                if res['total_l5'] > 0:
                    continue
                empty_l3s_id.append(res['l3_id'])
                q = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name
                    FROM eg_sections AS L3
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE L3.ID=$1;
                    '''
                location = await connection.fetchrow(q, res['l3_id'])
                if location:
                    msg = '>> L3: %s --> %s --> %s --> %s' % (location['l0_name'], location['l1_name'], location['l2_name'], location['l3_name'])
                    empty_l3s_location.append(msg)
            with open('l3s_with_0_l5s.txt' ,'w', encoding='utf-8') as f:
                f.write('\n'.join(empty_l3s_location))
            await crossCheck(connection, empty_l3s_id)

            # Find L4s with 0 L5
            empty_l4s_id = []
            empty_l4s_location = []
            q = '''
                SELECT L4.ID AS l4_id, COUNT(L5.ID) AS total_l5
                FROM eg_sections AS L4
                LEFT JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                WHERE L4.level=4
                GROUP BY(L4.ID) ORDER BY L4.ID
                '''
            results = await connection.fetch(q)
            for res in results:
                if res['total_l5'] > 0:
                    continue
                empty_l4s_id.append(res['l4_id'])
                q = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name, L4.section_name AS l4_name
                    FROM eg_sections AS L4
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE L4.ID=$1;
                    '''
                location = await connection.fetchrow(q, res['l4_id'])
                if location:
                    msg = '>> L4: %s --> %s --> %s --> %s --> %s' % (location['l0_name'], location['l1_name'], location['l2_name'], location['l3_name'], location['l4_name'])
                    empty_l4s_location.append(msg)

            with open('l4s_with_0_l5s.txt' ,'w', encoding='utf-8') as f:
                f.write('\n'.join(empty_l4s_location))

            await crossCheck(connection, empty_l4s_id=empty_l4s_id)

            # Cross-check will raise Exception above this point if L5's count are non-zero
            wl_clients = await connection.fetch("SELECT ID FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                # Delete from local tables
                print('>> Deleteing from client:', wlc['id'])
                q = "DELETE FROM eg_%s_section_subscription WHERE ID = ANY($1::int[]) AND level=3;" % wlc['id']
                await connection.execute(q, empty_l3s_id)
                q = "DELETE FROM eg_%s_section_subscription WHERE ID = ANY($1::int[]) AND level=4;" % wlc['id']
                await connection.execute(q, empty_l4s_id)

            # Delete from global tables
            if db_commit:
                q = "DELETE FROM eg_sections WHERE ID = ANY($1::int[]) AND level=4;"
                await connection.execute(q, empty_l4s_id)
                q = "DELETE FROM eg_l3_id_package_map WHERE l3_id = ANY($1::int[]);"
                await connection.execute(q, empty_l3s_id)
                q = "DELETE FROM eg_examid_package_map_theoretical WHERE section_id = ANY($1::int[]);"
                await connection.execute(q, empty_l3s_id)
                q = "DELETE FROM eg_sections WHERE ID = ANY($1::int[]) AND level=3;"
                await connection.execute(q, empty_l3s_id)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))