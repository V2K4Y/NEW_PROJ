from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio, json
import re

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def interpretLevelAndIdFromLine(connection, ln):
    '''
    E.g.:
        >> MISSING L2: Banking --> Bank PO/Clerical --> PO/MT Exams
        >> MISSING L3: School Level --> CBSE (Classes III-VIII) --> Class 6 --> NCERT Solutions
        >> MISSING L4: School Level --> CBSE (Classes III-VIII) --> Class 7 --> English --> Test-5
    '''
    search = re.search(r'>> MISSING L(\d):', ln)
    level = int(search.group(1))
    filt1 = ln[search.span()[1]:]
    filt2 = [i.strip() for i in filt1.split('-->')]
    ###########################################################################
    # Some renames have happened after the last time files were shared
    if filt2[0] == 'Fashion':
        filt2[0] = 'Designing'
    if filt2[1] == 'AFCAT':
        filt2[1] = 'Indian Air Force (IAF)'
    if level == 3:
        if filt2[3] == 'Speed Tests (TIER-1)':
            filt2[3] = 'Speed Tests (Tier-1)'
        if filt2[3] == 'Current Envents':
            filt2[3] = 'Current Events'
    #############################################################################

    if level == 2:
        q = '''
            SELECT L2.ID AS lid, L2.level
            FROM eg_exams AS L0
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
            WHERE L0.exam_name = $1 AND L1.exam_name = $2 AND L2.exam_name = $3;
            '''
        row = await connection.fetchrow(q, filt2[0], filt2[1], filt2[2])
    elif level == 3:
        q = '''
            SELECT L3.ID AS lid, L3.level
            FROM eg_exams AS L0
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
            WHERE L3.level = 3
            AND L0.exam_name = $1 AND L1.exam_name = $2 AND L2.exam_name = $3 AND L3.section_name = $4;
            '''
        row = await connection.fetchrow(q, filt2[0], filt2[1], filt2[2], filt2[3])
    elif level == 4:
        q = '''
            SELECT L4.ID AS lid, L4.level
            FROM eg_exams AS L0
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
            INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
            WHERE L3.level = 3
            AND L0.exam_name = $1 AND L1.exam_name = $2 AND L2.exam_name = $3 AND L3.section_name = $4 AND L4.section_name = $5;
            '''
        row = await connection.fetchrow(q, filt2[0], filt2[1], filt2[2], filt2[3], filt2[4])
    else:
        print('@@ ERROR: WRONG LEVEL @@')
        print(ln, ' :: ', level)
        raise Exception

    if not row:
        print('@@ ERROR: INVALID LINE @@')
        print(filt2)
        raise Exception

    return row


