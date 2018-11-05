
from dotenv import load_dotenv
from os import getenv, makedirs
from os.path import dirname, join, exists
import requests
from collections import OrderedDict
from werkzeug.utils import secure_filename

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, time, sys
import asyncio
from bs4 import BeautifulSoup
import threading, queue

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


def getL3OnTcyPerUrl(url, json_path, verbose=False):
    def getAllHtml(func, iterator):
        req = lambda q, x: q.put((x, requests.get(x).text))
        urls = list(map(func, iterator))
        q = queue.Queue()
        threads = []
        for url in urls:
            t = threading.Thread(target=req, args=(q, url))
            threads.append(t)
        for t in threads: t.start()
        for t in threads: t.join()
        htmls = []
        while not q.empty():
            htmls.append(q.get())
        return dict(htmls)

    getUrl = lambda y: 'https://www.tcyonline.com' + y.find('a').get('onclick').split("('")[1].split("')")[0].split(',')[0][:-1]


    INSIGHT = dict()
    L1_html = requests.get(url).text
    L1_soup = BeautifulSoup(L1_html, "lxml")

    if L1_soup.select('ul.slider.myslider'):
        L2_objs = L1_soup.select('ul.slider.myslider')[0].findAll('li')
        L2_htmls = getAllHtml(getUrl, L2_objs)
    else:
        # For L1 that have no L2s
        L2_objs = [None]
    
    for L2_obj in L2_objs:
        if L2_obj is None:
            # For sections that have no sub exams
            L2_name = L1_soup.select('span.allCat.selectedCat')[0].get('title')
            L3_objs = L1_soup.findAll('div', {'class': 'quant-block'})
        else:
            L2_name = L2_obj.find('a').text.strip()
            L2_url = getUrl(L2_obj)
            L2_html = BeautifulSoup(L2_htmls[L2_url], "lxml")
            L3_objs = L2_html.findAll('div', {'class': 'quant-block'})

        INSIGHT[L2_name] = dict()
        if verbose: print('>>', L2_name.encode())

        # Skip the last L3 as it alwaays corresponds to "All Tests"
        for L3_obj in L3_objs[:-1]:
            L3_name = L3_obj.find('a').get('title').strip()
            L3_hafling = L3_obj.find('a').text.strip()
            INSIGHT[L2_name][L3_hafling] = L3_name
            print('\t', L3_hafling.encode(), '-->', L3_name.encode())

    with open(json_path, 'w', encoding='utf-8') as f:
        f.write(json.dumps(INSIGHT, indent=3))


async def showNamesWithDot():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
            SELECT
                L1.ID as L1_id, L1.exam_name AS L1_name, L2.exam_name AS L2_name, L3.total
            FROM
                eg_exams AS L1
            INNER JOIN
                eg_exams AS L2
            ON
                L2.parent_id = L1.ID
            INNER JOIN (
                SELECT
                    exam_id, COUNT(1) AS total
                FROM
                    eg_sections
                WHERE
                    section_name LIKE '%...%'
                AND
                    level=3
                GROUP BY
                    exam_id
            ) AS L3
            ON
                L3.exam_id = L2.ID
            AND
                L2.level=2
            AND
                L1.level=1
            ORDER BY
                total DESC;
            '''


async def perL1DbUpdate(L1_id, json_path, db_commit):
    with open(json_path, 'r', encoding='utf-8') as f:
        raw_data = json.loads(f.read())

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
            L2s = await connection.fetch(q, L1_id)
            for L2 in L2s:
                L2_name = L2['exam_name']
                if L2['exam_name'] not in raw_data:
                    print(' | Skipped L2_name:', L2_name)
                    continue
                q = "SELECT ID, section_name FROM eg_sections WHERE exam_id=$1 AND level=3 AND section_name LIKE '%...%';"
                L3s = await connection.fetch(q, L2['id'])
                for L3 in L3s:
                    L3_true_name = raw_data[L2_name].get(L3['section_name'], None)
                    if L3_true_name is None:
                        print('ERROR: Halfling name not found in raw')
                        sys.exit()
                    print('Hafling matched:', L3['section_name'], '-->', L3_true_name)
                    if db_commit:
                        q = "UPDATE eg_sections SET section_name=$1 WHERE ID=$2;"
                        await connection.execute(q, L3_true_name, L3['id'])


async def main(DMP_PATH, BATCHES, db_commit):
    for bat in BATCHES:
        print('##', bat[1])
        json_path = "%s/%s.txt" % (DMP_PATH, secure_filename(bat[1]))
        await perL1DbUpdate(bat[0], json_path, db_commit)
        print('======================================\n')


if __name__ == '__main__':
    BATCHES = [
        [75, 'Civil Services (Prelims)', 'https://www.tcyonline.com/exam-preparation-free-online-upsc-preparation-test-and-study-material/100242/civil-services-prelims'],
        [73, 'CHSL (Combined Higher Secondary Level)', 'https://www.tcyonline.com/exam-preparation/798425/ssc-chsl-combined-higher-secondary-level'],
        [90, 'Teachers Eligibility Test (CTET/TET)', 'https://www.tcyonline.com/exam-preparation/779422/teachers-eligibility-test-ctet-tet'],
        [105, 'Placement Papers', 'https://www.tcyonline.com/exam-preparation-placement-papers-it-companies-railways-banks/100266/placement-papers'],
        [317, 'MCA Entrance', 'https://www.tcyonline.com/exam-preparation-mca-entrance-exam-papers-mca-study-material/100001/mca-entrance'],
        [242, 'CA Foundation', 'https://www.tcyonline.com/exam-preparation-ca-pcc-cpt-question-papers/100669/ca-foundation'],
        [59, 'Bank PO/Clerical', 'https://www.tcyonline.com/exam-preparation-bank-po-preparation-tests/100241/bank-po-so-clerical'],
        [260, 'General Knowledge', 'https://www.tcyonline.com/exam-preparation-general-knowledge-gk-test/100379/general-knowledge'],
        [21, 'Hotel Management', 'https://www.tcyonline.com/exam-preparation-hotel-management-exams-and-training-preparation-tests/100687/hotel-management'],
        [48, 'GMAT', 'https://www.tcyonline.com/exam-preparation-gmat-preparation-and-practice-set-free/100182/gmat'],
        [303, 'GATE', 'https://www.tcyonline.com/exam-preparation-free-gate-online-preparation-tests/100386/gate'],
        [315, 'IES-ESE', 'https://www.tcyonline.com/exam-preparation-ies/776806/ies-ese'],
        [258, '	CMA Foundation', 'https://www.tcyonline.com/exam-preparation/878672/cma-foundation'],
        [244, 'Commerce', 'https://www.tcyonline.com/exam-preparation/100796/commerce'],
        [13, 'BBA Entrance', 'https://www.tcyonline.com/exam-preparation-bba-bbs-bca-preparation-test-and-practice-sets-and-study-materials/100552/bba-entrance-bca-entrance'],
        [68, 'Railways (RRB)', 'https://www.tcyonline.com/exam-preparation-free-railways-online-practice-and-preparation-tests/101039/railways-rrb']
    ]

    DMP_PATH = 'dmp/json'
    if not exists(DMP_PATH):
        makedirs(DMP_PATH)

    if 1:
        for bat in BATCHES:
            print('##', bat[1])
            json_path = "%s/%s.txt" % (DMP_PATH, secure_filename(bat[1]))
            getL3OnTcyPerUrl(bat[2], json_path, True)
            print('======================================\n')
    else:
        loop = asyncio.get_event_loop()
        loop.run_until_complete(main(DMP_PATH, BATCHES, db_commit=False))
