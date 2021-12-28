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

    l3_tag_id_and_hindi_version_tagname_data = [1, "मॉक टेस्ट्स"], [2, "सेक्शनल टेस्ट्स"], [3, "विषयानुसार टेस्ट्स"], [4, "गतवर्षीय प्रश्न पत्र"], [5, "करेंट अफेयर्स"], [11, "प्रैक्टिस टेस्ट्स"]

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_l3_tags
                ADD COLUMN tag_name_2 VARCHAR(255);
                '''
            await connection.execute(q)
            print(">> Added column tag_name_2 in eg_l3_tags!")
            q = '''
                ALTER TABLE eg_l3_tags
                RENAME tag_name TO tag_name_1;
                '''
            await connection.execute(q)
            print(">> Renamed column tag_name to tag_name_1 in eg_l3_tags!")
            q = '''
                UPDATE eg_l3_tags
                SET tag_name_2 = $2 WHERE ID = $1;
                '''
            await connection.executemany(q, l3_tag_id_and_hindi_version_tagname_data)
            print(">> Updated tag_name_2 in eg_l3_tags!")
            q = '''
                ALTER TABLE eg_l3_tags
                ALTER COLUMN tag_name_2 SET NOT NULL;
                '''
            await connection.execute(q)
            print(">> Set NOT NULL tag_name_2 in eg_l3_tags!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())