async def delLevel(connection, wl_clients, level, lid):
    async def delL4(L4_ids):
        ############## Checks ################
        if isinstance(L4_ids, int):
            L4_ids = [L4_ids]
        elif isinstance(L4_ids, list):
            pass
        else:
            raise Exception
        #######################################
        q = "SELECT ID FROM eg_tests WHERE section_id = ANY($1::int[]);"
        L5_ids = [_['id'] for _ in await connection.fetch(q, L4_ids)]
        for wl_id in wl_clients:
            # Delete the ranker reports for those L5s tests given by client
            q = "DELETE FROM eg_%s_ranker WHERE test_id = ANY($1::int[]);" % wl_id
            await connection.execute(q, L5_ids)
            # Delete the test session for those L5s tests given by client
            q = "DELETE FROM eg_%s_test_session WHERE test_id = ANY($1::int[]);" % wl_id
            await connection.execute(q, L5_ids)
            # Delete the user report for those L5s tests given by client
            q = "DELETE FROM eg_%s_user_report WHERE test_id = ANY($1::int[]);" % wl_id
            await connection.execute(q, L5_ids)
            # Delete any question reported by the user
            q = "DELETE FROM eg_%s_report_question WHERE test_id = ANY($1::int[]);" % wl_id
            await connection.execute(q, L5_ids)
            if wl_id == 1:
                # If its privileged client delete from analytics table as well
                q = "DELETE FROM eg_1_question_input_analytics WHERE test_id = ANY($1::int[]);"
                await connection.execute(q, L5_ids)
            # Delete L4s imported by client
            q = "DELETE FROM eg_%s_section_subscription WHERE ID = ANY($1::int[]) AND level=4;" % wl_id
            await connection.execute(q, L4_ids)
        # Delete L5s from global table
        q = '''
            DELETE FROM eg_analytics_freshdesk_ticket_status WHERE freshdesk_ticket_id IN (
                SELECT freshdesk_ticket_id
                FROM eg_freshdesk_ticket_insight
                WHERE l5_id = ANY($1::int[])
            );
            '''
        await connection.execute(q, L5_ids)
        q = "DELETE FROM eg_all_imports WHERE L5_id = ANY($1::int[]);"
        await connection.execute(q, L5_ids)
        q = "DELETE FROM eg_freshdesk_ticket_insight WHERE l5_id = ANY($1::int[]);"
        await connection.execute(q, L5_ids)
        q = "DELETE FROM eg_temp_test_to_solve_passage_conflict WHERE ID = ANY($1::int[]);"
        await connection.execute(q, L5_ids)
        q = "DELETE FROM eg_test_meta WHERE ID = ANY($1::int[]);"
        await connection.execute(q, L5_ids)
        q = "DELETE FROM eg_tests WHERE ID = ANY($1::int[]);"
        await connection.execute(q, L5_ids)
        # Delelet from re-ordering tracking table
        q = "DELETE FROM eg_tracking_exams_reordering WHERE section_id = ANY($1::int[]);"
        await connection.execute(q, L4_ids)
        # Delete L4s from global table
        q = "DELETE FROM eg_sections WHERE ID = ANY($1::int[]) AND level=4;"
        await connection.execute(q, L4_ids)

    async def delL3(L3_ids):
        ############## Checks ################
        if isinstance(L3_ids, int):
            L3_ids = [L3_ids]
        elif isinstance(L3_ids, list):
            pass
        else:
            raise Exception
        #######################################
        # STEP 1: Delete from package mapping
        q = "DELETE FROM eg_l3_id_package_map WHERE l3_id = ANY($1::int[]);"
        await connection.execute(q, L3_ids)
        # STEP 2: Delete if L3 package existed
        q = '''
            SELECT EP.ID
            FROM eg_exam_packages AS EP
            INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id = EP.ID
            WHERE EP.level_applicable=3 AND EPMT.section_id = ANY($1::int[]);
            '''
        packages = [_['id'] for _ in await connection.fetch(q, L3_ids)]
        if packages:
            q = "DELETE FROM eg_examid_package_map_theoretical WHERE package_id = ANY($1::int[]);"
            await connection.execute(q, packages)
            q = "DELETE FROM eg_coupongroup_package_map WHERE package_id = ANY($1::int[]);"
            await connection.execute(q, packages)
            for wl_id in wl_clients:
                q = "DELETE FROM eg_%s_exam_package_wl_client WHERE ID = ANY($1::int[]);" % wl_id
                await connection.execute(q, packages)
            q = "DELETE FROM eg_exam_packages WHERE ID = ANY($1::int[]);"
            await connection.execute(q, packages)
        # STEP 3: Get all L4s of the L3
        q = "SELECT ID FROM eg_sections WHERE level = 4 AND parent_id = ANY($1::int[]);"
        L4_ids = [_['id'] for _ in await connection.fetch(q, L3_ids)]
        # STEP 4: Delete L4s
        await delL4(L4_ids)
        # STEP 5: Delete L3s imported by client
        for wl_id in wl_clients:
            q = "DELETE FROM eg_%s_section_subscription WHERE ID = ANY($1::int[]) AND level=3;" % wl_id
            await connection.execute(q, L3_ids)
        # STEP 6: Delete if it existed reordering tracking in table
        q = "DELETE FROM eg_tracking_exams_reordering WHERE section_id = ANY($1::int[]);"
        await connection.execute(q, L3_ids)
        # STEP 7: Delete L3 from global table
        q = "DELETE FROM eg_sections WHERE ID = ANY($1::int[]) AND level=3;"
        await connection.execute(q, L3_ids)

    async def delL2(L2_ids):
        ############## Checks ################
        if isinstance(L2_ids, int):
            L2_ids = [L2_ids]
        elif isinstance(L2_ids, list):
            pass
        else:
            raise Exception
        #######################################
        # STEP 1: Get all L3s of the L2
        q = "SELECT ID FROM eg_sections WHERE level = 3 AND exam_id = ANY($1::int[]);"
        L3_ids = [_['id'] for _ in await connection.fetch(q, L2_ids)]
        # STEP 2: Delete L3s
        await delL3(L3_ids)
        # STEP 3: Delete L2s
        for wl_id in wl_clients:
            # Delete L2 imported by client
            q = "DELETE FROM eg_%s_exam_subscription WHERE ID = ANY($1::int[]) AND level=2;" % wl_id
            await connection.execute(q, L2_ids)
        # Delete L2 from global table
        q = "DELETE FROM eg_exams WHERE ID = ANY($1::int[]) AND level=2;"
        await connection.execute(q, L2_ids)

    if level == 2:
        await delL2(lid)
    elif level == 3:
        await delL3(lid)
    elif level == 4:
        await delL4(lid)
    else:
        print('@@ ERROR: WRONG LEVEL @@')
        raise Exception


async def main():
    # Interpret
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_whitelabel_clients;"
            wl_clients = [_['id'] for _ in await connection.fetch(q)]
            await delLevel(connection, wl_clients, 3, 43697)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())