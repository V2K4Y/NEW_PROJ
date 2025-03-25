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
    L3_ids_list = [97161, 97129, 97179, 97151, 97155, 97177, 97136, 97207, 97183]
    client_id = 3184
    tests_copied = False
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            print(">> Deleting data from eg_l3_id_package_map table.")
            q = "DELETE FROM eg_l3_id_package_map WHERE l3_id = ANY($1::INT[]);"
            await connection.execute(q, L3_ids_list)

            print(">> Deleting data from eg_l3_tag_name_mapping table.")
            q = "DELETE FROM eg_l3_tag_name_mapping WHERE l3_id = ANY($1::INT[]);"
            await connection.execute(q, L3_ids_list)

            print(">> Deleting data from eg_%s_section_subscription table." % client_id)
            q = '''
                DELETE FROM eg_%s_section_subscription WHERE ID = ANY (
                    SELECT ID FROM eg_sections WHERE parent_id = ANY($1::INT[])
                );
                ''' % client_id
            await connection.execute(q, L3_ids_list)

            q = "DELETE FROM eg_%s_section_subscription WHERE ID = ANY ($1::INT[]);" % client_id
            await connection.execute(q, L3_ids_list)

            if tests_copied:
                print(">> Deleting data from eg_test_meta table.")
                q = '''
                    DELETE FROM eg_test_meta WHERE ID IN (
                        SELECT ID FROM eg_tests WHERE section_id IN (SELECT ID FROM eg_sections WHERE parent_id = ANY($1::INT[]))
                    );
                    '''
                await connection.execute(q, L3_ids_list)

                print(">> Deleting data from eg_tests table.")
                q = "DELETE FROM eg_tests WHERE section_id IN (SELECT ID FROM eg_sections WHERE parent_id = ANY($1::INT[]));"
                await connection.execute(q, L3_ids_list)

            print(">> Deleting data from eg_sections table.")
            q = "DELETE FROM eg_sections WHERE parent_id = ANY($1::INT[]);"
            await connection.execute(q, L3_ids_list)

            print(">> Deleting data from eg_sections table.")
            q = "DELETE FROM eg_sections WHERE ID = ANY($1::INT[]);"
            await connection.execute(q, L3_ids_list)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
