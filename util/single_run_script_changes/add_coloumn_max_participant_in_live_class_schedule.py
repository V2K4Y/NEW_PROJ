import os, dotenv
import asyncio, asyncpg

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_zoom_scheduled_live_classes
                ADD COLUMN max_participants_allowed INTEGER;
                '''
            await connection.execute(q)
    print(">> Added column 'max_participant' in table eg_zoom_scheduled_live_classes!")

    print(">> Updating data in eg_zoom_scheduled_live_classes table for 'max_participants_allowed' coloumn")
    async with pool.acquire() as connection:
        q = '''
            SELECT EWC.ID FROM eg_whitelabel_clients AS EWC
            INNER JOIN eg_whitelabel_client_features AS WCF ON WCF.client_id = EWC.ID
            WHERE WCF.meta_key = $1
            ORDER BY EWC.ID;
            '''
        
        db_results_client_ids = await connection.fetch(q, 'ft_allow_live_classes')

        client_ids_list = [_['id'] for _ in db_results_client_ids]

        for index, client_id in enumerate(client_ids_list):
            print("Data updating for client id : %s ,  %s out of %s" % (client_id, index+1, len(client_ids_list)))
            paid_zoom_live_class_data = None
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
            ft_paid_zoom_account_live_class_data = await connection.fetchval(q, 'ft_paid_zoom_account_live_class', client_id)
            if ft_paid_zoom_account_live_class_data and int(ft_paid_zoom_account_live_class_data) == 500:
                paid_zoom_live_class_data = int(ft_paid_zoom_account_live_class_data)

            q = '''
                SELECT SLC.ID
                FROM eg_zoom_scheduled_live_classes AS SLC
                INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                WHERE LCC.origin_wl_id = $1
                '''
            db_result_schedule_ids = await connection.fetch(q, client_id)
            schedule_ids_list_and_max_participant = [[paid_zoom_live_class_data, _['id']] for _ in db_result_schedule_ids]
            async with connection.transaction():
                q = '''
                    UPDATE eg_zoom_scheduled_live_classes
                    SET max_participants_allowed = $1
                    WHERE ID = $2
                    '''
                await connection.executemany(q, schedule_ids_list_and_max_participant)
            
    print(">> Execution Completed")
if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())