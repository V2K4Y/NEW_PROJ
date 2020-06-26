import os, csv, json
import asyncpg, asyncio
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

'''
Structure of the restructured_data will be as Follows :
    {
    unique_id: [l3_name, l5_id, l5_name, sec_name, question_string, quesNo],
    unique_id: [l3_name, l5_id, l5_name, sec_name, question_string, quesNo],
    ....
    }

'''
def restructureJSON(json_data, restructured_data, counter):
    ques = json.loads(json_data['qdata'])
    for section in ques['sec_details']:
        for lang_key in section['sec_name']:
            key = lang_key
            break
        if(section['sec_name'].get(key)):
            sec_name = section['sec_name'][key]
        else:
            sec_name = "-"
        arr = section['sec_questions']
        for j in range(len(arr)):
            restructured_data[counter] = [json_data['l3_name'], json_data['l5_id'], json_data['l5_name'], sec_name, arr[j]['que'][key]['q_string'], j+1]
            counter += 1
    return [counter, restructured_data]


def findDuplicateQuestion(restructured_data):
    # NOTE: Single row of generated CSV file would contain details of all duplicates of a particular question in that L3
    duplicate_ques_data = []
    visited = []     # It will store unique_id of question, So that if once a question is visited, it won't be visited again 
    for k in restructured_data.keys():
        flag = 0
        # Initialise each csv row with l3_name 
        row = [restructured_data[k][0]]
        # Checking for duplicates
        duplicate_ids = list(filter(lambda x:restructured_data[k][4] == restructured_data[x][4], restructured_data))
        for i in duplicate_ids:
            if i != k and i not in visited:
                flag = 1
                visited.append(i)
                # Adding location for every duplicate question : [l5_name( l5 id ), section, QuestionNo]
                row.extend((restructured_data[i][2]+" ( " + str(restructured_data[i][1]) + " )", restructured_data[i][3], restructured_data[i][5]))
        # Insert the original question for which all comparisons are made if it's repetition is Found
        if flag:
            row.extend((restructured_data[k][2]+" (" + str(restructured_data[k][1]) + " )", restructured_data[k][3], restructured_data[k][5]))
            visited.append(k)
            duplicate_ques_data.append(row)
        print("Progress :  %s  Completed " %round((i/len(restructured_data)*100),2), end ='\r')
    return duplicate_ques_data


async def matchQuestion(pool, L2_id):
    # Aggregate All Question data in that L2
    print(">> Aggregating Questions Data")
    async with pool.acquire() as connection:
        q = '''
            SELECT L3.section_name AS l3_name, L5.id as l5_id, L4.section_name AS l4_name, L5.test_name AS l5_name, L5.qdata AS qdata
            FROM eg_tests AS L5
            INNER JOIN eg_sections AS L4 ON L5.section_id=L4.ID
            INNER JOIN eg_sections AS L3 ON L3.ID=L4.parent_id
            INNER JOIN eg_exams AS L2 ON L2.ID=L3.exam_id
            WHERE L2.ID = $1
            ORDER BY L3.ID;
            '''
        q_data = await connection.fetch(q, L2_id)

    print("  | Scanning  For Duplicate Questions")
    
    prev = q_data[0]['l3_name']
    restructured_data = {}
    counter = 0
    FILE_PATH = str(L2_id)+'_duplicate_questions.csv'
    CSV_DATA_ROWS = [["L3_name", "L5_name( L5 ID )", "Section", "Question No"]]

    for data in q_data:
        '''
        Matching would be done in a L3 so restructure all questions in a L3
        '''
        if data['l3_name'] == prev:
            counter, restructured_data = restructureJSON(data, restructured_data, counter)
        else:
            csv_row = findDuplicateQuestion(restructured_data)
            if csv_row:
                CSV_DATA_ROWS.extend(csv_row)
            # Initialize it to default before restructuring for next L3
            restructured_data, counter = {}, 0
            counter, restructured_data = restructureJSON(data, restructured_data, counter)
        prev = data['l3_name']
    csv_row = findDuplicateQuestion(restructured_data)

    if csv_row:
        CSV_DATA_ROWS.extend(csv_row)

    print("  | Done Scanning")
    print("  | Generating CSV File : %s" %FILE_PATH)

    with open(FILE_PATH, 'w', newline = '', encoding = "utf-8") as f:
        writer = csv.writer(f)
        writer.writerows(CSV_DATA_ROWS)

    print(">> Completed. ")


async def main():
    print('--------------------start----------------------')
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    print(">> Enter L2 ID for which duplicate question need to be extracted :")
    L2_id = int(input())
    await matchQuestion(pool, L2_id)
    print('---------------------end-----------------------')
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())