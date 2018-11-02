'''
The idea of this utility is to clean the TCY text occuring in q_string and q_option
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, re, time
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


async def display_in_general_tcy_presence(BANNED_L5_section_ids):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    ################################
    NAME_FILTERING = {
        'TCY': 'EDUGORILLA',
    }
    ################################
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_tests WHERE section_id != ALL($1::int[]);"
            L5_ids = await connection.fetch(q, BANNED_L5_section_ids)
            overall_state = ""
            for idx_L5, L5 in enumerate(L5_ids):
                q = "SELECT qdata, answer FROM eg_tests WHERE ID=$1;"
                res = await connection.fetchrow(q, L5['id'])
                qdata = json.loads(res['qdata'])
                per_id_state = ""
                for idx_sec, sec in enumerate(qdata['sec_details']):
                    for que in sec['sec_questions']:
                        q_string = que['q_string']
                        q_option = que['q_option']
                        for key in NAME_FILTERING:
                            if key.lower() in q_string.lower():
                                msg = '\n >> MATCH q_string\n' + q_string
                                print(msg)
                                per_id_state += msg
                            for idx_opt, opt in enumerate(q_option):
                                if key.lower() in opt.lower():
                                    msg = '\n >> MATCH opt %s\n' % idx_opt + opt
                                    per_id_state += msg
                                    print(msg)
                if per_id_state:
                    per_id_state += "\n===========================\n"
                    overall_state += per_id_state
                if idx_L5 % 100 == 0:
                    print("Progress:", round(idx_L5/len(L5_ids)*100, 2), end='\r')
            print("Progress: 100", " "*10)

            with open('x.txt', 'w') as f:
                f.write(overall_state)


async def main(BANNED_L5_section_ids):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    def replace_logic(orig_sentence):
        '''
        Regex pattern is inspired from examples like below:
            Examples:
                > "....Read all characters from TCY.c and display on scr...."
                > "<font face=Arial size=2>Tcy t1;</font>"
                > "<font face=Arial size=2>TCYonline</font>"
                > "<font face=Arial size=2>TCYonline+6</font>"
                > "<font face=Arial size=2>TCYonline9</font>"
                > "....=fopen(&quot;TCY.c&quot;,&quot;r&quot;)...."
        Here we look for complete word matches having either "tcy" or "tcyonline" as subpart in case insesitive way.
        Ones its decide, they are translated into letter case specific, "ABC" and "ABCNOLINE"
        E.g.: 
            't TcY(int n)</font><br /><font face=Arial size=2>{</font><br /><font face=Arial size=2>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; n=n*5;</font><br /><font TCyOnline'

            becomes

            't AbC(int n)</font><br /><font face=Arial size=2>{</font><br /><font face=Arial size=2>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; n=n*5;</font><br /><font ABcNoline'
        '''
        sentence = orig_sentence
        # This makes sure that the replaced string is of same case as that of matched string: TcY -> AbC
        regex_pattern = r"\b(tcy)[\d\+]*\b|\b(tcyonline)[\d\+]*\b"
        matches = re.finditer(regex_pattern, sentence, re.IGNORECASE)
        for mat in matches:
            if mat.group(1):
                target_word = "ABC"
                target_translation = [target_word[idx] if char.isupper() else target_word[idx].lower() for idx, char in enumerate(mat.group(1))]
                sentence = sentence[:mat.span()[0]] + ''.join(target_translation) + sentence[mat.span()[1]:]
            elif mat.group(2):
                target_word = "ABCNOLINE"
                target_translation = [target_word[idx] if char.isupper() else target_word[idx].lower() for idx, char in enumerate(mat.group(2))]
                sentence = sentence[:mat.span()[0]] + ''.join(target_translation) + sentence[mat.span()[1]:]

        # General print for html review
        if sentence != orig_sentence:
            with open('sentence_original.txt', 'a') as f:
                f.write(orig_sentence + '\n\n')
            with open('sentence_afterfix.txt', 'a') as f:
                f.write(sentence + '\n\n')
            print(("# %s\n--------\n%s\n==========\n\n" % (orig_sentence, sentence)).replace('\n','<br>'))
        return sentence

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_tests WHERE section_id != ALL($1::int[]);"
            L5_ids = await connection.fetch(q, BANNED_L5_section_ids)
            last_update = time.time()
            for idx_L5, L5 in enumerate(L5_ids):
                # Get data
                q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                res = await connection.fetchrow(q, L5['id'])
                # Clean
                qdata = json.loads(res['qdata'])
                for sec in qdata['sec_details']:
                    for que in sec['sec_questions']:
                        que['q_string'] = replace_logic(que['q_string'])
                        que['q_option'] = [replace_logic(opt) for opt in que['q_option']]
                # Update into database
                qdata = json.dumps(qdata)
                q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                await connection.execute(q, qdata, L5['id'])
                if time.time() - last_update > 2:
                    last_update = time.time()
                    print('Progress:', round(idx_L5/len(L5_ids)*100, 2), end='\r')
            print('Progress:', 100, ' '*50)


if __name__ == '__main__':
    # These section ids belong to the Olympiad section, whicg arent yet visible. So they can have urls having tcy online in them
    BANNED_L5_section_ids = [14214, 14215, 14217, 14218, 14221, 14222, 14224, 14225, 14229, 14231, 14232, 14235]

    loop = asyncio.get_event_loop()
    if 1:
        # Display for general info of occurences of TCY. This just for analyzing patterns, and bound to have non-meaningful cases like "bankruptcy"
        loop.run_until_complete(display_in_general_tcy_presence(BANNED_L5_section_ids))
    else:
        loop.run_until_complete(main(BANNED_L5_section_ids))