from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio, json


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

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Creating eg_android_force_update_version_detail table
            q = '''
                CREATE TABLE eg_android_force_update_version_detail (
                    ID SERIAL NOT NULL,
                    version_code NUMERIC(4) NOT NULL,
                    version_name VARCHAR(15) NOT NULL,
                    version_feature TEXT NOT NULL,
                    is_single_app BOOLEAN DEFAULT FALSE NOT NULL,
                    PRIMARY KEY(ID)
                );
                '''
            await connection.execute(q)

            # Inserting single app last forced update data in the table
            features_updated = json.dumps(["Improved test engine performance","Added support for vital notifications","Improved user experience","Fixed bugs"])
            q = '''
                INSERT INTO eg_android_force_update_version_detail(version_code, version_name, version_feature, is_single_app) VALUES($1, $2, $3, $4) RETURNING ID;
                '''
            single_app_version_id = await connection.fetchval(q, 121, '01.01.121', features_updated, True)

            # Inserting main app last forced update data in the table
            features_updated = json.dumps(["Improved test engine performance","Fixed bugs"])
            q = '''
                INSERT INTO eg_android_force_update_version_detail(version_code, version_name, version_feature, is_single_app) VALUES($1, $2, $3, $4) RETURNING ID;
                '''
            main_app_version_id = await connection.fetchval(q, 42, '01.01.29', features_updated, False)

            # Adding force_update_version column in eg_android_app_packages table
            q = '''
                ALTER TABLE eg_android_app_packages 
                ADD COLUMN force_update_version_id INTEGER,
                ADD FOREIGN KEY (force_update_version_id) REFERENCES eg_android_force_update_version_detail(ID);
                '''
            await connection.execute(q)

            # Updating single app forced_version 
            q = '''
                UPDATE eg_android_app_packages
                SET force_update_version_id = $1 WHERE package_name LIKE 'com.edugorilla.%'
                '''
            await connection.execute(q, single_app_version_id)

            # Updating main app forced_version 
            q = '''
                UPDATE eg_android_app_packages
                SET force_update_version_id = $1 WHERE package_name LIKE 'com.app.testseries%'
                '''
            await connection.execute(q, main_app_version_id)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())