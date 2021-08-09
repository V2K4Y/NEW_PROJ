import os, json
from dotenv import load_dotenv
import asyncpg, asyncio
from bs4 import BeautifulSoup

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


async def main():
    # Language codes to update test solution
    languages = ["1", "2"]

    sentences_to_check = {
        "1": 'Hence, the correct option is (%s).',
        "2": "अतः विकल्प (%s) सही है।"
    }

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    print(">> Gathering all test ids")
    async with pool.acquire() as connection:
        q = 'SELECT ID FROM eg_tests ORDER BY ID;'
        tests = await connection.fetch(q)

    batch_size = 200
    for ts_idx in range(0, len(tests), batch_size):
        curr_batch_tests = tests[ts_idx : ts_idx + batch_size]
        curr_batch_test_ids = [x['id'] for x in curr_batch_tests]
        async with pool.acquire() as connection:
            # Get all qdata according to batch
            q = 'SELECT ID, answer FROM eg_tests WHERE ID = ANY($1::INT[]);'
            curr_batch_test_data = await connection.fetch(q, curr_batch_test_ids)
        
        updated_answer_for_updated = list()
        for test_data in curr_batch_test_data:
            test_id = test_data['id']
            answer = json.loads(test_data['answer'])
            solution_updated = False
            for sec_id, question in answer.items():
                for qid, answer_solution_data in question.items():
                    try:
                        for lang_id, answer_solution in answer_solution_data.items():
                            if lang_id not in languages:
                                continue

                            if answer_solution[1] != '':
                                hence_sentence = sentences_to_check[lang_id]  % chr(65 + answer[sec_id][qid][lang_id][0].index(1))
                                if hence_sentence != answer_solution[1]:
                                    if hence_sentence in answer_solution[1]:
                                        solution_updated = True
                                        fixed_solution_soup = BeautifulSoup(answer_solution[1], 'lxml')
                                        fixed_solution_soup.body.hidden = True
                                        fixed_solution = (fixed_solution_soup.body).decode(formatter="html")
                                        answer[sec_id][qid][lang_id][1] = fixed_solution

                                        with open("original-sol.log", "a", encoding='utf8') as file_original:
                                            file_original.write("%s -> %s -> %s -> %s\n" % (test_id, sec_id, qid, lang_id))
                                            file_original.write("%s\n" % answer_solution[1])

                                        with open("updated-sol.log", "a", encoding='utf8') as file_updated:
                                            file_updated.write("%s -> %s -> %s -> %s\n" % (test_id, sec_id, qid, lang_id))
                                            file_updated.write("%s\n" % fixed_solution)
                    except Exception as e:
                        with open("fileerror.log", "a", encoding='utf8') as file_error:
                            file_error.write("%s -> %s -> %s -> %s\n" % (test_id, sec_id, qid, lang_id))
                            file_error.write(str(e))
                            file_error.write("\n")

            if solution_updated:
                updated_answer_for_updated.append([test_id, json.dumps(answer)])

        if updated_answer_for_updated:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_tests SET answer = $2 WHERE ID = $1;"
                    await connection.executemany(q, updated_answer_for_updated)
        print('>> Updated answer: %s/%s' % ( (ts_idx+ len(curr_batch_tests)), len(tests)))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())