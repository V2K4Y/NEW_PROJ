'''
This utility is for transferring L2 from its L1 to other L1 or transferring one L1 from its L0 to other L0.
Before doing this we have to check some things:
    1. How many students have purchased the L0 from which these L2 or L1 belongs which are to be transferred because
       if that L2 was transferred then these L2 packages will not accessible to users who have purchased these so we have allot them manually.
    2. How many L2s are renamed by clients which are going to be transfer because we want to check if any client is
       not using that L2 for any purpose, if it is then we have to convey that to client that we are transferring the L2.
After checking that all things are fine we have to run the function which is in else condition in main function to update the parent_id.
'''
import os, csv
from dotenv import load_dotenv
import asyncpg, asyncio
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
 
async def clientsWithRenamedL2s(pool, L2_ids):
    '''
    This function fetch client details who have renamed L2s.
    '''
    exam_subscribed_clients = []
    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_clients = await connection.fetch(q)
        for client in db_result_clients:
            print(">>> Client id", client['id'])
            q = '''
                SELECT LL2.exam_name AS new_name, L2.exam_name AS Old_name, COUNT(L5.ID) AS l5_count, ETM.origin_wl_id
                FROM eg_exams AS L2
                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                INNER JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
                INNER JOIN eg_tests AS L5 ON L5.section_id = L4.Id
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                WHERE L2.ID = ANY($1::INT[]) AND LL2.exam_name IS NOT NULL AND ETM.origin_wl_id = ANY($2::INT[]) AND ETM.visibility = 9
                GROUP BY LL2.exam_name, L2.exam_name, ETM.origin_wl_id;
                ''' % client['id']
            db_result_exam_subscription = await connection.fetch(q, L2_ids, [1, client['id']])
            if db_result_exam_subscription:
                exam_subscribed_clients.extend([client['id'], client['domain'], _['old_name'], _['new_name'], _['l5_count']] for _ in db_result_exam_subscription)

    if exam_subscribed_clients:
        with open('clients_renamed_l2.csv', 'w') as f:
            fieldnames = ["client_id", "domain", "new_name", "old name", "l5_count", 'number of reanamed L2s']
            writer = csv.writer(f, fieldnames, lineterminator='\n')
            writer.writerow(fieldnames)
            writer.writerows(exam_subscribed_clients)
        print(">>>> File created successfully of client's who have renamed L2s.")
    else:
        print(">> There are no clients who have renamed L2s.")

async def studentWithSubscribedPackages(pool, package_ids):
    '''
    This function fetch students count who have subscbribed the given packages.
    '''
    exam_subscribed_clients = []
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_clients = await connection.fetch(q)
        for client in db_result_clients:
            print(">>> Checking for client", client['id'])
            q = '''
                SELECT COUNT(DISTINCT(ID)) AS count, ARRAY_AGG(DISTINCT(ID)) AS students
                FROM eg_%s_user_id_package_map
                WHERE package_id = ANY($1::INT[]) AND ID != ALL($2::INT[]);
                ''' % client['id']
            db_result_exam_subscription = await connection.fetchrow(q, package_ids, [1,2])
            if db_result_exam_subscription and db_result_exam_subscription['count'] > 0:
                exam_subscribed_clients.append([client['id'], db_result_exam_subscription['count'], db_result_exam_subscription['students']])

    if exam_subscribed_clients:
        with open('subscribed_students.csv', 'w') as f:
            fieldnames = ["client_id", "student_count", "student_ids"]
            writer = csv.writer(f, fieldnames, lineterminator='\n')
            writer.writerow(fieldnames)
            writer.writerows(exam_subscribed_clients)
        print(">>> File created successfully of subscribed students.")
    else:
        print(">>> There are no students who have subscribed students.")

async def clientsWithOwnContent(pool, L2_ids):
    async with pool.acquire() as connection:
        q = '''
            SELECT ETM.origin_wl_id, EWC.domain, COUNT(L5.ID)
            FROM eg_exams AS L2
            INNER JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
            INNER JOIN eg_tests AS L5 ON L5.section_id = L4.Id
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            INNER JOIN eg_whitelabel_clients AS EWC ON EWC.ID = ETM.origin_wl_id
            WHERE L2.ID = ANY($1::INT[]) AND ETM.origin_wl_id != 1
            GROUP BY ETM.origin_wl_id, EWC.domain;
            '''
        db_result_client_with_content = await connection.fetch(q, L2_ids)
        if db_result_client_with_content:
            with open('client_with_own_content.csv', 'w') as f:
                fieldnames = ["client_id", "domain", "l5_count"]
                writer = csv.writer(f, fieldnames, lineterminator='\n')
                writer.writerow(fieldnames)
                writer.writerows(list(db_result_client_with_content))
                print(">>>> File created successfully of client's who have their own content.")
        else:
            print(">> There are no clients who have own content in this L2.")

async def changeParent(pool, parent_id, l1_or_l2_ids):
    '''
    This function change the parent of given L2s for L1s 
    '''
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_exams SET parent_id = $1 WHERE ID = ANY($2::INT[]);"
            await connection.execute(q, parent_id, l1_or_l2_ids)
    print(">> Transfered successfully.")

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    if 1:
        l0_package_ids = [973, 974, 1005, 1510] # L0 package Ids
        print(">> Checking students with subscribed packages.")
        await studentWithSubscribedPackages(pool, l0_package_ids)
        print(">> Checking clients with renamed L2s.")
        L2_ids = [1690] # All L2 ids which have to be transfered
        await clientsWithRenamedL2s(pool, L2_ids)
        print(">> Checking clients with own content.")
        await clientsWithOwnContent(pool, L2_ids)
    else:
        parent_id = 2513 # parent Id in which L1 or L2 is to be transfer
        l1_or_l2_ids = [1689] # L1 or L2 Ids which have to be transfer
        await changeParent(pool, parent_id, l1_or_l2_ids)

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())