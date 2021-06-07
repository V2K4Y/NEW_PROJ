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
    pack_details = {
        'PT_1' : {
            30 : {
                'price' : 229
            },
            90 : {
                'price' : 429
            },
            180 : {
                'price' :  629
            },
            365 : {
                'price' : 999
            }
        },
        'PT_2' : {
            30 : {
                'price' : 169
            },
            90 : {
                'price' : 249
            },
            180 : {
                'price' :  399
            },
            365 : {
                'price' : 599
            }
        },
        'PT_3' : {
            30 : {
                'price' : 199
            },
            90 : {
                'price' : 399
            },
            180 : {
                'price' :  599
            },
            365 : {
                'price' : 729
            }
        }
    }
    
    final_ids = list()

    async with pool.acquire() as connection:
        q = '''
                SELECT EEP.id, EEP.pack_type, EEP.validity
                FROM eg_exam_packages AS EEP
                INNER JOIN eg_515_exam_package_wl_client AS EEPWC ON EEPWC.ID = EEP.ID
                WHERE EEP.pack_type = ANY($1 :: TEXT[])
            '''
        res = await connection.fetch (q, ['PT_1', 'PT_2', 'PT_3'])
        for pack in res:
            if pack['validity'] in pack_details[pack['pack_type']]:
                pack_ds = [pack['id'], pack_details[pack['pack_type']][int(pack['validity'])]['price']]
                final_ids.append(pack_ds)

        async with connection.transaction():
            q = '''
            UPDATE eg_515_exam_package_wl_client
            SET pack_orig_price = $2, pack_curr_price = $2
            WHERE id = $1; 
            '''
            await connection.executemany(q, final_ids)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())