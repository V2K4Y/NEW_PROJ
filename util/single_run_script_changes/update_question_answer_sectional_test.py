import os
import asyncio
import asyncpg
import json
import sys
import io
import csv
import re
from dotenv import load_dotenv
from bs4 import BeautifulSoup
# Ensure UTF-8 stdout for older Python
if sys.version_info < (3, 7):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
# Load environment variables
dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)
# Folder for reports
answer_report_folder = os.path.join(os.path.dirname(__file__), "answer_report_folder")
os.makedirs(answer_report_folder, exist_ok=True)
PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'password': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgresql://%s:%s@%s:%s/%s" % (
    PG_CONFIG['user'], PG_CONFIG['password'],
    PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database']
)

def clean_answer(val):
    # Removing all html tag from string
    if val is None:
        return ""
    try:
        soup = BeautifulSoup(str(val), "html.parser")
        # Get only text, strip whitespace
        return soup.get_text(" ", strip=True)
    except Exception:
        return str(val)

def contains_latex(val):
    if not val or not isinstance(val, str):
        return False
    clean_text = BeautifulSoup(val, "html.parser").get_text()
    # Regex patterns for LaTeX commands, inline math, and environments
    latex_pattern = re.compile(
        r"(\\[a-zA-Z]+|"         # \command like \frac, \alpha
        r"\$.*?\$|"              # $...$
        r"\$\$.*?\$\$|"          # $$...$$
        r"\\\(|\\\)|\\\[|\\\])"  # \( \) \[ \]
    , re.DOTALL)
    return bool(latex_pattern.search(clean_text))

async def process_ids(connection, ids, log_file, csv_writer_latex):
    q = '''
        SELECT ET.id, ET.qdata, ET.answer, ET.test_name, EE.exam_name AS l2_name
        FROM eg_tests AS ET
        INNER JOIN eg_sections AS ES ON ES.id = ET.section_id
        INNER JOIN eg_exams AS EE ON EE.id = ES.exam_id
        WHERE ET.id = ANY($1::INT[]);
        '''
    rows = await connection.fetch(q, ids)
    for row in rows:
        try:
            qdata = json.loads(row['qdata'])
            answer = json.loads(row['answer'])
        except Exception as e:
            log_file.write("Skipping row %s due to JSON error: %s\n" % (row['id'], e))
            continue
        test_name = row['test_name']
        l2_name = row['l2_name']
        updated = False
        for sec in qdata.get("sec_details", []):
            sec_id = sec["sec_id"]
            que_no = 1
            for que in sec.get("sec_questions", []):
                if que.get("qtmpl") != 5:
                    que_no += 1
                    continue
                qid = que["qid"]
                val = answer.get(sec_id, {}).get(qid, {}).get("1")
                raw_answer = None
                if isinstance(val, list) and len(val) > 0 and isinstance(val[0], list) and val[0]:
                    raw_answer = val[0][0]
                if raw_answer and isinstance(raw_answer, str):
                    if contains_latex(raw_answer):
                        csv_writer_latex.writerow([row["id"], l2_name, test_name, que_no, raw_answer])
                        que_no += 1
                        continue
                    cleaned = clean_answer(raw_answer)
                    log_file.write("TestID: %s | QuestionID: %s\n" % (row["id"], qid))
                    log_file.write("Before: %s\n" % raw_answer)
                    log_file.write("After: %s\n" % cleaned)
                    log_file.write("-" * 80 + "\n\n")
                    if cleaned != raw_answer:
                        answer[sec_id][qid]["1"][0][0] = cleaned
                        updated = True
                que_no += 1
        if updated:
            q = '''
                UPDATE eg_tests 
                SET answer = $1 
                WHERE id = $2;
                '''
            await connection.execute(q, json.dumps(answer, ensure_ascii=False), row["id"])
            print("Updated Test ID:", row["id"])

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT id 
            FROM eg_tests 
            ORDER BY id;
            '''
        all_ids = await connection.fetch(q)
        all_ids = [r["id"] for r in all_ids]
        log_path = os.path.join(answer_report_folder, "answers_log.txt")
        latex_path = os.path.join(answer_report_folder, "answers_with_latex.csv")
        with open(log_path, "w", encoding="utf-8") as log_file, \
             open(latex_path, "w", encoding="utf-8", newline="") as csvfile_latex:
            csv_writer_latex = csv.writer(csvfile_latex)
            csv_writer_latex.writerow(["TestID", "L2_Name", "Test_Name", "Question No", "Answer"])
            for i in range(0, len(all_ids), 10):
                batch = all_ids[i:i + 10]
                await process_ids(connection, batch, log_file, csv_writer_latex)

    print("All reports generated in:", os.path.abspath(answer_report_folder))
if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())