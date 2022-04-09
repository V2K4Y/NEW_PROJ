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
    '''
    In this script I update the current price of some packages that is listed below.
    This changes is requested by DM team.

    Package Name	        ts_pack_id	    new_current_price
    ----------------------------------------------------------
    Engineering Entrance	    1270	        379
    Engineering Entrance	    2323	        489
    Civil Services	            1271	        379
    Civil Services	            2322	        489
    Management	                998	            379
    Management	                1500	        489
    Graduate Engineering	    994	            379
    Graduate Engineering	    1512	        489
    Finance	                    2158	        379
    Finance	                    2325	        489
    Designing	                993	            379
    Designing	                1501	        489
    IT Placement Papers	        992	            379
    IT Placement Papers     	1513	        489
    Medical	                    1272	        379
    Medical	                    2324	        489
    Medical	                    11892	        666
    Premium Package	            7910	        581
    Premium Package	            1164	        869
    '''

    data_list = [[1270,379], [2323,489], [1271,379], [2322,489], [998,379], [1500,489], [994,379], [1512,489], [2158,379], [2325,489], [993,379], [1501,489], [992,379], [1513,489], [1272,379], [2324,489], [11892,666], [7910,581], [1164,869]]

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_exam_packages
                SET price = $2
                WHERE ID = $1;
                '''
            await connection.executemany(q, data_list)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())