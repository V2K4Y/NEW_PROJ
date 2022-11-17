import os, dotenv
import asyncpg, asyncio


dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

BACKUP_DB_USER = 'edugorilla_user'
BACKUP_DB_PASS = None
BACKUP_DB_HOST = None
BACKUP_DB_NAME = 'edugorilla_db_wl_test'
BACKUP_DB_PORT = 5432


BACKUP_DB_PG_CONFIG = {
    'user': BACKUP_DB_USER,
    'pass': BACKUP_DB_PASS,
    'host': BACKUP_DB_HOST,
    'database': BACKUP_DB_NAME,
    'port': BACKUP_DB_PORT
}
BACKUP_DB_PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (BACKUP_DB_PG_CONFIG['user'], BACKUP_DB_PG_CONFIG['pass'],BACKUP_DB_PG_CONFIG['host'], BACKUP_DB_PG_CONFIG['port'], BACKUP_DB_PG_CONFIG['database'])


async def main(): 
    if None in [BACKUP_DB_PASS, BACKUP_DB_HOST, BACKUP_DB_NAME]:
        print('Backup DB credential is not available')
        return

    print("Creating Pool for live DB")
    live_pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    print("Creating Pool for backup DB")
    back_up_pool = await asyncpg.create_pool(BACKUP_DB_PG_CONFIG['dsn'], min_size=1, max_size=1)


    print('Fetching data from live DB')
    async with live_pool.acquire() as connection:
        q = '''
            SELECT ID, book_id, test_id
            FROM eg_book_data
            WHERE ID IN (
                SELECT ID FROM eg_test_meta WHERE visibility = 0
            )
            ORDER BY ID;
            '''
        live_db_result_book_data = await connection.fetch(q)

        q = '''
            SELECT x1.ID AS old_l5_id, x2.ID AS new_l5_id
            FROM
            (
                SELECT L5.ID, L5.test_name, L5.section_id
                FROM eg_tests AS L5
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                WHERE ETM.visibility = 0
            ) AS x1,
            (
                SELECT L5.ID, L5.test_name, L5.section_id
                FROM eg_tests AS L5
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                WHERE ETM.visibility = 9
                AND L5.section_id IN (
                    SELECT L5.section_id
                    FROM eg_tests AS L5
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE ETM.visibility = 0
                )
            ) AS x2
            WHERE x1.section_id = x2.section_id AND x1.test_name = x2.test_name
            ORDER BY x1.section_id;
            '''
        live_db_result_data_for_after_rollback = await connection.fetch(q)
    
    live_eg_book_data = {
        _['id']: _['test_id'] for _ in live_db_result_book_data
    }
    print("\nlive_eg_book_data", live_eg_book_data)

    print("\nlive_affected_book", set([_['book_id'] for _ in live_db_result_book_data]))

    data_for_after_rollback = [
        [_['old_l5_id'], _['new_l5_id']] for _ in live_db_result_data_for_after_rollback
    ]
    print("\ndata_for_after_rollback", data_for_after_rollback)

    print('Fetching data from backup DB')
    async with back_up_pool.acquire() as connection:
        q = '''
            SELECT ID, test_id
            FROM eg_book_data
            WHERE ID = ANY($1::INT[])
            ORDER BY ID;
            '''
        backupdb_result_book_data = await connection.fetch(q, live_eg_book_data.keys())
    
    backup_eg_book_data = {
        _['id']: _['test_id'] for _ in backupdb_result_book_data
    }
    print("\nbackup_eg_book_data", backup_eg_book_data)


    new_data_for_live_rollback = [
        [_['id'], _['test_id']] for _ in backupdb_result_book_data
    ]
    print("\nnew_data_for_live_rollback", new_data_for_live_rollback)


    print('Updating data into live DB')
    async with back_up_pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_book_data
                SET test_id = $2
                WHERE ID = $1;
                '''
            await connection.executemany(q, new_data_for_live_rollback)

            q = '''
                UPDATE eg_book_data
                SET test_id = $2
                WHERE test_id = $1;
                '''
            await connection.executemany(q, data_for_after_rollback)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())