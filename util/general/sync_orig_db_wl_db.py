'''
This utility is to sync the original database main tables with their copy whitelabel one.
Its required because oprations table are still pushoing content into the main database,
because their admin tool is still not ported to the new white label architecture.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
from copy import deepcopy
import pickle

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}


def updateDSN(config):
    config['dsn'] = "postgres://%s:%s@%s:%s/%s" % (config['user'], config['pass'],
                                                  config['host'], config['port'], config['database'])

async def main(original_db, target_db, db_commit):
    ############################################################################################################################################
    # PHASE 1
    print('=========================\nPHASE 1\n')
    pg_local_config = deepcopy(PG_CONFIG)
    pg_local_config['database'] = original_db
    updateDSN(pg_local_config)
    pool = await asyncpg.create_pool(pg_local_config['dsn'])

    print('>> original_db:', original_db)

    DS = {
        'eg_exams': None,
        'eg_sections': None,
        'eg_tests': None,
        'eg_test_meta': None,
        'eg_exam_packages': None,
        'eg_examid_package_map': None
    }
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT * FROM eg_exams;"
            res = await connection.fetch(q)
            DS['eg_exams'] = res
            print(' | Dumped eg_exams')

            q = "SELECT * FROM eg_sections;"
            res = await connection.fetch(q)
            DS['eg_sections'] = res
            print(' | Dumped eg_sections')

            q = "SELECT * FROM eg_tests;"
            res = await connection.fetch(q)
            DS['eg_tests'] = res
            print(' | Dumped eg_tests')

            q = "SELECT * FROM eg_test_meta;"
            res = await connection.fetch(q)
            DS['eg_test_meta'] = res
            print(' | Dumped eg_test_meta')

            q = "SELECT * FROM eg_exam_packages;"
            res = await connection.fetch(q)
            DS['eg_exam_packages'] = res
            print(' | Dumped eg_exam_packages')

            q = "SELECT * FROM eg_examid_package_map;"
            res = await connection.fetch(q)
            DS['eg_examid_package_map'] = res
            print(' | Dumped eg_examid_package_map')
    ############################################################################################################################################


    ############################################################################################################################################
    print('\n\n=========================\nPHASE 2\n')
    # PHASE 2
    print('>> target_db:', target_db)
    pg_local_config = deepcopy(PG_CONFIG)
    pg_local_config['database'] = target_db
    updateDSN(pg_local_config)
    pool = await asyncpg.create_pool(pg_local_config['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Update L0 - L4
            async def fix_L0_L4(table_name, level):
                # Check non-existent id at this level
                q = "SELECT ID FROM %s WHERE level=$1;" % table_name
                level_map = {ai['id']:ai for ai in await connection.fetch(q, level)}
                missing_level_rows = [ai for ai in DS[table_name] if (ai['level'] == level and not level_map.get(ai['id']))]
                print(' | Total missing IDS in %s at level %s:' % (table_name, level), len(missing_level_rows))

                if db_commit:
                    # Add the non-existent
                    for level_row in missing_level_rows:
                        if 0 <= level <= 2:
                            q = "INSERT INTO %s(id, exam_name, level, parent_id, popularity) VALUES($1, $2, $3, $4, $5);" % table_name
                            await connection.execute(q, level_row['id'], level_row['exam_name'], level_row['level'], level_row['parent_id'], level_row['popularity'])
                        elif 3 <= level <= 4:
                            q = "INSERT INTO %s(id, section_name, parent_id, exam_id, popularity, level) VALUES($1, $2, $3, $4, $5, $6);" % table_name
                            await connection.execute(q, level_row['id'], level_row['section_name'], level_row['parent_id'], level_row['exam_id'], level_row['popularity'], level_row['level'])
                    print(' # Successfully inserted')
                else:
                    print(' # No insertions, db_commit=False')

            # Update eg_tests, eg_test_meta, eg_exam_packages, eg_examid_package_map
            async def last_tables_fix(table_name):
                q = "SELECT ID FROM %s;" % table_name
                level_map = {ai['id']:ai for ai in await connection.fetch(q)}
                missing_level_rows = [ai for ai in DS[table_name] if not level_map.get(ai['id'])]
                print(' | Total missing IDS in %s:' % table_name, len(missing_level_rows))

                if db_commit:
                    for level_row in missing_level_rows:
                        if table_name == 'eg_tests':
                            q = "INSERT INTO %s(id, test_name, qdata, answer, sect_data, duration, section_id) VALUES($1, $2, $3, $4, $5, $6, $7);" % table_name
                            await connection.execute(q, level_row['id'], level_row['test_name'], level_row['qdata'], level_row['answer'], level_row['sect_data'], level_row['duration'], level_row['section_id'])
                        elif table_name == 'eg_test_meta':
                            q = "INSERT INTO %s(id, test_submitted_count, test_free, pass_applicable, origin_source, popularity, visible) VALUES($1, $2, $3, $4, $5, $6, $7);" % table_name
                            await connection.execute(q, level_row['id'], level_row['test_submitted_count'], level_row['test_free'], level_row['pass_applicable'], level_row['origin_source'], level_row['popularity'], level_row['visible'])
                        elif table_name == 'eg_exam_packages':
                            q = "INSERT INTO %s(id, pack_name, pack_type, description, price, orig_price, validity, visibility, level_applicable, exam_id) VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);" % table_name
                            await connection.execute(q, level_row['id'], level_row['pack_name'], level_row['pack_type'], level_row['description'], level_row['price'], level_row['orig_price'], level_row['validity'], level_row['visibility'], level_row['level_applicable'], level_row['exam_id'])
                        elif table_name == 'eg_examid_package_map':
                            q = "INSERT INTO %s(id, exam_id, package_id) VALUES($1, $2, $3);" % table_name
                            await connection.execute(q, level_row['id'], level_row['exam_id'], level_row['package_id'])

                    print(' # Successfully inserted')
                else:
                    print(' # No insertions, db_commit=False')

            await fix_L0_L4('eg_exams', 0)
            await fix_L0_L4('eg_exams', 1)
            await fix_L0_L4('eg_exams', 2)
            await fix_L0_L4('eg_sections', 3)
            await fix_L0_L4('eg_sections', 4)
            await last_tables_fix('eg_tests')
            await last_tables_fix('eg_test_meta')
            await last_tables_fix('eg_exam_packages')
            await last_tables_fix('eg_examid_package_map')

    ############################################################################################################################################


if __name__ == '__main__':
    q = "DELETE FROM eg_test_meta WHERE ID "
    original_db = 'edugorilla_db'
    target_db = 'edugorilla_db_wl_test'
    #original_db = 'edugorilla_db_3'
    #target_db = 'edugorilla_db'

    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(original_db, target_db, db_commit=True))