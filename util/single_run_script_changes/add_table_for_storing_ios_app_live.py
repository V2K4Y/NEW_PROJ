from dotenv import load_dotenv
import asyncpg, asyncio, os, csv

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
    csv_path_of_latest_version = 'insert_latest_app_versions.csv'
    if not os.path.os.path.exists(csv_path_of_latest_version):
        print('@@ CSV File not found in path @@')
        return

    db_rows = []
    with open(csv_path_of_latest_version, 'r') as f:
        reader = csv.DictReader(f)
        for row in reader:
            db_rows.append([int(row['client_id']), row['app_version']])

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_apple_ios_app_live (
                    ID SERIAL NOT NULL,
                    origin_wl_id INTEGER NOT NULL,
                    version_code TEXT NOT NULL,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
                    UNIQUE(origin_wl_id, version_code)
                );
                '''
            await connection.execute(q)

            q = '''
                INSERT INTO eg_apple_ios_app_live(origin_wl_id, version_code)
                VALUES ($1, $2)
                '''
            await connection.executemany(q, db_rows)
    
    print(">> Execution completed")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())