import os, dotenv
import asyncpg, asyncio
from datetime import datetime
from dateutil import tz


dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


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

    whitelabel_priviledge_client_id = int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))
    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoUpdateTotalCountOfPackagesAndCourses.py';"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return

        # Get all clients id
        db_result_wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")

        for client in db_result_wl_clients :
            origin_wl_id_list = [whitelabel_priviledge_client_id]
            if client['id'] != whitelabel_priviledge_client_id:
                origin_wl_id_list.append(client['id'])

            q = '''
                SELECT L2.ID, COUNT(DISTINCT(ETM.ID)) count_tests, COUNT(DISTINCT(BD.ID)) AS count_books, COUNT(DISTINCT(PIP.ID)) AS count_pi, COUNT(DISTINCT(VC.ID)) AS count_video_courses, COUNT(DISTINCT(EBC.ID)) AS count_ebook_courses, COUNT(DISTINCT(LCC.ID)) AS count_live_class_courses
                FROM eg_exams AS L2
                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                LEFT JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
                LEFT JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                LEFT JOIN eg_tests AS L5 ON L5.section_ID = L4.ID
                LEFT JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID AND ETM.visibility = 9 AND ETM.origin_wl_id = ANY($1::INT[])
                LEFT JOIN eg_book_details AS BD ON BD.l2_id = L2.ID AND BD.flipkart_pod_status
                LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.l2_id = L2.ID AND PIP.active
                LEFT JOIN eg_video_courses AS VC ON VC.l2_id = L2.ID AND VC.active AND VC.origin_wl_id = $2
                LEFT JOIN eg_ebook_courses AS EBC ON EBC.l2_id = L2.ID AND EBC.active AND EBC.origin_wl_id = $2
                LEFT JOIN eg_live_class_courses AS LCC ON LCC.l2_id = L2.ID AND LCC.active AND LCC.origin_wl_id = $2
                WHERE L2.level = 2
                GROUP BY L2.ID
                ORDER BY L2.ID;
                ''' % (client['id'], client['id'])
            db_result_packages_or_courses_count = await connection.fetch(q, origin_wl_id_list, client['id'])

            if db_result_packages_or_courses_count is not None:
                updated_data = list()
                empty_l2_exam_ids = list()
                for data in db_result_packages_or_courses_count:
                    not_show_exam_on_web = None
                    exam_wise_product_count = [data['count_tests'], data['count_video_courses'], data['count_ebook_courses'], data['count_live_class_courses']]
                    # Checking priviledge client as we don not provide Books and PI to clients
                    if client['id'] == whitelabel_priviledge_client_id:
                        exam_wise_product_count.extend([data['count_books'], data['count_pi']])

                    if data['count_tests'] == 0:
                        not_show_exam_on_web = True    # We are hiding exam in web when no test is added in exam
                    if (not any(exam_wise_product_count)):
                        # Checking exams having 0 product count
                        empty_l2_exam_ids.append(data['id'])
                    else:
                        updated_data.append([data['id'], not_show_exam_on_web])

                async with connection.transaction():
                    q = '''
                        UPDATE eg_%s_exam_subscription
                        SET not_show_exam_on_web = $2
                        WHERE ID = $1;
                        ''' % client['id']
                    await connection.executemany(q, updated_data)

                    if len(empty_l2_exam_ids):
                        # Removing empty exams from subscription table
                        q = "DELETE FROM eg_%s_exam_subscription WHERE ID = ANY($1::INT[]);" % client['id']
                        await connection.execute(q, empty_l2_exam_ids)

                q = '''
                    SELECT ARRAY_AGG(ID)
                    FROM eg_%s_exam_subscription
                    WHERE ID NOT IN (
                        SELECT DISTINCT (L1.ID)
                        FROM eg_exams AS L0
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID  AND LL2.not_show_exam_on_web IS NULL
                    ) AND LEVEL = 1;
                    ''' % (client['id'], client['id'])
                empty_l1_exam_ids = await connection.fetchval(q)

                if empty_l1_exam_ids is not None:
                    async with connection.transaction():
                        # Removing empty exams from subscription table
                        q = "DELETE FROM eg_%s_exam_subscription WHERE ID = ANY($1::INT[]);" % client['id']
                        await connection.execute(q, empty_l1_exam_ids)

                q = '''
                    SELECT ARRAY_AGG(ID)
                    FROM eg_%s_exam_subscription
                    WHERE ID NOT IN (
                        SELECT DISTINCT(L0.ID)
                        FROM eg_exams AS L0
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                        LEFT JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                        WHERE LL1.ID IS NOT NULL
                    ) AND LEVEL = 0;
                    ''' % (client['id'], client['id'])
                empty_l0_exam_ids = await connection.fetchval(q)

                if empty_l0_exam_ids is not None:
                    async with connection.transaction():
                        # Removing empty exams from subscription table
                        q = "DELETE FROM eg_%s_exam_subscription WHERE ID = ANY($1::INT[]);" % client['id']
                        await connection.execute(q, empty_l0_exam_ids)

                print(">>> Updated exam visibility for %s." % client['domain'])

        # Update the cron last run date
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())