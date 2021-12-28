import os
import csv
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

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

    print(">> Gathering all book's chapter distribution data")
    async with pool.acquire() as connection:
        q = '''
            SELECT EBD.book_id, LT.ID AS l3_tag_id, COUNT(EBD.test_id) AS total_tests
            FROM eg_book_data AS EBD
            INNER JOIN eg_l3_tag_name_mapping AS LTNM ON LTNM.l3_id = EBD.l3_id
            INNER JOIN eg_l3_tags AS LT ON LT.ID = LTNM.l3_tag_id
            GROUP BY EBD.book_id, LT.ID
            ORDER BY EBD.book_id, LT.ID;
            '''
        db_result_chapter_dist_data = await connection.fetch(q)
    
    chapter_dist_data_list = dict()
    for row in db_result_chapter_dist_data:
        if row['book_id'] not in chapter_dist_data_list:
            chapter_dist_data_list[row['book_id']] = dict()
        chapter_dist_data_list[row['book_id']][row['l3_tag_id']] = row['total_tests']
    
    book_ids = list(chapter_dist_data_list.keys())

    print(">> Gathering all book's cover page data")
    async with pool.acquire() as connection:
        q = 'SELECT ID, cover_page_data FROM eg_book_details WHERE ID = ANY($1::INT[]) ORDER BY ID;'
        db_result_cover_page_data = await connection.fetch(q, book_ids)
    
    total_db_result_cover_page_data = len(db_result_cover_page_data)
    batch_size = 100
    for row_idx in range(0, total_db_result_cover_page_data, batch_size):
        curr_batch_rows = db_result_cover_page_data[row_idx : row_idx + batch_size]
        updated_cover_page_main_pic_path_and_book_id_list = list()
        for row in curr_batch_rows:
            book_id = row['id']
            if book_id not in chapter_dist_data_list:
                print('Book id not available.')
                continue
                
            cover_page_data = escape.json_decode(row['cover_page_data'])
            if 'cover_big_num' in cover_page_data:
                del cover_page_data['cover_big_num']
            if 'total_previous_year_paper' in cover_page_data:
                del cover_page_data['total_previous_year_paper']
            if 'after_cover_big_num_text1' in cover_page_data:
                del cover_page_data['after_cover_big_num_text1']
            if 'after_cover_big_num_text2' in cover_page_data:
                del cover_page_data['after_cover_big_num_text2']

            cover_page_data['chapter_distribution'] = dict()
            for key_name in chapter_dist_data_list[book_id]:
                cover_page_data['chapter_distribution'][key_name] = chapter_dist_data_list[book_id][key_name]
                
            new_cover_page_data = escape.json_encode(cover_page_data)
            updated_cover_page_main_pic_path_and_book_id_list.append([book_id, new_cover_page_data])

        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_book_details SET cover_page_data = $2 WHERE ID = $1;"
                await connection.executemany(q, updated_cover_page_main_pic_path_and_book_id_list)
        print('>> Updated: %s/%s' % ( (row_idx+ len(curr_batch_rows)), total_db_result_cover_page_data))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())