from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
from datetime import datetime, timedelta
import json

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


async def main(db_commit=False):
    '''
    While moving questions its the responsibility of this script to update the question marking marks associated
    with the question to the the marks of the new one

    @ Things need to be done after this:
        > Run the shuffling script for this ID
        > Run the auto marking update
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            ID = 11371

            q = "SELECT qdata, sect_data, answer FROM eg_tests WHERE id=$1;"
            res = await connection.fetchrow(q, ID)

            qdata = json.loads(res['qdata'])
            sect_data = json.loads(res['sect_data'])
            answer = json.loads(res['answer'])

            question_range_to_move = [11, 20]         # Starts from 1
            sec_id_orig = '6424de20f21d4690894e9ad1a1302767'
            sec_id_final = '45a36b8eff3b4d998515c221991b5944'

            dump_sec_questions = None
            dump_ans_questions = dict()

            # DUMP: Dump the questions and answer locally and delete from original
            for sec in qdata['sec_details']:
                if sec['sec_id'] != sec_id_orig:
                    continue
                print(' >> Found section:', sec['sec_name'])

                st_idx, end_idx = question_range_to_move[0]-1, question_range_to_move[1]-1
                # Dump que and delete
                dump_sec_questions = sec['sec_questions'][st_idx:end_idx+1]
                print(' >> Dumped question. Original size:', len(sec['sec_questions']))
                del sec['sec_questions'][st_idx:end_idx+1]
                print(' >> Deleted questions in original. New original size:', len(sec['sec_questions']))

                # Dump ans and delete
                print(' >> Original answer size:', len(answer[sec_id_orig]))
                for que in dump_sec_questions:
                    qid = que['qid']
                    dump_ans_questions[qid] = answer[sec_id_orig].pop(qid)
                print(' >> Dumped answer and deleted in original. New size:', len(answer[sec_id_orig]))

                break

            # CHECK 1
            if dump_sec_questions is None:
                print('@@ ERROR: Original section not found in qdata @@')
                return

            # CHECK 2: If the slug has 1 value to successfully apply new marking scheme
            slug_pos = sect_data[sec_id_final]['slug_pos']
            slug_neg = sect_data[sec_id_final]['slug_neg']
            if len(slug_pos) != 1 and len(slug_neg) != 1:
                print('@@ ERROR: Multilple slug values in target section @@')
                return

            print('\n======================================\n')
            # RESTORE: questions & answer
            for sec in qdata['sec_details']:
                if sec['sec_id'] != sec_id_final:
                    continue

                print(' >> Found section:', sec['sec_name'])
                # Update marking in old dump
                for que in dump_sec_questions:
                    que['max_marks'] = slug_pos[0]
                    que['neg_marks'] = slug_neg[0]

                print(' >> Final section original questions:', len(sec['sec_questions']))
                # Restore question
                sec['sec_questions'].extend(dump_sec_questions)
                print(' >> Final section original questions after dump:', len(sec['sec_questions']))

                # Restore answer
                print(' >> Original answer size:', len(answer[sec_id_final]))
                answer[sec_id_final] = {**answer[sec_id_final], **dump_ans_questions}
                print(' >> Answer size after restore:', len(answer[sec_id_final]))

                break

            # Update DB
            qdata = json.dumps(qdata)
            answer = json.dumps(answer)
            if db_commit:
                q = "UPDATE eg_tests SET qdata=$1, answer=$2 WHERE ID=$3;"
                await connection.execute(q, qdata, answer, ID)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())