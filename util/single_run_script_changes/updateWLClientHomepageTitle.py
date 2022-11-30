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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        ids = [2, 63, 130, 149, 196, 262, 270, 303, 349, 474, 510, 549, 564, 579, 585, 593, 598, 622, 643, 647, 715, 811, 813, 817, 828, 856, 869, 921, 941, 951, 956, 959, 976, 986, 997, 1026, 1043, 1067, 1078, 1089, 1098, 1170, 1178, 1194, 1198, 1298, 1306]
        print(len(ids))

        async with connection.transaction():
            for client_id in ids:
                q = '''
                    UPDATE eg_whitelabel_client_meta 
                    SET meta_value = (
                        SELECT 
                        FORMAT('Exam Preparation Site - %s', meta_value) meta_value
                        FROM  eg_whitelabel_client_meta
                        where meta_key = $1 AND client_id = $3
                        )
                    WHERE meta_key = $2 AND client_id = $3;
                    '''
                await connection.execute(q, 'name_brand', 'homepage_title', client_id)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())