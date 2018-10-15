from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict

dotenv_path = join(dirname(__file__), '../.env')
load_dotenv(dotenv_path)


import asyncpg
import json
import asyncio
from fractions import Fraction


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def marks_varialtions():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    OVERALL_L5s = set()
    insight = {'q_mark': set(), 'neg_mark': set()}
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ET.ID FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID WHERE ETM.origin_source=2;"
            L5_ids = [i['id'] for i in await connection.fetch(q)]
            batch_size, N = 500, len(L5_ids)
            for st_idx in range(0, len(L5_ids), batch_size):
                print("Progress:", round(st_idx/N*100, 2), end='\r')
                q = "SELECT ID, qdata FROM eg_tests WHERE ID = ANY($1::int[]);"
                L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + batch_size])
                for L5 in L5s:
                    print(repr(L5['id']))
                    if L5['id'] != 3401:
                        continue
                    OVERALL_L5s.add(L5['id'])
                    qdata = json.loads(L5['qdata'])
                    for sec in qdata['sec_details']:
                        q_mark, neg_mark = sec['q_mark'], sec['neg_mark']
                        insight['q_mark'].add(q_mark)
                        print(q_mark)
                        insight['neg_mark'].add(neg_mark)
            print("Progress: 100", " "*20)
    print(len(OVERALL_L5s))
    insight['q_mark'] = list(insight['q_mark'])
    insight['neg_mark'] = list(insight['neg_mark'])
    print(json.dumps(insight, indent=4))


async def main():
    #######################################
    # Decimal to Rational number mapping so as to follow precise marking evaluation & total marks
    DECIMAL_RATIONAL_NUMBER_MAP = {
        1.33: Fraction(4, 3),
        1.3333: Fraction(4, 3),
        0.33: Fraction(1, 3),
        0.3333: Fraction(1, 3)
    }
    def dec_rational_bridge(x):
        if x in DECIMAL_RATIONAL_NUMBER_MAP:
            return DECIMAL_RATIONAL_NUMBER_MAP[x]
        return Fraction(x)
    #######################################
    def get_orig_ordered_data(sect_data):
        ordered_data = OrderedDict()
        for k1 in sorted(sect_data.keys()):
            ordered_data[k1] = OrderedDict()
            for k2 in sorted(sect_data[k1].keys()):
                ordered_data[k1][k2] = sect_data[k1][k2]
        return json.dumps(ordered_data)
    #######################################

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            '''
            Until some errors are fixed, we cannot do it for all test papers, as key errors will arise
                > Key errors arise because when converting from sec_name to sec_id, same name lead to key error
            '''
            q = "SELECT ET.ID FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID;"
            L5_ids = [i['id'] for i in await connection.fetch(q)]
            batch_size, N = 500, len(L5_ids)
            for st_idx in range(0, len(L5_ids), batch_size):
                print("Progress:", round(st_idx/N*100, 2), end='\r')
                q = "SELECT ID, qdata, sect_data FROM eg_tests WHERE ID = ANY($1::int[]);"
                L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + batch_size])
                for L5 in L5s:
                    try:
                        qdata = json.loads(L5['qdata'])
                        sect_data = json.loads(L5['sect_data'])
                        or_1 = get_orig_ordered_data(sect_data)
                        for sec in qdata['sec_details']:
                            q_mark = sec['q_mark']
                            total_marks = len(sec['sec_questions']) * dec_rational_bridge(q_mark)
                            sect_data[sec['sec_id']]['q_mark'] = round(total_marks)
                        or_2 = get_orig_ordered_data(sect_data)
                        sect_data = json.dumps(sect_data)
                        if or_1 != or_2:
                            print(or_1, '\n-------------------\n', or_2, '\n===========================\n')
                            q = "UPDATE eg_tests SET sect_data=$1 WHERE ID=$2;"
                            await connection.execute(q, sect_data, L5['id'])
                    except KeyError:
                        pass

            print("Progress: 100", " "*20)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 1:
        loop.run_until_complete(main())
    else:
        loop.run_until_complete(marks_varialtions())

