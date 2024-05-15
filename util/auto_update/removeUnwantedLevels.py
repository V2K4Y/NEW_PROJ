import os, sys
from dotenv import load_dotenv
import asyncio, asyncpg
from datetime import datetime
from dateutil import tz

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def unSubscribeL0(connection, origin_wl_id, l0_ids, l1_ids, l2_ids, l3_ids, l4_ids):
    # STEP 1 & 2: Delete exam-section references
    q = "DELETE FROM eg_%s_section_subscription WHERE ID = ANY($1::INT[]) RETURNING ID;" % origin_wl_id
    res = await connection.fetch(q, l3_ids + l4_ids)
    print("   | Deleted eg_sections:", res, len(res))

    q = "DELETE FROM eg_%s_exam_subscription WHERE ID = ANY($1::INT[]) RETURNING ID;" % origin_wl_id
    res = await connection.fetch(q, l0_ids + l1_ids + l2_ids)
    print("   | Deleted eg_exams:", res, len(res))

    # STEP 2: Deleting non-required L0, L2, L3 packages
    q = '''
        DELETE FROM eg_%s_exam_package_wl_client
        WHERE ID NOT IN (
            SELECT EEP.ID FROM eg_exam_packages AS EEP
            INNER JOIN eg_examid_package_map_theoretical AS EPLM ON EPLM.package_id = EEP.ID
            LEFT JOIN eg_%s_exam_subscription AS EES ON EES.ID = EPLM.exam_id
            LEFT JOIN eg_%s_section_subscription AS ESS ON ESS.ID = EPLM.section_id
            WHERE EES.level = ANY(array[0, 2]) OR ESS.level = 3
        ) RETURNING ID;''' % (origin_wl_id, origin_wl_id, origin_wl_id)
    res = await connection.fetch(q)
    print('>> Deleted L0, L2, L3 local packages:', res, len(res))


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=2)

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    print("\n>> Cron started")
    async with pool.acquire() as connection:
        q = '''
            SELECT ID 
            FROM eg_cron_services 
            WHERE script_name = 'removeUnwantedLevels.py';
            '''
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            return  # Return if the cron id is not valid

    if len(sys.argv) == 1:
        print('>> Missing  "primary_argument"')
        return
    primary_argument = sys.argv[1]
    if primary_argument not in ['l0_only', 'l2_only', 'l3_only']:
        print('>> Invalid "primary_argument"')
        return

    l0_ids, l2_ids, l3_ids = list(), list(), list()

    if primary_argument == 'l0_only':
        l0_ids = [574]
        '''
        Skip below domains as of now:
            1. careerbreeder
            2. staging
            3. recruitment
            4. testseries.navigateinstitute.com - wanted to conduct an scholership test in their portal
            5. demo-site-2e8ab2.edugorilla.com
            6. tests.ezeeclasses.com - wanted to conduct an scholership test in their portal
            7. onlinetest.warriorsdefenceacademy.com - these people specifically got portal made for New Level 0 L0
            8. skillio.online - wanted to conduct separate New Level 0
            8. upscsupersimplified.com - wanted to conduct separate New Level 0
            9. oceanclasses.com - wanted to conduct separate New Level 0
           10. testseries.studypoint360.com - wanted to conduct separate New Level 0
           11. cevtest.com - wanted to conduct separate New Level 0
        '''
        # Below features are set as meta and is not necessary that their values will be set for all clients.
        # Get client ids to skip
        async with pool.acquire() as connection:
            q = 'SELECT client_id FROM eg_whitelabel_client_features WHERE meta_key = $1;'
            db_result = await connection.fetch(q, 'ft_allow_online_tests')
        skip_origin_wl_ids = [_['client_id'] for _ in db_result]

    elif primary_argument == 'l2_only':
        # Below l2 ids only for those client ids which are mentioned in skip_origin_wl_ids.
        l2_ids = [1911, 1912, 1913, 1914, 1915, 1916, 1917, 1919, 1920, 1921, 1922, 1923, 1924, 1925, 1926, 1927]
        '''
        Skip below domains as of now:
            1. chowdhuryacademy.in  : 370
        '''
        skip_origin_wl_ids = [370]

    elif primary_argument == 'l3_only':
        # Below 2 l3 ids corresponds to Sectional tests data that were no organized properly.
        # At the moment we cannot delete it because some students have bought it at client portals.
        # Hence we are continuously making sure that no-one can buy it any more by removing it.
        l3_ids = [33803, 14680]
        # Below l3_id needs to be deleted but has tests that got used in book's project. Hence it needs to be notified to them and then can be deleted
        l3_ids.extend([14556, 3311, 3299, 3316, 19332, 19332, 44295, 44251, 44203, 44183, 44329])
        '''
        Skip below domains as of now:
            1. onlinetest.bscacademy.com
        They specifically got packages made for the exam
        '''
        skip_origin_wl_ids = [69]


    async with pool.acquire() as connection:
        # We are not giving origin_wl_id checks of client id "1" on L3 and L4 because they would be ideally belonging to the "recruitment" portal
        q = '''
            SELECT L0.ID AS l0_id, L1.ID AS l1_id, L2.ID AS l2_id, L3.ID AS l3_id, L4.ID AS l4_id
            FROM eg_exams AS L0
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
            INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
            WHERE L2.level=2 AND L3.level=3 AND
                  (L0.ID = ANY($1::INT[]) OR L2.ID = ANY($2::INT[]) OR L3.ID = ANY($3::INT[]));
            '''
        db_result = await connection.fetch(q, l0_ids, l2_ids, l3_ids)

        l1_ids, l2_ids = list(), list()
        if primary_argument == 'l0_only':
            l1_ids = list(set(map(lambda node: node['l1_id'], db_result)))
            l2_ids = list(set(map(lambda node: node['l2_id'], db_result)))

        l3_ids = list(set(map(lambda node: node['l3_id'], db_result)))
        l4_ids = list(set(map(lambda node: node['l4_id'], db_result)))
        print(">> Total L0s to remove:", l0_ids)
        print(">> Total L1s to remove:", l1_ids)
        print(">> Total L2s to remove:", l2_ids)
        print(">> Total L3s to remove:", l3_ids)
        print(">> Total L4s to remove:", l4_ids)

        q = "SELECT ID, domain, fqdn FROM eg_whitelabel_clients WHERE ID != ALL($1::INT[]) ORDER BY ID;"
        wl_clients = await connection.fetch(q, skip_origin_wl_ids)
        print("Total wl_clients:", len(wl_clients))

    async with pool.acquire() as connection:
        async with connection.transaction():
            for wlc in wl_clients:
                # Check if current client has it
                q = "SELECT COUNT(1) FROM eg_%s_section_subscription WHERE ID = ANY($1::INT[]);" % wlc['id']
                has_in_sections_table = await connection.fetchval(q, l3_ids + l4_ids)
                q = "SELECT COUNT(1) FROM eg_%s_exam_subscription WHERE ID = ANY($1::INT[]);" % wlc['id']
                has_in_exams_table = await connection.fetchval(q, l0_ids + l1_ids + l2_ids)

                if has_in_exams_table or has_in_sections_table:
                    print('>> Processing for client:', wlc['fqdn'])
                    print('   | Client ID            :', wlc['id'])
                    print('   | has_in_exams_table   :', has_in_exams_table)
                    print('   | has_in_sections_table:', has_in_sections_table)
                    await unSubscribeL0(connection, wlc['id'], l0_ids, l1_ids, l2_ids, l3_ids, l4_ids)

            # Update the cron last run date
            q = '''
                INSERT INTO eg_cron_services_log (cron_id, date_created)
                VALUES ($1, $2);
                '''
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())