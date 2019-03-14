'''
The main idea behind this utility is to dump the ID from "eg_tests" which have unicode escape sequence.
Many escape sequences are valid, but many are invalid, because the original js file encoding was not "utf8".

So I wrote a utility in tcy repository "dumpQdata.py", which basically analyes the dump produced by PHASE 1 of this file.
It then checks the original JS file for it true encoding, converts it into UTF8, so that node can read it, and then passes through,
the usual "exam_dump.js" which create the dump for PHASE 2 for "dumpQdata.py", which then creates the dump for PHASE 2 of "test_qdata_fixes_unicode.py".

This script also takes care of the fact, that actual question and options string existing in database would have absolute paths pointing to some unique file.
So while replacing the string, this is taken care by the function "replacePreserveDataLinks()", which compares the old & new string and keeps the data
link preserved.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, re, time, pickle
import asyncio


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}

PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def check_file_with_unicode_hex():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    def bytesStringReplace(x):
        x = repr(x)
        match = re.search(r"(\\x[a-fA-F0-9][a-fA-F0-9])+", x)
        if match:
            x[:match.span()[0]] + match.group(0).encode('latin1').decode('utf8') + y[match.span()[1]:]

    hex_present_files = 0
    last_update = time.time()
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_tests;"
            L5_ids = [i['id'] for i in await connection.fetch(q)]

            for idx_L5, L5_id in enumerate(L5_ids):
                q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                qdata = json.loads(await connection.fetchval(q, L5_id))

                hex_present = False
                for idx_sec, sec in enumerate(qdata['sec_details']):
                    for idx_que, que in enumerate(sec['sec_questions']):
                        q_string = que['q_string']
                        q_option = que['q_option']
                        match = re.findall(r"(\\x[a-fA-F0-9][a-fA-F0-9])+", repr(q_string))
                        if match:
                            '''
                            with open('encoding_test.txt', 'a', encoding='utf-8') as f:
                                print(repr(q_string))
                                q_string.encode('latin1').decode('utf-8')
                                f.write("{0}\n-----------\n{1}\n=================\n\n".format("", ""))
                            '''
                            print("L5_id: %s, Sec_name: %s, Q_no:%s" % (L5_id, sec['sec_name'], idx_que+1))
                            print('===================')
                            print(repr(q_string.encode()))
                            print('===================\n')
                            hex_present = True
                            break
                    if hex_present:
                        break
                if hex_present:
                    hex_present_files += 1

                if time.time() - last_update > 2:
                    last_update = time.time()
                    print("Progress: %s | Present Count: %s" % (round(idx_L5/len(L5_ids)*100, 2), hex_present_files), ' '*10, end='\r')

    print(' '*50, end='\r')
    print('Total files with hex:', hex_present_files)


async def main(phase, BANNED_L5_section_ids):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # VERSION UPDATE: "origin_source" idea has changed. New column "origin_wl_id" is added. Refer to "util/createTables.py"
            q = "SELECT ET.ID FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID WHERE ET.section_id != ALL($1::int[]) AND ETM.origin_source = 19;"
            L5_ids = [i['id'] for i in await connection.fetch(q, BANNED_L5_section_ids)]

            if phase == 'PHASE_1':
                PHASE_1_DS = dict()
                last_update = time.time()
                for idx_L5, L5_id in enumerate(L5_ids):
                    q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                    qdata = json.loads(await connection.fetchval(q, L5_id))

                    hex_present = False
                    for sec in qdata['sec_details']:
                        hex_present = re.findall(r"(\\x[a-fA-F0-9][a-fA-F0-9])+", sec['sec_name'])
                        for que in sec['sec_questions']:
                            q_string = que['q_string']
                            q_option = que['q_option']
                            hex_present = re.findall(r"(\\x[a-fA-F0-9][a-fA-F0-9])+", repr(q_string))
                            if not hex_present:
                                hex_present = any(map(lambda x: re.findall(r"(\\x[a-fA-F0-9][a-fA-F0-9])+", repr(x)), q_option))
                            if hex_present:
                                break

                    if hex_present:
                        PHASE_1_DS[L5_id] = qdata['test_id']

                    if time.time() - last_update > 2:
                        last_update = time.time()
                        print("Progress:", round(idx_L5/len(L5_ids)*100, 2), " "*10, end='\r')
                print(" "*50, end='\r')
                print("Progress: 100")

                print('Files with hex:', len(PHASE_1_DS.keys()))
                print('Pure Files:', len(L5_ids)-len(PHASE_1_DS.keys()))

                with open('PHASE1_DS.dat', 'wb') as f:
                    pickle.dump(PHASE_1_DS, f)

    if phase == 'PHASE_2':
        def replacePreserveDataLinks(node_string, database_string, txx):
            regex = "[\w.+()&-]+\/[\w.]+"
            '''
            Capturing groups:
                For JS File string:
                    1. (http[\w:\/\/.]+tcyonline\.com\/(onlinetest\/%s|latex\/[\w%.\?=]+))
                        1.1. onlinetest\/[\w.+()&-]+\/[\w.]+
                        1.2. latex\/[\w%.?=]+
                            Allowed characters in regex:
                                \w
                                .
                                +
                                ?
                                =
                            E.g: 
                                https://www.tcyonline.com/latex/index.php?q=%5Cfrac%7B19%7D%7B58%7D%5C%3A%20of%20%5Cfrac%7B4%7D%7B10%7D%5C%3A%20of%20%5C%3A%201015
                    2. (\/onlinetest\/[\w.+()&-]+\/[\w.]+)

                    3. [\w.+()&-]+\/[\w.]+
                        Above regex can have following characters in parent part:
                            \w
                            .
                            &
                            -
                            +
                            (
                            )
                        E.g:
                            1. https://www.tcyonline.com/onlinetest/+2level(50)/wbqf53363_900.png

                For DB string:
                    > Things should be obvious with: /[\w]+\/[\w.?%=]+

                    1. [\w.]+
                        This is known to be a hexadecimal. Also in some cases "." appears. So it handles those cases.

                    2. [\w.?%=]+
                        Earlier only r"[\w.]" was used  in this part to accomodate hexadecimal and extension "."
                        But then some urls were encountered that were not properly formed from tcy URL like below:
                            https://testseries.edugorilla.com/static/media/qdump/4ed6e7337ab0fb1b7b19b23c7880f825/d32b0a8dd443840d24a7c707058e9614.php?q=%5cfrac%7b19%7d%7b58%7d%5c%3a%20of%20%5cfrac%7b4%7d%7b10%7d%5c%3a%20of%20%5c%3a%201015 

                        This is actually an incorrect conversion of URL occuring in JS File string
            '''

            dom1 = r"(http[\w:\/\/.]+tcyonline\.com\/(onlinetest\/{0}|latex\/[\w%.?=]+))|(\/onlinetest\/{0})".format(regex)
            dom2 = r"https\:\/\/testseries\.edugorilla\.com\/static\/media\/qdump\/[\w.]+\/[\w.?%=]+"

            node_matches = [next(filter(None, i)) for i in re.findall(dom1, node_string) if i]    # Because of 2 groups in regex, 1 will be empty and other present.
            database_matches = re.findall(dom2, database_string)

            # This check ensures that any tcyonline similar occurence doesn't bypass given regex, so we are safe about the nature of expression
            if 'tcyonline.com' in node_string and not node_matches:
                print('Unknown regex || node_string:', txx)
                print(node_string.encode())
                print('-------------')
                print(database_string.encode())
                print('=============\n')
                return database_string

            # This check ensures that any testseries.edugorilla.com similar occurence doesn't bypass given regex, so we are safe about the nature of expression
            if 'testseries.edugorilla.com' in database_string and not database_matches:
                print('Unknown regex || database_string:', txx)
                print(node_string.encode())
                print('-------------')
                print(database_string.encode())
                print('=============\n')
                return database_string

            # Ensures that all matches occur analogously in both strings
            if len(node_matches) != len(database_matches):
                print('$$$$$$$$$$$$\nError')
                print(node_string, '\n', node_matches, '\n@@@@@@@@@@@@@@@')
                print(database_string, '\n', database_matches, '\n************', '\n')
                return database_string

            # Start replacement
            node_string_original = node_string
            for idx in range(len(node_matches)):
                node_string = node_string.replace(node_matches[idx], database_matches[idx])

            #print(node_string_original.encode(), '\n*****\n', database_string.encode(), '\n^^^^^^^^^^^^^^\n', sep='')
            return node_string

        with open('PHASE2_DS.dat', 'rb') as f:
            PHASE2_DS = pickle.load(f)

        N, last_update = len(PHASE2_DS.keys()), time.time()
        #print(json.dumps(PHASE2_DS, indent=4))
        async with pool.acquire() as connection:
            async with connection.transaction():
                for idx_L5, L5_id in enumerate(PHASE2_DS):

                    # Read data from database
                    q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                    qdata = json.loads(await connection.fetchval(q, int(L5_id)))

                    # Modify Data
                    for idx_sec, sec in enumerate(qdata['sec_details']):
                        sec['sec_name'] = PHASE2_DS[L5_id][idx_sec]['sec_name']
                        for idx_que, que in enumerate(sec['sec_questions']):
                            node_qdata = PHASE2_DS[L5_id][idx_sec]['sec_questions'][idx_que][0]
                            node_qoption = PHASE2_DS[L5_id][idx_sec]['sec_questions'][idx_que][1]
                            que['q_string'] = replacePreserveDataLinks(node_string=node_qdata, database_string=que['q_string'], txx="qstring")
                            que['q_option'] = [replacePreserveDataLinks(node_string=node_qoption[idx_opt], database_string=opt, txx="qoption") for idx_opt, opt in enumerate(que['q_option'])]

                    # Update Database
                    qdata = json.dumps(qdata)

                    q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                    await connection.execute(q, qdata, int(L5_id))

                    if time.time() - last_update > 0.5:
                        last_update = time.time()
                        print("Progress:", round(idx_L5/N*100, 2), " "*10, end='\r')

                print(" "*50, end='\r')
                print("Progress: 100")


if __name__ == '__main__':
    # These section ids belong to the Olympiad section, whicg arent yet visible. So they can have urls having tcy online in them
    BANNED_L5_section_ids = [14214, 14215, 14217, 14218, 14221, 14222, 14224, 14225, 14229, 14231, 14232, 14235]

    phase = 'PHASE_2'
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(phase, BANNED_L5_section_ids))
