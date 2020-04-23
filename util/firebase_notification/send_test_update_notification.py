from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio, requests
import json, sys, argparse, traceback
import urllib.parse
from collections import OrderedDict
from firebase_admin import initialize_app, messaging, delete_app

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

from os.path import dirname as dir
sys.path.append(dir("..\\..\\handlers\\"))
sys.path.append(dir("handlers\\")) # Added to make the script compatible when executed from upstream_broadcaster
from services.firebase_cloud_messaging import FCMManager

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}

PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

DEFAULT_NOTIFICATION = {
    "title"             : "Attempted the new test for %s?",
    "content"           : "Hurry up and be the first one to practice!",
    "image_path"        : "",
    "activity_name"     : ".Views.MainDashboard",
    "extra_data"        : "",
    "notification_type" : 2
}

DEFAULT_L3_UPDATED_TEXT = "New Tests available in %s" # This text will be visible in app just above the list of updated exams 
FQDN = "https://testseries.edugorilla.com" # This is the base url of the link which contains the external css file

async def main(interval):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    updated_L2_json = {}
    '''
        Structure of Above variable is 
        {
            wl_id_1 : {
                L2_id_1 : {
                    L3_name : {
                    "updated_test_data" : [
                            L5_name_1,
                            L5_name_2
                            ...
                        ]
                    }
                }
            }
        }
    '''
    async with pool.acquire() as connection:
        q = '''
            SELECT ETM.id AS id, ET.test_name AS test_name, ETM.origin_wl_id AS wl_id, ET.section_id AS l4_id, ES.parent_id AS l3_id, ES.exam_id AS l2_id, ES2.section_name AS l3_name
            FROM eg_test_meta AS ETM
            INNER JOIN eg_tests AS ET ON ET.id=ETM.id
            INNER JOIN eg_sections AS ES ON ET.section_id=ES.id
            LEFT JOIN eg_sections AS ES2 ON ES2.id=ES.parent_id
            WHERE ETM.visibility = 9 AND ETM.date_created > NOW() - '%d hours'::INTERVAL
            ''' % interval
        results = await connection.fetch(q) # Tests which are updated recently, according to the interval passed to the function
        updated_L4_data = {}
        # Collecting data of L2_ids of clients to which notification has to be sent
    for row in results:
        wl_id = row['wl_id']
        L2_id = row['l2_id']
        L3_id = row['l3_id']
        L3_name = row['l3_name']
        L4_id = row['l4_id']

        if wl_id != 1: # skipping for whitelabel clients for now, as need to send notification to single app only
            continue

        if wl_id not in updated_L2_json:
            updated_L2_json[wl_id] = {}

        if L2_id not in updated_L2_json[wl_id]:
            updated_L2_json[wl_id][L2_id] = {}

        if L3_name not in updated_L2_json[wl_id][L2_id]:
            updated_L2_json[wl_id][L2_id][L3_name] = {}

        if "updated_test_data" not in updated_L2_json[wl_id][L2_id][L3_name]:
            updated_L2_json[wl_id][L2_id][L3_name]["updated_test_data"] = []

        if L4_id not in updated_L4_data:
            updated_L4_data[L4_id] = {
                "L2_id"   : L2_id,
                "L3_name" : L3_name,
                "L5_ids" : [],
                "L5_name" : []
            }
        updated_L4_data[L4_id]["L5_ids"].append(row["id"])
        updated_L4_data[L4_id]["L5_name"].append(row["test_name"])

        updated_L2_json[wl_id][L2_id][L3_name]["updated_test_data"].append(row["test_name"]) # L3_name is used instead of L3_id as for this specific purpose L3_id was not needed and only L3_name was needed

    # Algorithm above will only collect L2's having new tests uploaded by clients itself
    ################################################################################################
    # Algorithm to add data having new test in subscribed L4

    if len(updated_L4_data) < 1: # No new test updated
        return

    if False: # blocking the below code for now as we need to only send notifications to single app for now.
        async with pool.acquire() as connection:
            q = 'SELECT id FROM eg_whitelabel_clients;'
            res = await connection.fetch(q)

        all_l4_ids = updated_L4_data.keys()
        for row in res:
            wl_id = row['id']
            async with pool.acquire() as connection:
                q = '''
                SELECT ET.test_name AS test_name, ET.section_id AS L4_id FROM eg_tests AS ET
                INNER JOIN eg_%s_section_subscription AS ESS ON ET.section_id = ESS.id
                WHERE ET.section_id = ANY($1::int[])
                ''' % wl_id
                subscribed_res = await connection.fetch(q, all_l4_ids)

            for subscribed_test_row in subscribed_res:
                L4_id = subscribed_test_row['l4_id']
                L2_id = updated_L4_data[L4_id]['L2_id']
                L3_name = updated_L4_data[L4_id]['L3_name']
                this_test_lvl_details = {
                    wl_id : {
                        L2_id : {
                            L3_name : {
                                "updated_test_data" : [subscribed_test_row["test_name"]]
                            }
                        }
                    }
                }

                if wl_id not in updated_L2_json:
                    updated_L2_json[wl_id] = this_test_lvl_details[wl_id]
                else:
                    if L2_id not in updated_L2_json[wl_id]:
                        updated_L2_json[wl_id][L2_id] = this_test_lvl_details[wl_id][L2_id]
                    else:
                        if L3_name not in updated_L2_json[wl_id][L2_id]:
                            updated_L2_json[wl_id][L2_id][L3_name] = this_test_lvl_details[wl_id][L2_id][L3_name]
                        else:
                            if subscribed_test_row["test_name"] not in updated_L2_json[wl_id][L2_id][L3_name]["updated_test_data"]:
                                updated_L2_json[wl_id][L2_id][L3_name]["updated_test_data"].append(subscribed_test_row["test_name"])
    #############################################################################################################

    ########################### Sending Notification to clients and logging ###########################
    for wl_id in updated_L2_json:
        all_updated_L2 = updated_L2_json[wl_id]
        for L2_id in all_updated_L2:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    ########### Getting L2_name from L2_id ###########
                    q = 'SELECT exam_name FROM eg_exams WHERE id = $1'
                    L2_name = await connection.fetchval(q, L2_id)
                    ##################################################
                    fetch_query='SELECT * FROM eg_firebase_notification_data WHERE origin_wl_id = $1 AND exam_id = $2 AND notification_type = 2'
                    row_result = await connection.fetchrow(fetch_query, wl_id, L2_id)

                    if row_result is None: # Row result None means no notification template for the given L2 was present to use for the 'new test' notification
                        ### Checking whether the default notification activity exists in activity table or not ###
                        q = 'SELECT id FROM eg_firebase_android_activity WHERE activity_name = $1'
                        android_activity_id = await connection.fetchval(q, DEFAULT_NOTIFICATION["activity_name"])
                        if android_activity_id is None:
                            print("No relevant activity found")
                            return
                        #############################################################################

                        #### Creating notification template data for non existing notification template ####
                        q = '''
                            INSERT INTO eg_firebase_notification_data (title, content, image_path, activity_id, extra_data, exam_id, notification_type, origin_wl_id)
                            VALUES($1, $2, $3, $4, $5, $6, $7, $8)
                        '''
                        await connection.execute(q,
                            DEFAULT_NOTIFICATION["title"] % L2_name,
                            DEFAULT_NOTIFICATION["content"],
                            DEFAULT_NOTIFICATION["image_path"],
                            android_activity_id,
                            DEFAULT_NOTIFICATION["extra_data"],
                            L2_id,
                            DEFAULT_NOTIFICATION["notification_type"],
                            wl_id
                        )
                        row_result = await connection.fetchrow(fetch_query, wl_id, L2_id)
                ################################################################################
            fcmManager = FCMManager()
            send_to = {
                "mode" : "topic",
                "value" : "eg_%s_L2_%s" % (wl_id, L2_id)
            }
            ################# Converting JSON data to HTML Pop up ###################
            pop_up_L3_HTML = ''
            for L3_name in all_updated_L2[L2_id]:
                L5_HTML_in_L3 = ''
                for L5_name in all_updated_L2[L2_id][L3_name]['updated_test_data']: # Creating HTML template for all L5's in L3
                    L5_HTML_in_L3 += '<li><i class="fa fcc"></i>%s</li>' % L5_name # fcc is used as an alias for fa-check-circle as long class name increase the probability of hitting the limit of fcm payload size

                pop_up_L3_HTML += '''
                    <div>
                        <div class="L3_Name b-b-none">
                            <span>%s</span>
                        </div>
                        <div class="L5_List">
                            <ul>%s</ul>
                        </div>
                    </div>
                ''' % (L3_name, L5_HTML_in_L3) # Composing L3 level HTML template with created L5 level HTML template
            
            pop_up_template_HTML = '''
            <html>
                <head>
                    <meta name="viewport" content="width=device-width, initial-scale=1">
                    <link rel="stylesheet" href="%s/static/css/firebase_app_pop_exam.css">
                </head>
                <body>
                    <div class="card">
                        <div class="header">Newly Added Tests</div>
                        <div class="cont">%s</div>
                    </div>
                </body>
            </html>
                ''' % (FQDN, pop_up_L3_HTML) # Composing final popup HTML from created L3 level HTML
            pop_up_template_HTML = pop_up_template_HTML.replace("\n", " ") # Replacing line breaks with space so that two concurrent spaces can be removed later on
            while "  " in pop_up_template_HTML:
                pop_up_template_HTML = pop_up_template_HTML.replace("  ", " ") # Replacing two spaces with one for minifying the html payload generated
            pop_up_template_HTML = pop_up_template_HTML.replace("> <","><") # Replacing space between opening and closing of html tags
            extra_data = {
                "updated_test_popup_html" : urllib.parse.quote(pop_up_template_HTML) # url encoding data as not encoded data results in lost data for some characters like ':', '"' , .. etc.
            } # storing final pop_up_template_HTML in extra_data to send it to firebase notification
            extra_data = json.dumps(extra_data) # Converting extra_data dictionary to JSON string as FCM API don't accept any other data than string in extra_data paramater
            #########################################################################

            async with pool.acquire() as connection:
                ### Converting activity id to android activity by mapping from eg_firebase_android_activity table ###
                q = 'SELECT activity_name FROM eg_firebase_android_activity WHERE id = $1'
                android_activity = await connection.fetchval(q, row_result['activity_id'])
                ############################################################################

            # Creating Firebase Notification and Sending
            fcmManager.sendAndroidMessage(row_result["title"], row_result["content"], send_to, image=row_result['image_path'], priority='normal', activity=android_activity, activity_data=row_result['activity_data'], extra_data=extra_data)
            print("Sending notification to %s" % send_to)

            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = 'INSERT INTO eg_firebase_notification_log (notification_id, origin_wl_id) VALUES($1, $2)'
                    await connection.execute(q, int(row_result['id']), int(wl_id)) # Logging the notification sent


