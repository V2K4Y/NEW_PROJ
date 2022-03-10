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
    target_book_ids = [159,502,535,368,634,647,648,635,633,622,630,632,631,621,625,617,626,629,619,620,618,628,624,614,607,612,613,616,615,606,610,609,605,604,611,603,601,596,595,594,591,589,588,587,590,592,602,585,573,574,581,583,578,575,579,577,584,576,580,586,561,572,571,566,568,567,564,559,558,562,560,563,553,554,545,546,550,547,549,537,548,552,540,539,543,541,551,544,542,538,529,536,528,532,513,511,512,526,524,522,527,516,525,510,521,520,517,518,503,499,497,498,496,492,495,504,501,494,507,500,491,490,472,464,469,424,371,364,357,328,30,29,28,649,650,651,652,653,655,557,657,658,659,644,643,660,661,582,42,623,698,565,627,645,639,641,646,642,700,701,702,637,533,734,735,728,749,750,744,514,189,593,704]

    print('Deleting books data')
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "DELETE FROM eg_book_data WHERE book_id = ANY($1::INT[]);"
            await connection.execute(q, target_book_ids)
            q = "DELETE FROM eg_book_queue WHERE book_id = ANY($1::INT[]);"
            await connection.execute(q, target_book_ids)
            q = "DELETE FROM eg_tracking_testseries_book_project_activities WHERE book_id = ANY($1::INT[]);"
            await connection.execute(q, target_book_ids)
            q = "UPDATE eg_book_details SET origin_book_id_for_cloning = NULL WHERE origin_book_id_for_cloning = ANY($1::INT[]);"
            await connection.execute(q, target_book_ids)
            q = "DELETE FROM eg_book_details WHERE ID = ANY($1::INT[]);"
            await connection.execute(q, target_book_ids)
    print('Done!')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
