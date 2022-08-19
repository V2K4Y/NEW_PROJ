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
    
    target_school_client_ids_to_duplicate_new_courses = [979, 932]
    client_feature_data = []

    async with pool.acquire() as connection:
        q = "SELECT client_id FROM eg_whitelabel_client_features WHERE meta_key = 'ft_allow_live_class_recording';"
        db_result_client_id = await connection.fetch(q)
        for row in db_result_client_id:
            if row['client_id'] in target_school_client_ids_to_duplicate_new_courses:
                client_feature_data.append([row['client_id'], 'ft_allow_video_course', '2'])        #client_id	meta_key	meta_value 
            else:
                client_feature_data.append([row['client_id'], 'ft_allow_video_course', '1'])

        async with connection.transaction():
            # Insert video features into eg_general_configurations_data
            q = "INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES($1, $2, $3);"
            await connection.executemany(q, client_feature_data)

            # Delete ft_allow_live_class_recording feature if ft_allow_live_classes is not active
            q = '''
                DELETE FROM eg_whitelabel_client_features 
                WHERE meta_key = 'ft_allow_live_class_recording' 
                AND client_id NOT IN (
                    SELECT client_id FROM eg_whitelabel_client_features 
                    WHERE meta_key = 'ft_allow_live_classes'
                );
                '''
            await connection.execute(q)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())