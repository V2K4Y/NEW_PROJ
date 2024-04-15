import os, csv
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
from datetime import datetime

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

    cutoff_date = datetime.strptime("15-03-2024 +0530", "%d-%m-%Y %z")      # Cut off date is the date of release live class feedback feature
    live_class_client_feedbacks = []

    async with pool.acquire() as connection:
        q = '''
            SELECT WC.domain, WC.ID, ARRAY_AGG(SLC.client_feedback) AS client_feedbacks, COUNT(SLC.ID) AS total_live_class, ARRAY_AGG(DISTINCT SLC.scheduler_user_id) AS scheduler_id
            FROM eg_zoom_scheduled_live_classes AS SLC
            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
            INNER JOIN eg_whitelabel_clients AS WC ON WC.ID = LCC.origin_wl_id
            WHERE SLC.meeting_scheduled_date BETWEEN NOW() - INTERVAL '1 WEEK' AND NOW()
            GROUP BY WC.ID, WC.domain;
            '''
        db_result_live_class_client_feedback = await connection.fetch(q)
        for client_feedbacks in db_result_live_class_client_feedback:
            ratings, feedbacks, scheduler_data = [], [], set()
            for live_class_feedback in client_feedbacks['client_feedbacks']:
                if live_class_feedback:
                    q = '''
                        SELECT user_email, user_phone
                        FROM eg_%s_users
                        WHERE ID = ANY($1::INT[])
                        ''' % client_feedbacks['id']
                    db_result_scheduler_data = await connection.fetch(q, client_feedbacks['scheduler_id'])
                    for scheduler_user in db_result_scheduler_data:
                        scheduler_data.add((scheduler_user['user_email'], scheduler_user['user_phone']))
                    feedback_data = escape.json_decode(live_class_feedback)
                    ratings.append(feedback_data['rating'])
                    if feedback_data.get("feedback"):
                        feedbacks.append(feedback_data['feedback'])
            if ratings:
                live_class_client_feedbacks.append([client_feedbacks['domain'], client_feedbacks['total_live_class'], ratings, round((sum(ratings) / len(ratings)), 1), feedbacks, scheduler_data])
        if live_class_client_feedbacks:
            with open("feedback_for_live_class.csv", "w", newline="\n") as csv_file:
                csv_writer = csv.writer(csv_file)
                csv_writer.writerow(("Client Domain", "Total Classes", "Ratings", "Average Rating", "Client Feedbacks", "Scheduler Email and Phone Number"))
                csv_writer.writerows(live_class_client_feedbacks)

    print(">> CSV genereated for Live class feedback data.")
    

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
