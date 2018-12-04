'''
This utility downloads the resources referring to main domain, in images, passages, and also the 
external resources in passages.
It also updates the localtion in those places to the one pointed by the global variable "REPLACEMENT_URL".
This enables local testing without getting CROSS ORIGIN errors.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import glob, os, re
import asyncpg
import json
import asyncio
import json, pickle, requests, threading
from bs4 import BeautifulSoup
import traceback
from queue import Queue
from hashlib import sha256
from urllib.parse import urlparse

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
 
REPLACEMENT_URL = None

def downloadMultimedia(DUMP_DIR, multimedia):
    def SAVE_MULTIMEDIA(url, fname, batch_percent):
        if os.path.exists(fname):
            print(' >> Skipped URL:', repr(url))
            return
        resp = requests.get(url)
        with open(fname, 'wb') as f:
            f.write(resp.content)
        print(' #', repr(url), repr(fname), ' ### ', batch_percent)

    total_files = list(multimedia.keys())
    print(' ## total URLS:', len(total_files))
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


def downloadPassage(DUMP_DIR, passage):
    # To save passage in parallel as thread target
    def SAVE_PASSAGE(url, fname, batch_percent):
        # To save external resource present in passage in paraller as thread target
        def SAVE_EXTERNAL_RESOURCE(o_url, abs_url, mapper):
            # o_url is relative url as present in html
            # s_url is an absolute url
            # mapper holds the mapping between o_url and final name given to the downloaded file
            s_name = basename(o_url)
            s_fname = "%s/%s" % (os.path.dirname(fname), s_name)
            if os.path.exists(s_fname):
                print(' >> Skipped Passage Internal Resource URL:', repr(url))
                return
            s_resp = requests.get(abs_url)
            final_resource_url = "%sstatic/media/qdump/%s/%s" % (REPLACEMENT_URL, basename(dirname(s_fname)), basename(s_fname))
            mapper.put((o_url, final_resource_url))
            print('#2', repr(abs_url), repr(o_url), repr(s_fname))
            with open(s_fname, 'wb') as f:
                f.write(s_resp.content)

        # Original passage request
        if os.path.exists(fname):
            print(' >> Skipped Passage URL:', repr(url))
            return

        print('#1', repr(url), repr(fname), '    ###  ', batch_percent)
        resp = requests.get(url)

        # Save external urls if present in that passage
        mapper = Queue()								# To map old & new names
        soup = BeautifulSoup(resp.text, 'lxml')
        sub_urls = [i['src'] for i in soup.find_all('img')]										# aggregating img src tags
        sub_urls.extend([i['href'] for i in soup.find_all('a', href=True) if i.get('href')])	# aggregating other urls
        ths = []
        for s_url in sub_urls:
            if s_url[:4] not in ['http', 'www:']:
                # /images/picture.jpg
                if s_url[0] == '/':
                    u = urlparse(url)
                    abs_url = "%s://%s%s" % (u.scheme, u.netloc, s_url)
                # images/picture.jpg
                else:
                    abs_url = "%s/%s" % (os.path.dirname(url), s_url)
            else:
                abs_url = s_url
            ths.append(threading.Thread(target=SAVE_EXTERNAL_RESOURCE, args=(s_url, abs_url, mapper)))
        for t in ths: t.start()
        for t in ths: t.join()
        # Replace the resource path in html before writing
        resp_text = resp.text
        while not mapper.empty():
            me = mapper.get()
            print('#3', me)
            resp_text = resp_text.replace(me[0], me[1])
        with open(fname, 'w', encoding='utf-8') as f:
            f.write(resp_text)

    total_files = list(passage.keys())
    print(' ## total URLS:', len(total_files))
    BATCH_SIZE = 20
    curr_batch, steps = 0, len(total_files)/BATCH_SIZE
    dir_cache = set()
    for idx1 in range(0, len(total_files), BATCH_SIZE):
        threads, batch_percent = [], round((curr_batch+1)/steps*100, 2)
        for fl in total_files[idx1:idx1+BATCH_SIZE]:
            url = "https://testseries.edugorilla.com/static/media/qdump/%s" % fl
            abs_path = "{0}/static/media/qdump/{1}".format(DUMP_DIR, passage[fl])
            t = threading.Thread(target=SAVE_PASSAGE, args=(url, abs_path, batch_percent))
            threads.append(t)
            # Make the directory if not already exists
            if os.path.dirname(abs_path) not in dir_cache:
                if not os.path.exists(os.path.dirname(abs_path)):
                    os.mkdir(os.path.dirname(abs_path))
                    dir_cache.add(os.path.dirname(abs_path))
        for t in threads: t.start()
        for t in threads: t.join()
        curr_batch += 1
    print("\nDONE")


async def updateImgPassageUrl(L5_id, db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    multimedia = dict()
    passage = dict()

    def findReplaceUrl(x):
        def url_replace_in_original(original_complete_string, original_url):
            url_check = 'https://testseries.edugorilla.com/'
            if url_check not in original_url:
                return original_complete_string
            url_cleaned = original_url.replace(url_check, '')
            new_url = original_url.replace(url_check, REPLACEMENT_URL)
            multimedia[original_url] = url_cleaned
            updated_string = original_complete_string.replace(original_url, new_url)
            return updated_string

        if not isinstance(x, str):
            return ValueError
        soup = BeautifulSoup(x, 'lxml')
        for i in soup.find_all('img'):
            url = i['src']
            x = url_replace_in_original(x, url)
        return x

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ET.ID, ET.qdata, ETM.lang_supported FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID WHERE ET.ID=$1;"
            res = await connection.fetchrow(q, L5_id)
            qdata = json.loads(res['qdata'])
            # Choose the default language as the first one
            lang_code = json.loads(res['lang_supported'])[0]
            for section in qdata['sec_details']:
                for que in section['sec_questions']:
                    fname = que.get('fname', None)
                    if fname:
                        fid = que['fid']
                        sauce = "%s/%s" % (fid, fname)
                        passage[sauce] = "%s/%s" % (fid, fname)
                    que['que'][lang_code]['q_string'] = findReplaceUrl(que['que'][lang_code]['q_string'])
                    que['que'][lang_code]['q_option'] = [findReplaceUrl(i) for i in que['que'][lang_code]['q_option']]
            qdata = json.dumps(qdata)
            if db_commit:
                q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                await connection.execute(q, qdata, res['id'])

    # In case of accidental re-runs, an already existing multimedia json file will not be overwritten with empty file
    if not os.path.exists('dmp'):
        os.mkdir('dmp')
    if multimedia:
        with open('dmp/%s_multimedia.dat' % L5_id, 'w', encoding='utf-8') as f:
            f.write(json.dumps(multimedia))
        print(' >> URL multimedia file dumped. Unique URLS:', len(multimedia.keys()))
    else:
        print(' >> No URL Found. Multimedia JSON not dumped.')
    if passage:
        with open('dmp/%s_passage.dat' % L5_id, 'w', encoding='utf-8') as f:
            f.write(json.dumps(passage))
        print(' >> Passage JSON dumped. Unique URLS:', len(multimedia.keys()))
    else:
        print(' >> No Passage Found. Passage JSON not dumped.')


def downloader(L5_id):
    PATH_OFFSET = "../.."
    MULTIMEDIA_DIR = "static/media/qdump"
    if not os.path.exists(os.path.join(PATH_OFFSET, MULTIMEDIA_DIR)):
        os.makedirs(os.path.join(PATH_OFFSET, MULTIMEDIA_DIR))
    # Download Multimedia
    if os.path.exists('dmp/%s_multimedia.dat' % L5_id):
        with open('dmp/%s_multimedia.dat' % L5_id, 'r', encoding='utf-8') as f:
            multimedia = json.loads(f.read())
        print('\nDOWNLOADING MULTIMEDIA')
        downloadMultimedia(PATH_OFFSET, multimedia)
    # Download Passage
    if os.path.exists('dmp/%s_passage.dat' % L5_id):
        with open('dmp/%s_passage.dat' % L5_id, 'r', encoding='utf-8') as f:
            passage = json.loads(f.read())
        print('\nDOWNLOADING PASSAGES')
        downloadPassage(PATH_OFFSET, passage)


if __name__ == '__main__':
    REPLACEMENT_URL = 'http://localhost:8888/'
    L5_id = 159
    if 1:
        # Replace <img> src
        loop = asyncio.get_event_loop()
        loop.run_until_complete(updateImgPassageUrl(L5_id, db_commit=True))
    if 1:
        # Download & dump multimedia locally
        downloader(L5_id)