if __name__ == '__main__':
    """
    This script when executed will send notification to the users subscribed to the topic which has new paper uploaded in last 24 hours.
    Default time interval is 24 hours which can be modified by sending the interval in hours as the first arguement to the script.
    """
    parser = argparse.ArgumentParser()
    parser.add_argument('-i', '--interval', type=int, default=24) # default interval is 24
    parser.add_argument('-cid', '--cronlogid', type=int, default=None) # cron_log_id
    args = parser.parse_args()

    loop = asyncio.get_event_loop()

    try:
        loop.run_until_complete(main(args.interval))
        '''
        Loging success status
        '''
        if args.cronlogid is not None:
            UPDATE_DATA_API_URL = "%s/api/v1/cronservices?action=update_exec_time&api_key=%s" % (getenv('HOME_URL'), getenv('UPSTREAM_KEY'))
            data = {
                "cron_log_id" : args.cronlogid,
                "status" : "1"
            }
            requests.post(UPDATE_DATA_API_URL, json=data)

    except Exception as err: # will be in except if error occurs
        if args.cronlogid is not None:
            '''
            Updating database with the error status code.
            and also writing the error log in file.
            '''
            UPDATE_DATA_API_URL = "%s/api/v1/cronservices?action=update_exec_time&api_key=%s" % (getenv('HOME_URL'), getenv('UPSTREAM_KEY'))
            data = {
                "cron_log_id" : args.cronlogid,
                "status" : "2"
            }
            requests.post(UPDATE_DATA_API_URL, json=data)
            exc_type, exc_value, exc_tb = sys.exc_info()
            traceback_lines = ''.join(traceback.format_exception(exc_type, exc_value, exc_tb))
            with open("cron_service_error.log", "a") as f:
                f.write("{1} send_test_update_notification {1}\n {0}\n{2}\n".format(traceback_lines, "*"*15, "*"*45)) # Adding send_test_update_notification in the error log message to differentiate the error
