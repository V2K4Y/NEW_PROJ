'''
This utility is meant to duplicate existing L4, L5 to create new tests from it.
Right now its also copying the patterns descibed by the task at hand when the script was created.
But in time, it can be modified to a general utility.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio, json
import re
from collections import OrderedDict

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


async def privilegeClientL1L2L3L4Creation(connection, new_id_level, new_id, parent_id):
    '''
    Auto-subscribe all WL client with newly created ID, only if its immediate parent was in their subscription list.
    If parent is missing, this implies that the client is not interested in that type of exams.
    '''
    # Get all WL client ids except the whitelabel_priviledge_client_id
    q = "SELECT ID, domain FROM eg_whitelabel_clients WHERE ID = $1;"
    wl_clients = await connection.fetch(q, int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')))
    # Update their subscription lists. Below query combines search and insert into the same.
    # Thus, looks bad, but the fact that it will have to be iterated over all the clients, makes it worthy
    if new_id_level in [1, 2]:
        for wlc in wl_clients:
            # Insert only if parent exist
            q = '''
                INSERT INTO eg_%s_exam_subscription(id, level)
                SELECT $1, $2
                WHERE EXISTS(
                    SELECT ID FROM eg_%s_exam_subscription WHERE ID=$3 AND level=$4
                );
                ''' % (wlc['id'], wlc['id'])
            await connection.execute(q, new_id, new_id_level, parent_id, new_id_level-1)
    elif new_id_level == 3:
        for wlc in wl_clients:
            # Insert only if parent exist
            q = '''
                INSERT INTO eg_%s_section_subscription(id, level)
                SELECT $1, $2
                WHERE EXISTS(
                    SELECT ID FROM eg_%s_exam_subscription WHERE ID=$3 AND level=$4
                );
                ''' % (wlc['id'], wlc['id'])
            await connection.execute(q, new_id, new_id_level, parent_id, new_id_level-1)
    elif new_id_level == 4:
        for wlc in wl_clients:
            # Insert only if parent exist
            q = '''
                INSERT INTO eg_%s_section_subscription(id, level)
                SELECT $1, $2
                WHERE EXISTS(
                    SELECT ID FROM eg_%s_section_subscription WHERE ID=$3 AND level=$4
                );
                ''' % (wlc['id'], wlc['id'])
            await connection.execute(q, new_id, new_id_level, parent_id, new_id_level-1)


async def main(db_commit, verbose=False):
    '''
    Pay absolute attention to the fact that the function: "privilegeClientL1L2L3L4Creation()" has been modified
    to updated for all clients.
    Its line:
            "SELECT ID, domain FROM eg_whitelabel_clients WHERE ID != $1;"
    is changed to
            "SELECT ID, domain FROM eg_whitelabel_clients;"
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    test_ids_to_copy = [
        (12423, 'UGC NET (Paper 1) Mock - 1', 15562),
        (12424, 'UGC NET (Paper 1) Mock - 2', 15563),
        (12425, 'UGC NET (Paper 1) Mock - 3', 15564)
        ]

    def getNewName(pat, curr_name):
        match = re.search(pat.replace('(', '\(').replace(')', '\)').replace('%', '(\d+)'), curr_name)
        span, val = match.span(1), match.group(1)
        new_name = curr_name[:span[0]] + str(int(val)+3) + curr_name[span[1]:]
        return new_name

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT E.ID, E.exam_name, E.parent_id FROM eg_exams AS E
                INNER JOIN eg_1_exam_subscription AS ES ON ES.ID = E.ID
                WHERE E.parent_id=125 AND E.ID != 589 AND E.level=2;
                '''
            L2s = await connection.fetch(q)
            for l2 in L2s:
                #if verbose: print('>>', l2)
                q = "SELECT * FROM eg_sections WHERE exam_id=$1 AND level=3;"
                L3s = await connection.fetch(q, l2['id'])
                l3_id_of_choice = None
                for l3 in L3s:
                    if l3['section_name'] == 'Paper I':
                        l3_id_of_choice = l3['id']

                if l3_id_of_choice is None:
                    q = "INSERT INTO eg_sections(section_name, exam_id, popularity, level, origin_wl_id) VALUES($1, $2, $3, $4, $5) RETURNING ID;"
                    if 1:
                        l3_id_of_choice = await connection.fetchval(q, 'Paper I', l2['id'], -1, 3, 1)
                        await privilegeClientL1L2L3L4Creation(connection, 3, l3_id_of_choice, l2['id'])
                else:
                    if verbose: print('>> L3 exists with that name', l2)
                    # If L3 existed by that name, rename all existing L4, L5
                    patterns_to_try = ['UGC NET (Paper 1) Mock - %', 'UGC NET Mock - %', 'UGC NET (Paper I) Mock - %']
                    pattern_matched = False
                    for pat in patterns_to_try:
                        q = "SELECT * FROM eg_sections WHERE section_name LIKE $1 AND parent_id=$2 AND level=4 ORDER BY popularity;"
                        L4s = await connection.fetch(q, pat, l3_id_of_choice)
                        if L4s:
                            pattern_matched = True
                            for l4 in L4s:
                                # Rename L4s
                                curr_name = l4['section_name']
                                new_name = getNewName(pat, curr_name)
                                if verbose: print('  |', curr_name, '-->', new_name)
                                if db_commit:
                                    q = "UPDATE eg_sections SET section_name=$1 WHERE ID=$2;"
                                    await connection.execute(q, new_name, l4['id'])
                                # Rename L5s
                                q = "SELECT * FROM eg_tests WHERE test_name LIKE $1 AND section_id=$2;"
                                L5 = await connection.fetchrow(q, pat, l4['id'])
                                if not L5:
                                    raise Exception
                                else:
                                    curr_name = L5['test_name']
                                    new_name = getNewName(pat, curr_name)
                                    if verbose: print('     |', curr_name, '-->', new_name)
                                    if db_commit:
                                        q = "UPDATE eg_tests SET test_name=$1 WHERE ID=$2;"
                                        await connection.execute(q, new_name, L5['id'])
                            break
                    if not pattern_matched:
                        print('l3_id_of_choice', l3_id_of_choice)
                        raise Exception

                q = "SELECT MIN(popularity) FROM eg_sections WHERE parent_id=$1 AND origin_wl_id=1;"
                min_popularity = await connection.fetchval(q, l3_id_of_choice)
                if min_popularity is None:
                    min_popularity = 1

                print(min_popularity)

                for idx, tid in enumerate(test_ids_to_copy):
                    if db_commit:
                        q = "INSERT INTO eg_sections(section_name, parent_id, exam_id, popularity, level, origin_wl_id) VALUES($1, $2, $3, $4, $5, $6) RETURNING ID;"
                        l4_id = await connection.fetchval(q, tid[1], l3_id_of_choice, l2['id'], min_popularity-3+idx, 4, 1)
                        await privilegeClientL1L2L3L4Creation(connection, 4, l4_id, l3_id_of_choice)
                        q = '''
                            INSERT INTO eg_tests(test_name, qdata, answer, sect_data, duration, section_id, sol_passage)
                                SELECT $1, qdata, answer, sect_data, duration, $2, sol_passage
                                FROM eg_tests WHERE ID = $3
                            RETURNING ID;
                            '''
                        l5_id = await connection.fetchval(q, tid[1], l4_id, tid[0])
                        q = '''
                            INSERT INTO eg_test_meta(ID, test_submitted_count, test_free, visible, origin_source, popularity, lang_supported, origin_wl_id, date_created, 
                                custom_features, has_passage, qp_percent, qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, 
                                qc_review_completed, qc_review_pass_count, last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, 
                                test_qc_pass, last_date_marks_updated, total_question_count, topic_wise_test, topic_wise_created_test_configuration, has_sol_passage)
                                SELECT $1, test_submitted_count, test_free, visible, origin_source, popularity, lang_supported, origin_wl_id, date_created, 
                                    custom_features, has_passage, qp_percent, qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, 
                                    qc_review_completed, qc_review_pass_count, last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, 
                                    test_qc_pass, last_date_marks_updated, total_question_count, topic_wise_test, topic_wise_created_test_configuration, has_sol_passage
                                FROM eg_test_meta WHERE ID = $2;
                            '''
                        await connection.execute(q, l5_id, tid[0])


if __name__ == '__main__':
    '''
    Pay absolute attention to the fact that the function: "privilegeClientL1L2L3L4Creation()" has been modified
    to updated for all clients.
    Its line:
            "SELECT ID, domain FROM eg_whitelabel_clients WHERE ID != $1;"
    is changed to
            "SELECT ID, domain FROM eg_whitelabel_clients;"
    '''
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=True))