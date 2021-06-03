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
    
    coupon_details = {
        2029766: ['akhiledu'],
        2107144: ['uotedug'],
        2319213: ['iiser21'],
        2334337: ['sg10'],
        2372502: ['tushar21'],
        2406983: ['tgm21'],
        2399811: ['nimcet21'],
        2491080: ['sahil30'],
        2535015: ['engn21', 'gter21', 'aman21'],
        2607006: ['krati04'],
        2629648: ['ananya21'],
        2636784: ['option25'],
        2644487: ['buzz21'],
        2666669: ['enroll21'],
        2697014: ['sgbihar']
    }
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_1_coupons SET alloted_user_id = $1 WHERE coupon_code = ANY($2:: TEXT[]);"
            await connection.executemany(q, coupon_details.items())


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())