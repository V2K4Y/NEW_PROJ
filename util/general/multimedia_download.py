'''
The main idea behind this utility is to download & update the links that couldn't be fixed by "multimedia_download.py" in TCY repository,
This program, very finely analyzes the presence of TCY links, updates it path to edugorilla, and later downloads the content,
in the new path.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, pickle, glob, time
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


import os
from bs4 import BeautifulSoup
from hashlib import sha256
import threading


def get_ordered_datastring(qdata):
    sections = []
    for sec in qdata['sec_details']:
        sections.append([])
        for que in sec['sec_questions']:
            sections[-1].append(OrderedDict(((key, que[key]) for key in sorted(que.keys()))))
    return json.dumps(sections)


def downloadMultimedia(DUMP_DIR, multimedia):
    def SAVE_MULTIMEDIA(url, fname, batch_percent):
        resp = requests.get(url)
        with open(fname, 'wb') as f:
            f.write(resp.content)
        print(' #', repr(url), repr(fname), '    ###  ', batch_percent)

    total_files = list(multimedia.keys())
    print('total:', len(total_files))
    BATCH_SIZE = 20

    curr_batch, steps = 0, len(total_files)/BATCH_SIZE
    dir_cache = set()
    for idx1 in range(0, len(total_files), BATCH_SIZE):
        threads, batch_percent = [], round((curr_batch+1)/steps*100, 2)
        for fl in total_files[idx1:idx1+BATCH_SIZE]:
            abs_path = "{0}/{1}".format(DUMP_DIR, multimedia[fl])
            t = threading.Thread(target=SAVE_MULTIMEDIA, args=(fl, abs_path, batch_percent))
            threads.append(t)
            # Make the directory if not already exists
            if os.path.dirname(abs_path) not in dir_cache:
                if not os.path.exists(os.path.dirname(abs_path)):
                    os.mkdir(os.path.dirname(abs_path))
                    dir_cache.add(os.path.dirname(abs_path))
        for t in threads: t.start()
        for t in threads: t.join()
        curr_batch += 1


async def perL0(pool, L0):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE parent_id=$1 AND level=1) AND level=2;"
            L2s = [i['id'] for i in await connection.fetch(q, L0['id'])]

    multimedia = dict()

    def getFileHash(x):
        if isinstance(x, str):
            fname, ext = os.path.splitext(x)
            fname = sha256((fname+fname[::-1]).encode()).hexdigest()[:32]
            ext = ext.lower()
            return fname+ext
        raise IndexError

    def findReplaceUrl(x):
        PREFIX = "https://testseries.edugorilla.com/static/media/qdump/"

        def urlSauce(url):
            '''
            Normally urls are of this form: https://www.tcyonline.com/onlinetest/76844/9232014.gif
            So we treat:
                > 76844 as 'parent'
                > 9232014.gif as 'child'
            And encode their names, to create a sauce, that would unrecognizable.
            '''
            if isinstance(url, str):
                if url[:4] in ['http', 'www:']:
                    parent = os.path.basename(os.path.dirname(url))
                    child = os.path.basename(url)
                    POSTFIX = "%s/%s" % (getFileHash(parent), getFileHash(child))
                    return POSTFIX
            raise IndexError

        '''
        To replace the url in original string pointing to TCY, to edugorilla.
        '''
        def url_replace_in_original(original_complete_string, original_url):
            # Stripping because some urls have \xa0\xa0 like chatracters in th end
            url_cleaned = original_url.strip()
            # As we are going for multiple runs, the urls that have already been converted, should be avoided.
            # Also some urls are of form: "https://www.tcyonline.com/onlinetest/127406/wbans061_1.PNG  width=11". In these cases we split and keep only the one having "tcyonline.com"
            url_cleaned = list(filter(lambda x: "tcyonline.com" in x, url_cleaned.split()))
            if not url_cleaned:
                return original_complete_string

            url_cleaned = url_cleaned[0]
            # Update cleaned url in multimedia, so that content can be downloaded. Otherwise if "width" is in url, it will create error in download.
            new_url = urlSauce(url_cleaned)
            multimedia[url_cleaned] = new_url
            ######################
            # Corner case fix: the url which looks like "...127406/wbans061_1.PNG  width=11", is actually represented as "/127406/wbans061_1.PNG&nbsp;&nbsp;width=11"
            # As of now, for the url to work, dealing by just creating a break after url
            updated_string = original_complete_string.replace(url_cleaned+"&nbsp;&nbsp;", PREFIX+new_url + " ")
            updated_string = updated_string.replace(original_url+"&nbsp;", PREFIX+new_url + " ")
            ######################
            updated_string = updated_string.replace(original_url, PREFIX+new_url)
            print(original_url, '\n', new_url, '\n', repr(original_complete_string), '\n', repr(updated_string), '\n\n', sep="")
            return updated_string

        if isinstance(x, str):
            soup = BeautifulSoup(x, 'lxml')
            for i in soup.find_all('img'):
                url = i['src']
                x = url_replace_in_original(x, url)
            for i in soup.find_all('a', href=True):
                if i.get('href'):
                    url = i['href']
                    x = url_replace_in_original(x, url)
            return x
        raise IndexError

    last_update_time = time.time()
    updated_count = 0
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, test_name, qdata FROM eg_tests WHERE section_id IN (SELECT ID FROM eg_sections WHERE exam_id = ANY($1::int[]) AND level=4);"
            L5s = await connection.fetch(q, L2s)
            for idx_L5, L5 in enumerate(L5s):
                # Get qdata
                qdata = json.loads(L5['qdata'])
                # Update qdata
                for sec in qdata['sec_details']:
                    for que in sec['sec_questions']:
                        '''
                        if que['q_string'] != findReplaceUrl(que['q_string']):
                            print(que['q_string'])
                            print(findReplaceUrl(que['q_string']))
                            print("======================\n")
                        if que['q_option'] != [findReplaceUrl(i) for i in que['q_option']]:
                            print(que['q_option'])
                            print([findReplaceUrl(i) for i in que['q_option']])
                            print("======================\n")
                        '''
                        # For multimedia
                        que['q_string'] = findReplaceUrl(que['q_string'])
                        que['q_option'] = [findReplaceUrl(i) for i in que['q_option']]

                # Commit qdata changes back into database
                if get_ordered_datastring(json.loads(L5['qdata'])) != get_ordered_datastring(qdata):
                    print("  | UPDATED L5:", L5['test_name'], " | ", L5['id'])
                    qdata = json.dumps(qdata)
                    q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                    await connection.execute(q, qdata, L5['id'])
                    updated_count += 1
                if time.time() - last_update_time > 2:
                    print("Progress:", round(idx_L5/len(L5s)*100, 2), end='\r')
            print("Progress: 100", " "*20)
            print("Updated L5:", updated_count)

    with open('dmp/multimedia/que_opt/%s.dat' % L0['exam_name'], 'wb') as f:
        pickle.dump(multimedia, f)
    
    return updated_count


def downloader():
    DUMP_DIR = "../static/media/qdump"
    if not os.path.exists(DUMP_DIR):
        os.makedirs(DUMP_DIR)
    for F in glob.glob("dmp/multimedia/que_opt/*"):
        with open(F.replace('passage', 'que_opt'), 'rb') as f:
            # Read dump
            multimedia = pickle.load(f)
            # Download
            downloadMultimedia(DUMP_DIR, multimedia)


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    if not os.path.exists('dmp/multimedia/que_opt'):
        os.makedirs('dmp/multimedia/que_opt')

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, exam_name FROM eg_exams WHERE level=0 ORDER BY popularity;"
            L0s = await connection.fetch(q)

    total_updated = 0
    for L0 in L0s:
        print(">>", L0['exam_name'])
        total_updated += await perL0(pool, L0)
        print("===========================\n")
    print("Total Updated L5:", total_updated)


if __name__ == '__main__':
    if 1:
        # Update database with new address of content
        loop = asyncio.get_event_loop()
        loop.run_until_complete(main())
    else:
        # Download and place content in the new path
        downloader()