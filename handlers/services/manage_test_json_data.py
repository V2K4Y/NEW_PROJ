from collections import OrderedDict

import sys,os,json,re
import zipfile
import time
import asyncio
from hashlib import md5
from .db import *

def deleteZipFiles(whitelabel_client_media_path):
    # input(os.path.abspath(whitelabel_client_media_path))
    file_list = getFileList(os.path.abspath(whitelabel_client_media_path), sub_dir="test_data", ext = "zip")
    for f in file_list:
        now = time.time()
        if os.stat(f).st_mtime <= now - 90:
            os.remove(f)
            print(f, " Remove successfully")


def getFileList(abs_path, sub_dir="", ext=""):
    files = []
    # r=root, d=directories, f = files
    for r, d, f in os.walk(abs_path):
        for file in f:
            if "."+ext in file:
                path_join = os.path.join(r, file)
                if sub_dir != "":
                    if path_join.find("\/%s\/" %(sub_dir)) > 1 or path_join.find("\\%s\\" %(sub_dir)) > 1:
                        files.append(path_join)
                else:
                    files.append(path_join)

    return files

def createZip(source_files,zip_file_path,archieve=True):
    if len(source_files):
        zipf = zipfile.ZipFile(zip_file_path, 'w', zipfile.ZIP_DEFLATED)
        for file_path in source_files:
            archieve_name = file_path
            if archieve is False:
                archieve_name = file_path.replace("/","|")
            zipf.write(file_path, arcname=archieve_name)
            os.remove(os.path.abspath(file_path))
    return zip_file_path

def dumpTestJsonData(test_ids, target_path, current_user):
    if not os.path.exists(target_path):
        os.makedirs(target_path)

    test_json_data = dict()
    # test_data_json_file_path_list =[]
    for test_id in test_ids:
        sql = "SELECT qdata, answer, sect_data FROM eg_tests WHERE id = %s"
        with getDbCursor( commit=True ) as cursor:
            cursor.execute( sql , (test_id,) )
            for record in cursor:
                print(record)
                qdata = record['qdata']
                answer = record['answer']
                sect_data = record['sect_data']
                sect_data_in_json = json.loads(sect_data)
                qdata_in_json = json.loads(qdata)
                answer_in_json = json.loads(answer)

                test_json_data[test_id] = dict()
                test_json_data[test_id]['qdata'] = qdata_in_json
                test_json_data[test_id]['answer'] = answer_in_json

                test_name = qdata_in_json['test_name']
                print("Test Name: %s" %(test_name))

                test_insight_data = dumpTestInsightData([test_id])
                if test_id in test_insight_data:
                    test_json_data[test_id]['test-insight'] = test_insight_data

                test_score_data = getTestScoreData(test_id)

                total_marks = 0
                for sect_data_key in sect_data_in_json:
                    section_details = sect_data_in_json[sect_data_key]
                    total_marks += section_details['max_marks']
                test_score_data['total_marks'] = total_marks
                test_json_data[test_id]['test-score-data'] = test_score_data

    file_name = "%s-%s" %(md5(str.encode(json.dumps(test_ids))).hexdigest(), current_user)
    test_data_json_file_path = "%s/%s.json" %(target_path,file_name)

    with open(test_data_json_file_path, 'w') as f:
        f.write(json.dumps(test_json_data))

    zip_file_path = "%s/%s.zip" %(target_path, file_name)
    createZip([test_data_json_file_path], zip_file_path, archieve=False)

    return zip_file_path



def getTestScoreData(test_id):
    score_arr = []
    with getDbCursor( commit=True ) as test_score_data:
        q = "SELECT marks_scored FROM eg_1_ranker WHERE test_id = %s ORDER BY marks_scored DESC"
        test_score_data.execute( q , (test_id,) )    
        for score_data in test_score_data:
            score_arr.append(score_data['marks_scored'])

    test_score_data = dict()

    if int(sum(score_arr)) == 0:
        test_score_data['average_score'] = 0
    else:
        test_score_data['average_score'] = int(sum(score_arr) / len(score_arr))

    if len(score_arr) > 0:
        test_score_data['toppers_score'] = int(score_arr[0])
    else:
        test_score_data['toppers_score'] = 0

    test_score_data['cut_off'] = 0
    return test_score_data

