import os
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

    async with pool.acquire() as connection:
        q = "SELECT ID, recording_time_stats FROM eg_zoom_scheduled_live_classes WHERE recording_time_stats IS NOT NULL;"
        db_result_recording_stats = await connection.fetch(q)
        
        if db_result_recording_stats:
            for row in db_result_recording_stats:
                recording_stats =  escape.json_decode(row['recording_time_stats'])
                if recording_stats["start_time"] and recording_stats["end_time"] and type(recording_stats['start_time']) == list and type(recording_stats['end_time']) == list:
                    recording_stats['start_time'] = recording_stats['start_time'][0]
                    recording_stats['end_time'] = recording_stats['end_time'][0]

                if not recording_stats['start_time']:
                    recording_stats = None
                else:
                    recording_stats = escape.json_encode(recording_stats)

                async with connection.transaction():
                    q = "UPDATE eg_zoom_scheduled_live_classes SET recording_time_stats = $1 WHERE ID = $2;"
                    await connection.execute(q, recording_stats, row['id'])
                    
        print(">> recording_time_stats coloumn updated in eg_zoom_scheduled_live_classes table!")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())