def dumpTestInsightData(test_ids):
    test_insight_data = dict()
    overall_l5_insight = OrderedDict()

    with getDbCursor( commit=True ) as l5_data_array:
        # Prepare analytics DS
        q = "SELECT ID, test_name, qdata FROM eg_tests WHERE ID = ANY (%s) ORDER BY ID;"
        l5_data_array.execute( q , (test_ids,) )
        for l5_data in l5_data_array:
            insight_ds, qdata, test_id = OrderedDict(), json.loads(l5_data['qdata']), l5_data['id']
            for sec in qdata['sec_details']:
                lang_key = sorted(sec['sec_name'].keys(), key=lambda x: int(x))[0]
                insight_ds[sec['sec_id']] = {
                    'sec_name': sec['sec_name'][lang_key],
                    'sec_questions': OrderedDict()
                }
                for que in sec['sec_questions']:
                    insight_ds[sec['sec_id']]['sec_questions'][que['qid']] = {
                        'q_string': que['que'][lang_key]['q_string'],
                        'marked_correct': 0,
                        'marked_wrong': 0
                    }
            overall_l5_insight[l5_data['id']] = {
                'test_id': test_id,
                'insight_ds': insight_ds,
                'l5_attempted_count': 0,
                'test_name': l5_data['test_name']
            }

        # Aggregate analytics from report
        with getDbCursor( commit=True ) as wl_clients:
            # Prepare analytics DS
            wl_clients.execute( "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;" )
            for wlc in wl_clients:
                if 0:
                    q = '''
                        SELECT test_id, report_insight
                        FROM eg_%s_user_report
                        WHERE test_id = ANY (%s);
                        '''
                    with getDbCursor( commit=True ) as reports:
                        # Prepare analytics DS
                        reports.execute(q, (wlc['id'], test_ids,))
                        for rep in reports:
                            # Read report data
                            curr_l5_handle = overall_l5_insight[rep['test_id']]
                            report_insight = json.loads(rep['report_insight'])

                            # Ignore the reports when no section question is attempted
                            user_inputs = map(lambda x: len(x['user_input']) != 0, report_insight.values())
                            if not any(user_inputs):
                                print('>> Skipped report:', list(map(lambda x: len(x['user_input']), report_insight.values())))
                                continue

                            # Get insight from report
                            for sec_id, sec_ds in report_insight.items():
                                for que_id, que_ds in sec_ds['user_input'].items():
                                    if que_ds[0] == 1:
                                        key = 'marked_correct'
                                    else:
                                        key = 'marked_wrong'
                                    curr_l5_handle['insight_ds'][sec_id]['sec_questions'][que_id][key] += 1
                            curr_l5_handle['l5_attempted_count'] += 1
                else:
                    q = '''
                        SELECT test_id, report_insight
                        FROM eg_%s_user_report UR
                        INNER JOIN eg_%s_users AS EU ON EU.ID = UR.user_id
                        WHERE UR.test_id = ANY (%s) AND EU.access_level = 9;
                        '''
                    with getDbCursor( commit=True ) as reports:
                        reports.execute(q, (wlc['id'], wlc['id'], test_ids,))
                        for rep in reports:
                            print(rep)
                            # Read report data
                            curr_l5_handle = overall_l5_insight[rep['test_id']]
                            report_insight = json.loads(rep['report_insight'])

                            # Ignore the reports when no section question is attempted
                            user_inputs = map(lambda x: len(x['user_input']) != 0, report_insight.values())
                            if not any(user_inputs):
                                print('>> Skipped report:', list(map(lambda x: len(x['user_input']), report_insight.values())))
                                continue

                            # Get insight from report
                            for sec_id, sec_ds in report_insight.items():
                                for que_id, que_ds in sec_ds['user_input'].items():
                                    if que_ds[0] == 1:
                                        key = 'marked_correct'
                                    else:
                                        key = 'marked_wrong'
                                    curr_l5_handle['insight_ds'][sec_id]['sec_questions'][que_id][key] += 1
                            curr_l5_handle['l5_attempted_count'] += 1

            # Dump analytics
            test_id = 0
            for _, l5_insight_data in overall_l5_insight.items():
                test_id = l5_insight_data['test_id']
                if l5_insight_data['l5_attempted_count'] == 0:
                    continue
                qno = 1
                final_data_arr = dict()
                for sec_id, sec_data in l5_insight_data['insight_ds'].items():
                    for q_idx, que in enumerate(sec_data['sec_questions'].values()):
                        percent_correct = round(que['marked_correct'] / l5_insight_data['l5_attempted_count'] * 100, 2)
                        percent_wrong = round(que['marked_wrong'] / l5_insight_data['l5_attempted_count'] * 100, 2)
                        percent_skipped = round(100 - percent_correct - percent_wrong, 2)
                        final_data_arr[qno] = [percent_correct, percent_wrong, percent_skipped]
                        qno += 1
                test_insight_data[test_id] = final_data_arr

    return test_insight_data


# deleteZipFiles('static/media/wl_client')

# if __name__ == "__main__":
#     args = sys.argv
#     if len(args) > 1:
#         whitelabel_client_media_path = sys.argv[1]
#         deleteZipFiles(whitelabel_client_media_path)
#     if len(args) > 2:
#         current_user = sys.argv[2]
#     if len(args) > 3:
#         test_ids = [int(arg) for arg in sys.argv[3:]]
#         print(test_ids)
#         print(target_path)
#         print(current_user)
#         dumpTestJsonData(test_ids, target_path, current_user)
