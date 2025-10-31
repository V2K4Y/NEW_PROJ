import asyncio, os
import json
import logging
import re
import sys
from bisect import bisect_left
import traceback
import random
from collections import OrderedDict
from datetime import datetime, timedelta
from os import getenv, makedirs, mkdir, remove
from os.path import dirname, exists, join, splitext
from uuid import uuid4
import base64
import aiohttp
import asyncpg
from dateutil import tz
from dotenv import load_dotenv
from tornado.web import escape, HTTPError, StaticFileHandler
from tornado.ioloop import IOLoop

from handlers.services.notifications.main import Mail_Notification
from handlers import common
from werkzeug.security import gen_salt

# FCM
from google.oauth2 import service_account
import google.auth.transport.requests

# Configuring logging to show timestamps
logging.basicConfig(format='[%(asctime)s] p%(thread)s {%(filename)s:%(lineno)d} %(levelname)s - %(message)s',
                    datefmt='%H:%M:%S',
                    level=logging.DEBUG
                    )

dotenv_path = join(dirname(__file__), '.env')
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

################################################################################################################################

# The main idea is that all the media elements for a client should be placed in a separate folder owned by it.
# Inside that folder there has to be various categories defined, and the actual media should be dumped inside these category folders.
# Together "WHITELABEL_CLIENT_MEDIA_TYPES_FOLDER_NAME_MAPPING" and "getWhitelabelClientMediaLocation()" takes care of all the aspects like figuring out the client folder id & category id, as its meant to be a general purpose.

WHITELABEL_CLIENT_MEDIA_TYPES_FOLDER_NAME_MAPPING = {
    'current_affair': 'current_affair_images',
    'offers': 'offer_images',
    'reports': 'pdf_reports',
    'firebase_notification': 'firebase_notification_images',
    'qc_screenshots': 'qc_screenshots',
    'emam_menu': 'exam_menu',
    'custom_html_pages': 'custom_html_pages',
    'login_signup_images': 'login_signup_images',
    'l2_exam_images': 'l2_exam_images',
    'crypt_cbc_private_key': 'cbc_private_key',
    'global_question_tag_article_images': 'global_question_tag_article_images',
    'book_quary': 'book_quary_image',
    'homepage_vertical_design': 'homepage_vertical_design',
    'dropbox_live_class_video': 'dropbox_live_class_video',
    'dropbox_uploaded_video': 'dropbox_uploaded_video',
    'video_course_images': 'video_course_images',
    'dropbox_course_ebook': 'dropbox_uploaded_ebook',
    'ebook_course_images': 'ebook_course_images',
    'live_class_course_images': 'live_class_course_images',
    'current_news': 'current_news',
    'global_question_tag_article_pdf': 'global_question_tag_article_pdf',
    'certificates' : 'certificates',
    'ios_asset_link_file': 'ios_asset_file_json',
    'assetlinks' : 'assetlinks',
    'homepage_template_2_images': 'homepage_2_images',
    'homepage_template_3_images': 'homepage_3_images',
    'homepage_template_4_images': 'homepage_4_images',
    'homepage_template_5_images': 'homepage_5_images',
    'homepage_template_6_images': 'homepage_6_images'
}

async def getDropboxAppsBasePaths(pool):
    '''
    For security reason we never expose the credentials of dropbox app of live folder. Hence to achieve uploading on dropbox from
    client side, we first dump it in a temporary folder, and then from server side we move it into the actual folder. And to do that,
    the main dropbox app needs the root locations of both the apps, which is stored in 'eg_general_configurations_data' table.
    '''
    async with pool.acquire() as connection:
        q = '''
            SELECT meta_key, meta_value FROM eg_general_configurations_data
            WHERE meta_key = ANY($1::TEXT[]);
            '''
        dropbox_apps_base_paths = await connection.fetch(q, ['dropbox_base_path_temp_folder', 'dropbox_base_path_live_folder'])
    return {
        dropbox_apps_base_paths[0]['meta_key']: dropbox_apps_base_paths[0]['meta_value'],
        dropbox_apps_base_paths[1]['meta_key']: dropbox_apps_base_paths[1]['meta_value']
    }

def getWhitelabelClientMediaLocation(category, eg_hosttable_prefix):
    eg_hosttable_prefix_hashed = eg_hosttable_prefix + 251994        # We add a random number offset to prevent exposing original client id in URL
    media_folder_name = WHITELABEL_CLIENT_MEDIA_TYPES_FOLDER_NAME_MAPPING.get(category)
    if media_folder_name:
        directory_location = "%s/%s/%s" % (getenv('WHITELABEL_CLIENT_MEDIA_PATH'), eg_hosttable_prefix_hashed, media_folder_name)
        return directory_location
    else:
        return None

async def getDropboxTempLink(eg_hosttable_prefix, access_token, dropbox_file_path):
    url = "https://api.dropboxapi.com/2/files/get_temporary_link"
    req_headers = {
        'Authorization': 'Bearer %s' % access_token
    }
    data = {
        "path": dropbox_file_path
    }
    try_proxy_dropbox_server = False
    async with aiohttp.ClientSession() as session:
        # The client "lawwithtwins.com" consumes an extreme amount of bandwidth. Hence we want to route all traffic of this client to Cloudfront to save Dropbox.
        if eg_hosttable_prefix == 4625:
            try_proxy_dropbox_server = True
        else:
            async with session.post(url, json=data, headers=req_headers) as resp:
                resp_json = await resp.json()
                '''
                When the dropbox 4TB bandwidth is exhausted we get below JSON in response:
                {
                    'error_summary': 'not_allowed/', 
                    'error': {
                        '.tag': 'not_allowed'
                    }
                }
                '''
                if resp.status == 409 and (resp_json.get('error') and resp_json['error'].get('.tag') and resp_json['error']['.tag'] == 'not_allowed'):
                    try_proxy_dropbox_server = True
                elif resp.status == 409 and resp_json.get('error').get('path').get('.tag') == "not_found":
                    return "not_found"
                else:
                    return False if resp.status != 200 else resp_json['link']

        if try_proxy_dropbox_server:
            try:
                url = "https://dbsproxystream.edugorilla.com/download"
                payload = {
                    'token': access_token, 
                    'path': dropbox_file_path
                }
                async with session.post(url, data=payload) as resp:
                    return False if resp.status != 200 else (await resp.json())['url']
            except:
                return False

################################################################################################################################


################################################################################################################################
# ENSURE BASIC MEDIA FOLDER STRUCTURE
if not exists(getenv("USER_MEDIA_PATH")):
    mkdir(getenv("USER_MEDIA_PATH"))
if not exists(getenv("USER_MEDIA_IMAGE_PATH")):
    mkdir(getenv("USER_MEDIA_IMAGE_PATH"))
if not exists(getenv("WHITELABEL_IMAGE_PATH")):
    mkdir(getenv("WHITELABEL_IMAGE_PATH"))
if not exists(getenv("PLUGGABLE_IMPORT_QUEUE_PATH")):
    makedirs(getenv("PLUGGABLE_IMPORT_QUEUE_PATH"))
if not exists(getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH")):
    mkdir(getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH"))
if not exists(getenv("HOMEPAGE_BLACK_STRIP_PATH")):
    mkdir(getenv("HOMEPAGE_BLACK_STRIP_PATH"))
if not exists(getenv("TEMP_DUMP_FOLDER")):
    mkdir(getenv("TEMP_DUMP_FOLDER"))
if not exists(getenv("WHITELABEL_CLIENT_MEDIA_PATH")):
    mkdir(getenv("WHITELABEL_CLIENT_MEDIA_PATH"))

if not exists("static/media/qdump"):
    mkdir("static/media/qdump")
if not exists("static/json/coupon_menu"):
    mkdir("static/json/coupon_menu")
if not exists("static/sitemaps"):
    mkdir("static/sitemaps")
################################################################################################################################


################################################################################################################################
# Generate config for tornado

'''
Below L0 exams are currently listed in Type A

 id  |             exam_name            | level
-----+----------------------------------+-------
 518  | Civil Services                  |   0
 519  | Management                      |   0
 520  | Medical                         |   0
 522  | Designing                       |   0
 528  | Engineering Entrance            |   0
 535  | Graduate Engineering            |   0
 541  | IT Placement Papers             |   0
 1096 | Finance                         |   0

You will find a reference to these IDs in the setting key "prestigious_exam_l0_ids" below.
'''

# These are exams that should show only L2 package for whitelabel_priviledge_client_id. In non whitelabel_priviledge_client_id, general defined package relationship will be followed.
L2_IDS_THAT_MUST_SHOW_ONLY_L2_PACKAGE = {
    8, 255, 693, 318, 214, 1909, 1710, 234, 298, 1215, 300, 24, 290, 289, 623, 236,
    # Below L2 IDs belong to the L1s: CSIR NET and UGC NET
    596, 1708, 589, 127, 126, 1046, 681, 609, 1154, 611, 618, 599, 1160, 1329, 1480, 598, 612, 617, 605, 602, 604, 600, 603, 1838, 613, 615, 601, 610, 616, 694, 1839,
    # Below L2 IDs belongs to L0s: School Level - All India
    386, 387, 388, 389, 390, 391, 392, 393, 395, 396, 397, 398, 399, 400, 402, 403, 406, 409, 411, 413, 415, 416, 418, 426, 427, 428, 443, 445, 504, 506, 507, 545, 546, 677, 678, 679, 680, 973, 974, 975, 1140, 1630, 1660, 1894, 1895,
    # Below L2 IDs belongs to L0s: School Level - State Boards
    423, 424, 436, 439, 447, 448, 453, 454, 456, 457, 467, 468, 473, 474, 476, 477, 479, 480, 485, 486, 876, 1542, 1543, 1544, 1545, 1546, 1547, 1548, 1549, 1550, 1551, 1552, 1554, 1555, 1556, 1557, 1558, 1559, 1560, 1561, 1562, 1563, 1564, 1565, 1566, 1568, 1569, 1570, 1571, 1572, 1573, 1574, 1576, 1577, 1578, 1579, 1580, 1581, 1583, 1584, 1585, 1586, 1587, 1588, 1589, 1590, 1591, 1592, 1593, 1594, 1595, 1596, 1597, 1598, 1599, 1600, 1601, 1602, 1603, 1604, 1605, 1606, 1607, 1608, 1609, 1610, 1611, 1612, 1613, 1614, 1615, 1616, 1617, 1618, 1619, 1620, 1833, 1889, 1890, 1911, 1912, 1913, 1914, 1915
}


class EgStaticFileHandler(StaticFileHandler):
    def validate_absolute_path(self, root, absolute_path):
        '''
        For React powered mobile web code, it internally navigates from  ".../index.html" to ".../index.html/l2_page".
        Due to this sometimes the browser remembers the URL ".../index.html/l2_page" and when the app is opened again, the URL request falls on server which eventually gives 404.

        Therefore we need to handle this URL in a special way by sending it back to original URL ".../index.html"
        Documentation: https://www.tornadoweb.org/en/stable/web.html#tornado.web.StaticFileHandler.validate_absolute_path
        '''
        # Check if the request path matches the specific URL requiring a redirect
        if self.request.path == "/static/react_frontend_shaman/index.html/l2_page":
            # Redirect to the new URL
            self.redirect("/static/react_frontend_shaman/index.html", permanent=True)
            return None  # Stop further processing for this request
        if self.request.path == "/robots.txt":
            # Redirect to the new URL
            self.redirect("/robots", permanent=True)
            return None  # Stop further processing for this request

        # For all other paths, proceed with the default validation
        return super().validate_absolute_path(root, absolute_path)


async def get_config():
    # Load the GRAM HATT decrypt key
    with open('grm_haat_secret_key', 'rb') as f:
        grm_haat_secret_key = f.read()

    config_dict = {
        'template_path': join(dirname(__file__), 'template'),
        'static_path': join(dirname(__file__), 'static'),
        'static_handler_class': EgStaticFileHandler,
        'pool': await asyncpg.create_pool(PG_CONFIG['dsn']),
        'cookie_secret': getenv('COOKIE_SECRET'),
        'l2_ids_that_must_show_only_l2_package': L2_IDS_THAT_MUST_SHOW_ONLY_L2_PACKAGE,
        'l0_ids_that_must_not_show_mega_pack': {529, 949},          # The idea is that these L0 belonged to Type B category and were eventually moved into Type A. However the package mapping isn't updated due to some business problems. Hence we are explicitly not showing "Mega Package" in them.
        'login_url': "/signup",
        'login_url_global_user': "/global_user/login",
        'whitelabel_clientlist': dict(),
        'whitelabel_priviledge_client_id': int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')),
        'homepage_masthead_users_count': int(getenv('HOMEPAGE_MASTHEAD_USERS_COUNT')),
        'prestigious_exam_l0_ids': {518, 519, 520, 522, 528, 535, 541, 1096},
        'recruitment_client_id': 28,
        'languages_supported': getSupportedLanguages(),
        'log': logging.getLogger(),
        'default_handler_class': common.Default404Handler,
        'grm_haat_secret_key': grm_haat_secret_key
    }
    if getenv('DB_HOST') == 'ts-staging.c6xeo6e0wsc5.ap-south-1.rds.amazonaws.com':
        config_dict['autoreload'] = True
        config_dict['compiled_template_cache'] = False
        config_dict['static_hash_cache'] = False
    return config_dict
################################################################################################################################


################################################################################################################################
'''
General functions to be available throughout tornado by imports.
Main idea behind this is, not to overload BaseHandler. Because that class is instantiated for every single request.
Hence trying to keep it as light as possible. Listed below are those functions:
    01. seo_transform()                         : This small child does the transformation of a string to a url friendly string worthy of being put in the url
    02. replaceImage()                          : Used for replacing uploaded image name with new random image name before question submit in admin.py
    03. replaceSupSub()                         : Used for replacing superscript & subscript shortcode before question submit in admin.py
    04. getCurrentTime()                        : Used to get the current UTC aware datetime object
    05. updatePackInfo()                        : To update the description, test_count for L0, L2 packages based on the subscribed content
    06. updateCouponPopupJSON()                 : Generates the JSON for various coupon groups existing. It will be later referenced as part of AJAX call
    07. broadcastUpdate()                       : Used to bradcast the update to all running instances of this application
    08. externalServices()                      : Route for external services
    09. updateNewL3packageMap()                 : When a new L3 is created, update the "eg_l3_id_package_map" with it
    10. privilegeClientL1L2L3L4Creation()       : If privileged client creates any new L1, L2, L3, L4, auto-subscribe all WL Clients if the current ids parent is subscibed by it
    11. saveFileUsingFileHandle()               : Function takes the file handle obtained from POST data of input 'file' type, and return the relative path of stored file.
    12. saveImageFileUsingFileHandle()          : This function supercedes the features of "saveFileUsingFileHandle()" and is meant to be its advanced general purpose form.
    13. deleteImageFileUsingIdFilename()        : This function is used to delete the whitelabel client image file using "media_category", "eg_hosttable_prefix" and "img_filename"
    14. sendMailNotification()                  : Send e-mail notification
    15. requestHandlerErrorLogging()            : Log error when exception arises in Tornado's Request Handler
    16. userTestAccessEligibility()             : Check whether a user is allowed to access the current "exam" based on active subscription 
                                                  and additional check of test allotment if classroom assistance program is enabled
    17. lazyUpdateClientJSONFiles()             : This function invokes "updatePackInfo()" and "updateCouponPopupJSON()", using a db connection from "pool".
                                                  It parameters are connection pool, and eg_hosttable_prefix unlike the mentioned child function calls that accept single connection.
                                                  Its was created for situations like package name change, when multiple JSON files needs to updated without making the client wait for it.
                                                  Updating JSON files are slow, becasue they need Disk IO. Hence as we cannot do it on the same db connection use by the original API call.
    18. getFormattedXDAHeaders()                : This function encapsulates the task of extracting the device data headers present in the request.
    19. getDeviceIdsUsingXDAHeaders()           : This function is used to calculte xda_device_id and android_app_package_version_id from xda_header
                                                  Its data will be directly dumped in the table. Therefore based on the table schema it has to maintain a max character limit of 255
    20. genPaySuccessAttrs()                    : The function "awaitPaymentSuccess()" defined in "handlers/api.py" requires a small copy of attributes of class "BaseHandler" defined in "handlers/base.py"
                                                  Its done because there are situations when we can't pass the entire "self" and it has to be recreated.
    21. getDateUnitUsingDaysgap()               : This function is used to calculate nearest unit of date from days_gap. If days_gap is not explicitly passed it will be calculated from daterange_timestamp
    22. insertNewUserInDB()                     : Standard function used to insert a new user in database and return back the newly created entry. Also in situations of social-signin when "user_phone" is not known before-hand, it gives a specific pattern to it for easy detection to re-verify later.
    23. sanitizePhoneNo()                       : This function is used to sanitize phone no
    24. generateType3Coupons()                  : This function is strictly used for generating type 3 coupons only. To ensure this fact, only type 3 coupin groups are enabled in table `eg_coupon_group`
    25. getIPAddress()                          : This function is used to get IP Address Of the current user during signup.
    26. createMenuJson()                        : This function will generate the json structured data for menu according to client.
    27. getTopicTagIdsWhichMustHasPassage()     : This function will return the topic_tag_ids which must has passage.
    28. getCurrencyDetailsByCurrencyId()        : This function will return the currency for given currency id.
    29. getAppleTierClosestValue()              : Return the next closest value of Apple's pricing slab tier for the passed value in function argument.
'''

def seo_transform(x):
    # Keeping only alphabets, numbers and space
    t1 = ''.join([i for i in x if i.isalnum() or i == ' ' or i == '/'])
    # Remove consecutive space
    t2 = ' '.join(t1.split())
    # (Converting space and '/' to '-') and (Converting overall to lowercase)
    t3 = t2.replace(' ', '-').replace('/', '-').lower()
    return t3

# Used for replacing uploaded image name with new random image name before question submit in admin.py
def replaceImage(x, old_name, new_path):
    '''
    This has to be robust, because sometimes when image is inseretd, trumbowyg embeds additional
    <span> tag in between {{...}}, if that text block already had some style information.
    Therefore below is our robust algo:
        1. While adding the new path, the passed value will be a relative path. Make sure you convert it into absolute path.
           Otherwise while editing which happens inside the dashboard and not in "/", the relative nature will make the image unreachable.
        2. Find any text in between {{ }}
        3. If the string `old_name` exists in the matched group, replace the entire match with new_path.
    '''
    new_path = "%s/%s" % (getenv('HOME_URL'), new_path)
    new_name = '<img src="{0}" class="img-responsive" style="display: inline;">'.format(new_path)
    for mat in re.findall("{{.*?}}", x):
        if old_name in mat:
            x = x.replace(mat, new_name)
    return x

# Used for replacing superscript & subscript shortcode before question submit in admin.py
def replaceSupSub(x):
    # Replacing superscript
    matches = re.findall(r"\[\[(.*?)\]\]", x)
    for mat in matches:
        x = x.replace("[[%s]]"%mat, "<sup>%s</sup>"%mat)
    # Replacing subscript
    matches = re.findall(r"\(\((.*?)\)\)", x)
    for mat in matches:
        x = x.replace("((%s))"%mat, "<sub>%s</sub>"%mat)
    return x

def getCurrentTime():
    return datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

def getTopicTagIdsWhichMustHasPassage():
    topic_tag_ids = [2, 43, 591, 637, 713, 2750]
    return topic_tag_ids

async def updatePackInfo(connection, eg_hosttable_prefix):
    # Get the active packages
    q = '''
        SELECT EEP.ID AS pack_id, EEPWL.pack_name, EEP.level_applicable, EEP.pack_type
        FROM eg_%s_exam_package_wl_client AS EEPWL
        INNER JOIN eg_exam_packages AS EEP ON EEP.ID = EEPWL.ID;
        ''' % eg_hosttable_prefix
    packages = await connection.fetch(q)

    # Below pack types are the ones that unlock only 1 exam in the level they are applicable.
    # This check will allow to ignore the current level name, and treat the package as though belonging to the next level
    # just for the same of filling inner details
    same_level_single_unlock = ['PT_1', 'PT_2', 'PT_4', 'PT_5']

    for pack in packages:
        #######################################################################################
        '''
        Query level differentiation:
            • JA is used to refer to L0 / L2 depending on level_applicable 1 / 2 respectively
            • JB is used to refer to L1 / L3 depending on level_applicable 1 / 2 respectively
            • JC is used to refer to L2 / L4 depending on level_applicable 1 / 2 respectively
        '''

        level_applicable = pack['level_applicable']
        if pack['pack_type'] in same_level_single_unlock:
            # Increase the level applicable so that contents of next level are shown in dscription
            # This is needed because when a package is applicable at Level but it only unlocks 1 exam at that level.
            # In that case there is no need to keep the top level name in the JSON as the views will be very empty.
            # and inner details will come only on hover. So better to take the immediate inner levels to the outside.
            level_applicable += 1

        # The idea of below is that, we want to add an extra condition in normal queries to not consider the L2 ids for packages that are not L2 based (not of type 'PT_4'. You can find the package type conventions in createTables.py)
        # Adding the extra condition will prevent those L2s ending up in the package description. Selective exclusion of the L2 ids are done for the ones defined in variable "L2_IDS_THAT_MUST_SHOW_ONLY_L2_PACKAGE"
        priviledge_client_l2_id_exclusion_query_condition = ""
        if eg_hosttable_prefix == int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')) and pack['pack_type'] != 'PT_4':
            priviledge_client_l2_id_exclusion_query_condition = "AND L2.ID NOT IN (%s)" % ', '.join(map(lambda x: str(x), L2_IDS_THAT_MUST_SHOW_ONLY_L2_PACKAGE))

        if level_applicable == 0:
            # Get the subscribed L2s with their parnet relationship whose name will come in description
            q = '''
                SELECT COALESCE(LL0.exam_name, L0.exam_name) as JA, COALESCE(LL1.exam_name, L1.exam_name) AS JB, COALESCE(LL2.exam_name, L2.exam_name) AS JC, L2.ID AS count_param
                FROM eg_exams AS L0
                INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                WHERE L2.ID IN (
                    SELECT _L3.exam_id
                    FROM eg_l3_id_package_map AS LIPM
                    INNER JOIN eg_sections AS _L3 ON _L3.ID = LIPM.l3_id
                    WHERE LIPM.package_id = $1
                ) %s
                ORDER BY L1.popularity, L1.exam_name, L2.popularity;
                ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, priviledge_client_l2_id_exclusion_query_condition)

        elif level_applicable == 1:
            # Get the subscribed L2s with their parnet relationship whose name will come in description
            # Currently no L1 package is defined. But sometimes a given L0 package is treated as L1 only for the sake of extracting name.
            # This is well defined at the start of this function.
            q = '''
                SELECT COALESCE(LL1.exam_name, L1.exam_name) AS JA, COALESCE(LL2.exam_name, L2.exam_name) AS JB, COALESCE(LL3.section_name, L3.section_name) AS JC, L2.ID AS count_param
                FROM eg_exams AS L1
                INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                WHERE L3.ID IN (
                    SELECT l3_id
                    FROM eg_l3_id_package_map AS LIPM
                    WHERE LIPM.package_id = $1
                ) %s
                ORDER BY L1.popularity, L2.popularity, L3.popularity;
                ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, priviledge_client_l2_id_exclusion_query_condition)

        elif level_applicable == 2:
            # Get the subscribed L4s with their parnet relationship whose name will come in description
            q = '''
                SELECT COALESCE(LL2.exam_name, L2.exam_name) AS JA, COALESCE(LL3.section_name, L3.section_name) AS JB, COALESCE(LL4.section_name, L4.section_name) AS JC, L2.ID AS count_param
                FROM eg_exams AS L2
                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                INNER JOIN eg_l3_id_package_map AS LIPM ON  LIPM.l3_id = L3.ID
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                WHERE LIPM.package_id = $1 %s
                ORDER BY L3.popularity, L4.popularity;
                ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, priviledge_client_l2_id_exclusion_query_condition)

        elif level_applicable == 3:
            # Get the subscribed L5s with their parnet relationship whose name will come in description
            q = '''
                SELECT COALESCE(LL3.section_name, L3.section_name) AS JA, COALESCE(LL4.section_name, L4.section_name) AS JB, COALESCE(LL5.test_name, L5.test_name) AS JC, L3.id AS count_param
                FROM eg_sections AS L3
                INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                INNER JOIN eg_l3_id_package_map AS LIPM ON  LIPM.l3_id = L3.ID
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                INNER JOIN eg_test_meta AS ETM ON L5.ID = ETM.ID
                LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                WHERE LIPM.package_id = $1 AND ETM.visibility = 9 AND ETM.origin_wl_id IN (%s, %s)
                ORDER BY L3.popularity, L4.popularity, ETM.popularity;
                ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))

        elif level_applicable == 4:
            # Currently no L4 package is defined. But sometimes a given L3 package is treated as L4 only for the sake of extracting name.
            # This is well defined at the start of this function.
            q = '''
                SELECT COALESCE(LL4.section_name, L4.section_name) AS JA, COALESCE(LL5.test_name, L5.test_name) AS JB, COALESCE(LL5.test_name, L5.test_name) AS JC, L4.id AS count_param
                FROM eg_sections AS L4
                INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                INNER JOIN eg_test_meta AS ETM ON L5.ID = ETM.ID
                LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                WHERE L4.ID IN (
                    SELECT _L4.ID
                    FROM eg_l3_id_package_map AS LIPM
                    INNER JOIN eg_sections AS _L3 ON _L3.ID = LIPM.l3_id
                    INNER JOIN eg_sections AS _L4 ON _L4.parent_id = _L3.ID
                    WHERE LIPM.package_id = $1
                ) AND ETM.visibility = 9 AND ETM.origin_wl_id IN (%s, %s)
                ORDER BY L4.popularity, ETM.popularity;
                ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))

        else:
            continue

        #######################################################################################
        # Aggregate and form insights
        candidates = await connection.fetch(q, pack['pack_id'])
        q = '''
            SELECT COUNT(1)
            FROM eg_tests AS ET
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
            WHERE section_id IN (
                SELECT ES.ID
                FROM eg_sections AS ES
                INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID = ES.ID
                WHERE ES.%s=ANY($1::int[]) AND ES.level=4
            )
            AND ETM.visibility=9;
            ''' % (eg_hosttable_prefix, 'exam_id' if level_applicable in [0, 1, 2] else ('parent_id' if level_applicable == 3  else 'id'))
        test_count = await connection.fetchval(q, set([_['count_param'] for _ in candidates]))
        pack_name = pack['pack_name']

        JA_groups = OrderedDict()
        for cand in candidates:
            JA, JB, JC = cand['ja'], cand['jb'], cand['jc']
            if JA not in JA_groups:
                JA_groups[JA] = OrderedDict()
            if JB not in JA_groups[JA]:
                JA_groups[JA][JB] = []
            JA_groups[JA][JB].append(JC)
        #######################################################################################
        # Generate HTML
        breakdown_candidates = OrderedDict()
        for JA_name, JB_groups in JA_groups.items():
            total_tests = 0
            temp = OrderedDict()
            for JB_name, JCs in JB_groups.items():
                if len(JCs) == 1:
                    # With 1 child, JA and JB name is same. So we keep the 3rd JC empty for symmetry, and let the end client not render it.
                    temp[JB_name] = []
                else:
                    temp[JB_name] = JCs
                if level_applicable == 3:
                    total_tests += len(JCs)
            # We change JA_name in case of level_applicabe = 3, to include total number of tests available.
            JA_name = "%s %s" % (total_tests, JA_name) if total_tests else JA_name
            breakdown_candidates[JA_name] = temp

        DS = dict()
        DS['descendents'] = breakdown_candidates
        DS['description'] = "Buy the best online tests available for %s in the lowest price. This will cover all the exams listed below:" % pack_name
        DS = escape.json_encode(DS)
        #######################################################################################
        # Update database
        q = "UPDATE eg_%s_exam_package_wl_client SET pack_descr=$1, l5_test_count=$2 WHERE ID=$3;" % eg_hosttable_prefix
        await connection.execute(q, DS, test_count, pack['pack_id'])

async def updateCouponPopupJSON(connection, eg_hosttable_prefix):
    reduce_json_data_of_coupon_grp_ids = [178, 208]
    exclude_coupon_groups_code = ['1098']    # 1098 Group code is belongs to All Products Key coupon group which is excluded because its JSON is very heavy in size and it is not required.
    additional_q = ""
    query_data = []
    if exclude_coupon_groups_code:
        additional_q = "AND group_code != ALL($1::TEXT[])"
        query_data.append(exclude_coupon_groups_code)
    async with connection.transaction():
        q = "SELECT ID, level_applicable FROM eg_coupon_groups WHERE activation_code_only=true %s;" % additional_q
        groups = await connection.fetch(q, *query_data)

        for grp in groups:
            '''
            Query level differentiation:
                • JA is used to refer to L0 / L2 depending on level_applicable 1 / 2 respectively
                • JB is used to refer to L1 / L3 depending on level_applicable 1 / 2 respectively
                • JC is used to refer to L2 / L4 depending on level_applicable 1 / 2 respectively
            '''
            if grp['level_applicable'] == 0:
                q = '''
                    SELECT COALESCE(LL0.exam_name, L0.exam_name) AS JA, COALESCE(LL1.exam_name, L1.exam_name) AS JB, COALESCE(LL2.exam_name, L2.exam_name) AS JC, X.package_id, X.pack_name
                    FROM (
                        SELECT EPM.package_id, EEPWC.pack_name, _L2.ID AS l2_id
                        FROM eg_coupongroup_package_map AS CPM
                        INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = CPM.package_id
                        INNER JOIN eg_l3_id_package_map AS EPM ON CPM.package_id = EPM.package_id
                        INNER JOIN eg_sections as _L3 ON _L3.ID = EPM.l3_id
                        INNER JOIN eg_exams as _L2 ON _L2.ID = _L3.exam_id
                        WHERE CPM.coupongroup_id=$1
                        GROUP BY EPM.package_id, EEPWC.pack_name, l2_id
                    ) AS X
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = X.l2_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = LL2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                    ORDER BY L0.popularity, L1.exam_name, L1.popularity, L2.popularity;
                    ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix)
            elif grp['level_applicable'] == 2:
                # Below we have given an "INNER JOIN" on "Level 1" exams just for the sake of "ORDER BY" so that we can
                # make all L2s belonging to the same L1 appear together in the popup JSON
                q = '''
                    SELECT COALESCE(LL2.exam_name, L2.exam_name) AS JA, COALESCE(LL3.section_name, L3.section_name) AS JB, COALESCE(LL4.section_name, L4.section_name) AS JC, X.package_id, X.pack_name
                    FROM (
                        SELECT EPM.package_id, EPM.l3_id, EEPWC.pack_name
                        FROM eg_coupongroup_package_map AS CPM
                        INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = CPM.package_id
                        INNER JOIN eg_l3_id_package_map AS EPM ON CPM.package_id = EPM.package_id
                        WHERE CPM.coupongroup_id=$1
                        GROUP BY EPM.package_id, EPM.l3_id, EEPWC.pack_name
                    ) AS X
                    INNER JOIN eg_sections AS L3 ON L3.ID = X.l3_id
                    INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    ORDER BY L1.popularity, L1.ID, L2.popularity, L3.popularity, L4.popularity;
                    ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix)
            elif grp['level_applicable'] == 3:
                q = '''
                    SELECT COALESCE(LL3.section_name, L3.section_name) AS JA, COALESCE(LL4.section_name, L4.section_name) AS JB, COALESCE(LL5.test_name, L5.test_name) AS JC, X.package_id, X.pack_name
                    FROM (
                        SELECT EPM.package_id, EPM.l3_id, EEPWC.pack_name
                        FROM eg_coupongroup_package_map AS CPM
                        INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = CPM.package_id
                        INNER JOIN eg_l3_id_package_map AS EPM ON CPM.package_id = EPM.package_id
                        WHERE CPM.coupongroup_id=$1
                        GROUP BY EPM.package_id, EPM.l3_id, EEPWC.pack_name
                    ) AS X
                    INNER JOIN eg_sections AS L3 ON L3.ID = X.l3_id
                    INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    ORDER BY L3.popularity, L4.popularity;
                    ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix)
            else:
                continue
            res = await connection.fetch(q, grp['id'])
            if not res:
                continue
            order = OrderedDict()
            for r in res:
                pack_name = r['pack_name']
                JB, JC = r['jb'], r['jc']
                if pack_name in order:
                    if JB in order[pack_name][1]:
                        order[pack_name][1][JB].append(JC)
                    else:
                        order[pack_name][1][JB] = [JC]
                else:
                    order[pack_name] = [r['package_id'], OrderedDict([(JB, [JC])])]
            
            dmp_data = []
            for key, value in order.items():
                # limiting data with for coupon group id which generates heavy JSON FILES
                if grp['id'] in reduce_json_data_of_coupon_grp_ids:
                    # Modify the data with ellipsis if needed
                    data = [
                        (k, (v[:5] + ['...']) if len(v) > 5 else v)
                        for k, v in list(value[1].items())[:5]
                    ]
                    # Append module count text if there are more than 5 items
                    if len(value[1]) > 5:
                        remaining_count = len(value[1]) - 5
                        display_count = remaining_count
                        if remaining_count > 10:
                            display_count = "%s+" % ((remaining_count // 10) * 10)
                        else:
                            display_count = str(remaining_count)
                        data.append(("%s module%s" % (display_count, "s" if remaining_count > 1 else ""), [""]))
                    dmp_data.append([key, value[0], data])
                else:
                    # Append the entire items without modification for non-matching IDs
                    dmp_data.append([key, value[0], list(value[1].items())])

            with open('static/json/coupon_menu/coupgrp_%s_%s.json' % (eg_hosttable_prefix, grp['id']), 'w') as f: 
                f.write(json.dumps(dmp_data))

async def broadcastUpdate(log, eg_hosttable_prefix, action='update_origin_wl_id', delete_old_domain=None):
    '''
    We have kept the default action as "update_origin_wl_id" because of below reasons:
        • This function has historically been used for that, and majority of the calls to this function are for the default action
        • Keep the usage of function "broadcastUpdate()" simple by keeping the mandatory arguments minimal
        • The name of default action is also intutively closer to the function's meaning
    '''
    data = {
        'eg_hosttable_prefix': eg_hosttable_prefix,
        'action': action
    }
    if delete_old_domain is not None:
        data['delete_old_domain'] = delete_old_domain
    agent_url = 'http://localhost:%s/broadcast_update' % getenv('BROADCAST_AGENT_PORT')
    async with aiohttp.ClientSession() as session:
        log.info('Calling broadcast agent at: %s' % agent_url)
        await session.post(agent_url, data=data)


async def externalServices(log, url, data):
    async with aiohttp.ClientSession() as session:
        log.info('Calling external service: %s' % url)
        await session.post(url, data=data)


async def updateNewL3packageMap(connection, eg_hosttable_prefix, l3_id):
    ''''
    The main idea of this function is to auto add newly created L3 into all the package maps,
    that it is supposed to belong to.
    For this we get all the packages that its ancestors belong (L0, L1, and L2), and add it into those packages,
    because ultimately all package mapping boil down to L3. Earlier it used to be L2, but eventually it became L3,
    as WL client needed the capability to create new L3. Hence the keyword "New" in the name of the function.

    Get all the packages that the L3 might be covered into.
    Going from exams/setions to packages will be more efficient than the other way round.
    Below is the algorithm:
        1. Get the L2, L1, L0 for the current L3
        2. Then for each of these level, obtain the package offered from "eg_examid_package_map_theoretical"
        3. Update in "eg_l3_id_package_map" for the packages obtained from above
    '''
    # Get the L2, L1, L0 for the given L3
    q = '''
        SELECT L0.ID AS l0_id, L1.ID AS l1_id, L2.ID AS l2_id
        FROM eg_sections AS L3
        INNER JOIN eg_exams AS L2 ON L3.exam_id = L2.ID
        INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
        INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
        WHERE L3.ID=$1;
        '''
    l3s_parents = await connection.fetchrow(q, l3_id)

    # Get the packages covered by them
    q = '''
        SELECT EP.ID, EP.validity, EP.level_applicable, EPMT.exam_id, EPMT.section_id
        FROM eg_exam_packages AS EP
        INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id = EP.ID
        WHERE EP.level_applicable != 3;
        '''
    packages = await connection.fetch(q)
    for pack in packages:
        if pack['level_applicable'] == 0:
            if pack['exam_id'] == l3s_parents['l0_id']:
                q = "INSERT INTO eg_l3_id_package_map(package_id, l3_id) VALUES($1, $2);"
                await connection.execute(q, pack['id'], l3_id)
        elif pack['level_applicable'] == 1:
            # No L1 packages defined as of now
            pass
        elif pack['level_applicable'] == 2:
            if pack['exam_id'] == l3s_parents['l2_id']:
                q = "INSERT INTO eg_l3_id_package_map(package_id, l3_id) VALUES($1, $2);"
                await connection.execute(q, pack['id'], l3_id)


async def privilegeClientL1L2L3L4Creation(connection, new_id_level, new_id, parent_id, include_priv_client=False):
    '''
    Auto-subscribe all WL client with newly created ID, only if its immediate parent was in their subscription list.
    If parent is missing, this implies that the client is not interested in that type of exams.

    Also notice that we are not updating the "popularity" column of levels at the time of insert,
    just like we did when a client subscribed to exams/sections in function "chain_subscribe()" of wl_admin.py.
    This is done for following reasons:
        1. As the priviledged client created it just now, cretaed level popularity would have a default value 0.
           Hence no need to update this default value across all tables.
        2. Later this value will get updated when the priviledged client updates in their local table and the whitelabel client
           still had its default value 0.

    include_priv_client
        • This varibale is to consider privileged client as well, when new id is created.
    '''
    # Get all WL client ids except the whitelabel_priviledge_client_id
    q = "SELECT ID, domain FROM eg_whitelabel_clients WHERE ID != $1;"
    wl_clients = await connection.fetch(q, -1 if include_priv_client else int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')))
    # Update their subscription lists. Below query combines search and insert into the same.
    # Thus, looks bad, but the fact that it will have to be iterated over all the clients, makes it worthy
    if new_id_level in [1, 2]:
        for wlc in wl_clients:
            # Insert only if parent exist
            q = '''
                INSERT INTO eg_%s_exam_subscription(id, level)
                SELECT $1, $2
                WHERE EXISTS(
                    SELECT ID FROM eg_%s_exam_subscription WHERE ID=$3 AND level=$4
                ) AND NOT EXISTS (
                    SELECT ID FROM eg_%s_exam_subscription WHERE ID=$1 AND level=$2
                );
                ''' % (wlc['id'], wlc['id'], wlc['id'])
            await connection.execute(q, new_id, new_id_level, parent_id, new_id_level-1)
    elif new_id_level == 3:
        for wlc in wl_clients:
            # Insert only if parent exist
            q = '''
                INSERT INTO eg_%s_section_subscription(id, level)
                SELECT $1, $2
                WHERE EXISTS(
                    SELECT ID FROM eg_%s_exam_subscription WHERE ID=$3 AND level=$4
                ) AND NOT EXISTS (
                    SELECT ID FROM eg_%s_section_subscription WHERE ID=$1 AND level=$2
                );
                ''' % (wlc['id'], wlc['id'], wlc['id'])
            await connection.execute(q, new_id, new_id_level, parent_id, new_id_level-1)
    elif new_id_level == 4:
        for wlc in wl_clients:
            # Insert only if parent exist
            q = '''
                INSERT INTO eg_%s_section_subscription(id, level)
                SELECT $1, $2
                WHERE EXISTS(
                    SELECT ID FROM eg_%s_section_subscription WHERE ID=$3 AND level=$4
                ) AND NOT EXISTS (
                    SELECT ID FROM eg_%s_section_subscription WHERE ID=$1 AND level=$2
                );
                ''' % (wlc['id'], wlc['id'], wlc['id'])
            await connection.execute(q, new_id, new_id_level, parent_id, new_id_level-1)


def saveFileUsingFileHandle(filehandle):
    # Notice the convention of appending "/" in URL for direct addressing by browser
    filename = filehandle['filename']
    extension = splitext(filename)[1]
    token = uuid4().hex
    img_filename = token + extension
    file_abspath = "%s/%s" % (getenv("WHITELABEL_IMAGE_PATH"), img_filename)
    with open(file_abspath, 'wb') as f:
        f.write(filehandle['body'])
    # Below convention will keep the filenames standardized for direct adressing by URL
    file_abspath = "/" + file_abspath
    return file_abspath


def saveImageFileUsingFileHandle(media_category, eg_hosttable_prefix, filehandle):
    '''
    This function is meant for an advanced general purpose usage of function "saveFileUsingFileHandle()".
    Eventually "saveFileUsingFileHandle()" will be depreceated and all the existing file save actions have to be moved to this design.

    The main idea is that all the media elements for a client should be placed in a separate folder owned by it.
    Inside that folder there has to be various categories defined, and the actual media should be dumped inside these media_category folders.
    This function takes care of all the aspects like figuring out the client folder id & media_category id, as its meant to be a general purpose.
    '''

    directory_location = getWhitelabelClientMediaLocation(media_category, eg_hosttable_prefix)
    if not exists(directory_location):
        makedirs(directory_location)

    # Save the image after replacing the original name with a random name
    extension = splitext(filehandle['filename'])[1]
    token = uuid4().hex
    img_filename = token + extension
    file_abspath = "%s/%s" % (directory_location, img_filename)
    with open(file_abspath, 'wb') as f:
        f.write(filehandle['body'])

    # Below convention will keep the filenames standardized for direct adressing by URL
    file_abspath = "/" + file_abspath
    return file_abspath


def deleteImageFileUsingIdFilename(media_category, eg_hosttable_prefix, img_filename):
    '''
    This function is used to delete the whitelabel client image file using "media_category", "eg_hosttable_prefix" and "img_filename"
    '''
    directory_location = getWhitelabelClientMediaLocation(media_category, eg_hosttable_prefix)
    file_abspath = "%s/%s" % (directory_location, img_filename)
    remove(file_abspath)


async def sendMailNotification(pool, eg_hosttable_prefix, event_name, audience_name, data_id, test_mail=None, current_credentials=None):
    '''
    Runs the slave function as "Task".
    This will take care of executing it with current event loop, returning response to current function call immediately.

    TODO: Move it out of the event loop to an external task queue or to "services.py" file
    '''
    async def slave():
        timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

        log_line = "\n\n%s - Received request - client id: %s, event_name: %s, audience_name: %s, data_id: %s, test_mail: %s, current_credentials: %s" % (
            timestamp, eg_hosttable_prefix, event_name, audience_name, data_id, test_mail, current_credentials
        )
        f = open("mail_request_error.log", "a")
        try:
            f.write(log_line)
        finally:
            f.close()

        async with pool.acquire() as connection:
            notification = Mail_Notification(connection, eg_hosttable_prefix, event_name, audience_name, data_id, test_mail)
            mail_sent = await notification.main(current_credentials)
            if mail_sent and not mail_sent['status'] and test_mail is None and mail_sent.get('error_msg'):
                # SMS service provider is checked to prevent the automated mails sent to the client if sms service provider is enabled.
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                ft_allow_sms_provider = await connection.fetchval(q, eg_hosttable_prefix, 'ft_allow_sms_provider')
                if ft_allow_sms_provider:
                    return mail_sent
               
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                    '''
                db_result = await connection.fetch(q, eg_hosttable_prefix, ['json_owner_details', 'logo_header', 'invalid_cr_mail_sent_date'])
                # Convert the result into a dictionary
                meta_data = {row['meta_key']: row['meta_value'] for row in db_result}
                # Extract values
                owner_details = escape.json_decode(meta_data.get('json_owner_details', '{}'))
                logo_header = meta_data.get('logo_header', '')
                invalid_cr_mail_sent_date = meta_data.get('invalid_cr_mail_sent_date')
                today = datetime.now().strftime('%Y-%m-%d')

                error = mail_sent.get('error_msg', "Your portal's email services have been temporarily suspended due to an API failure.")

                mail_body = '''
                    <p>Dear %s,</p><br/>
                    <p>I hope this email finds you well.</p>
                    <p>%s To restore these services, please update your credentials following these steps. In the meantime, we are using EduGorilla's default credentials to continue sending emails.</p>
                    <ol>
                        <li>Log in to your account</li>
                        <li>Navigate to WL Admin</li>
                        <li>Go to Settings and Update Site Info</li>
                        <li>Select Email Service Provider</li>
                        <li>Fill in all the fields and Click on Submit button</li>
                    </ol>
                    <p>Alternatively, you can watch the video guide below for assistance.</p>
                    <ul>
                        <li><a href="https://www.youtube.com/watch?v=S6sZhoGg1rE&list=PLs7weCtHJAZAMy0RsAvK-amPUqg14t7v2&index=57" style="text-decoration:none;">In English</a></li>
                        <li><a href="https://www.youtube.com/watch?v=5LJbJTnyXKk&list=PLs7weCtHJAZAW_XSc7V5t2ST_qExM0XD5&index=47" style="text-decoration:none;">In Hindi</a></li>
                    </ul>
                    <p>To confirm that everything is working correctly, please click on the "Send Test Mail With Already Saved Credentials" button. If you receive a test email, it indicates that the email service is now operational.</p>
                    <p>When your credentials are updated promptly, you'll regain your email services and stay connected with your users.</p>
                    <br><p>For any questions or support, contact us at: 
                    <ul>
                        <li>Customer Support Number: <a href="tel:0522-3514751" style="text-decoration:none;">0522-3514751</a></li>
                        <li>WhatsApp: <a href="https://wa.me/+916393209453" style="text-decoration:none;">+91-6393209453</a></li>
                        <li>Email: <a href="mailto:support@edugorilla.com" style="text-decoration:none;">support@edugorilla.com</a></li>
                    </ul>
                    <br><p>Thank you for your cooperation.</p>
                    ''' % (owner_details['name'], error)
                # Generating default_mail_credentials_ds to notify the clients of their email service failure and sending the mail with EduGorilla credentials as a fallback
                default_mail_credentials_ds = {
                    "notif_delivery_agent" : getenv('DEFAULT_NOTIFICATION_DELIVERY_AGENT'),
                    "notif_email" : getenv('DEFAULT_NOTIFICATION_EMAIL'),
                    'default_cred' : True
                }
                
                if invalid_cr_mail_sent_date != today:
                    # Notifying the owners of their email service failure
                    for email in owner_details['emails']:
                        if email:
                            ds_userdetails = {
                                'generic_mail_subject': "Action Required: Update Your Portal's Email Credentials",
                                'generic_mail_body': mail_body,
                                'user_email': email,
                                'user_name': owner_details['name'],
                                'company_logo_header_url': 'https://testseries.edugorilla.com/%s' % logo_header
                            }

                            notification = Mail_Notification(connection, 1, "GENERIC_MAIL", "USER", ds_userdetails)
                            await notification.main(default_mail_credentials_ds)
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_whitelabel_client_meta (client_id, meta_key, meta_value)  
                            VALUES ($1, $2, $3)
                            ON CONFLICT (client_id, meta_key)
                            DO UPDATE SET meta_value = $3
                            '''
                        await connection.execute(q, eg_hosttable_prefix,'invalid_cr_mail_sent_date', today)
            return mail_sent
    if current_credentials:
        return await asyncio.ensure_future(slave())
    else:
        asyncio.ensure_future(slave())


def requestHandlerErrorLogging(self, exc_info):
    '''
    This function is used to log error when exception arises in Tornado's Request Handler
        self        :   tornado.web.RequestHandler
        exc_info    :   sys.exc_info()

    The format used here is extensively used to generate error log analytics utility defined in: "utils/generate/genrateTornadoErrorLogInsight.py"
    '''
    # Generate request signature
    fmt_xda_device  = getFormattedXDAHeaders(self)
    protocol        = self.request.protocol
    method          = self.request.method
    uri             = self.request.uri
    host            = self.request.host
    utc_timestamp   = datetime.utcnow()
    signature       = 'Device: %s\n%s: "%s %s %s", host: "%s"' % (fmt_xda_device, utc_timestamp, method, uri, protocol, host)
    # Generate request traceback
    traceback_lines = ''.join(traceback.format_exception(*exc_info))
    # Write to local file
    lines = "%s%s\n\n" % (traceback_lines, signature)
    with open('tornado_error.log', 'a') as f:
        f.write(lines)


async def userTestAccessEligibility(self, test_id):
    '''
    Check whether a user is allowed to access the current exam based on following algorithm in order:
        • If an entry exists in table: "eg_user_id_package_map"
          This signifies that a package was purchased and hasn't yet expired based on time duration.
          If this fails, control shouldn't goto next

        • If feature: "ft_allow_package_l5_test_limit" was enabled, then check if the quota of student is still valid

        • If feature: "ft_allow_clap" was enabled, then check if test is allotted to the batch in which the user belongs to

    Its return type has 3 variables: 
        (status, error_code, error_message)

    "error_code"    :   is empty if status is True
    "error_message" :   is empty if status is True

    Different error codes returned by this function:'
        • 400 : General purpose error code
        • 411 : User has no active subscription
        • 412 : User has active subscription, but the test hasn't been allotted to it by the admin
                This is only relevant in classroom assistance programmes
        • 413 : User has exceeded the maximum allowed test limit per day
        • 414 : Test re-attempt is not allowed
        • 416 : User has exceeded the package allowed test limit
    '''
    async with self.settings['pool'].acquire() as connection:
        ##############################################################################
        # If the test is owned by the client domain, and user has access level  <= 8, allow access.
        # These are elevated users like admin and content publishers
        q = "SELECT origin_wl_id FROM eg_test_meta WHERE ID=$1;"
        origin_wl_id = await connection.fetchval(q, test_id)
        if origin_wl_id in [self.eg_hosttable_prefix, self.settings['whitelabel_priviledge_client_id']] and self.access_level <= 8:
            return (True, "", "")
        ##############################################################################
        # If interval to show test report or reattempt is added for the client in "show_test_report_client_id_with_delay_time". Then user is not able to attempt test if it satisfied bellow condition.
        if await checkTestAlreadySubmittedForDelayedShowResultClients(self, connection, l5_id=test_id):
            error_code = 414
            if self.x_device_auth_mech == 'header_based':
                # For android based
                msg = "Test already submitted! The result will be announced by administrator."
            else:
                # For browser based
                msg = '''<p class="nfp_P_Text" ng-bind="vernacularStaticTextContent['test_not_scheduled_text']"></p>'''
            return (False, error_code, msg)
        # The re-attempt test feature is true as default.
        # If any wl_client want to remove the re-attempt feature then prevent the users to re-attempt the test
        q = 'SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id=$1 AND meta_key=$2;'
        ft_disallow_test_reattempt = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_disallow_test_reattempt')
        if ft_disallow_test_reattempt:
            q = 'SELECT ID FROM eg_%s_user_report WHERE test_id=$1 AND user_id=$2;' % self.eg_hosttable_prefix
            previous_report_of_this_test = await connection.fetchval(q, test_id, self.current_user)
            if previous_report_of_this_test:
                error_code = 414
                if self.x_device_auth_mech == 'header_based':
                    # For android based
                    msg = "You can't attempt a test more than once."
                else:
                    msg = '''
                        <p class="nfp_P_Text" ng-bind="vernacularStaticTextContent['disallow_test_reattempt_text']"></p>
                        <button type="button" class="btn center-block nfpBack_btn" ng-click="error414Hanlder('/my_report/%s/%s')"><span ng-bind="vernacularStaticTextContent['view_analytics']"></span></button>
                        ''' % (self.current_user, previous_report_of_this_test)
                return (False, error_code, msg)
        ##############################################################################
        # Limit users to open max unique tests in 24 hrs. This will prevent scrappers from opening new tests.
        # At the same time allow users to re-attempted tests lying in the 24 hrs window.
        permissible_tests_per_day = 15
        # Extend the test attempt limit for the client
        # 4880. mocktest.aptitudematters.com
        if self.eg_hosttable_prefix in [4880]:
            permissible_tests_per_day = 30

        q = '''
            SELECT COUNT(1) FROM (
                SELECT DISTINCT EUR.test_id FROM eg_%s_user_report AS EUR
                INNER JOIN eg_test_meta AS ETM ON ETM.id = EUR.test_id
                WHERE EUR.user_id = $1 AND EUR.test_id != $2 AND ETM.origin_wl_id = 1 AND EUR.date_submitted BETWEEN NOW() - INTERVAL '24 HOURS' AND NOW()
            ) AS temp;
            ''' % self.eg_hosttable_prefix
        unique_tests_attempted = await connection.fetchval(q, self.current_user, test_id)
        if unique_tests_attempted >= permissible_tests_per_day:
            error_code = 413
            if self.x_device_auth_mech == 'header_based':
                # For android based
                msg = "You have already given %s tests within 24 hours. Please wait to give more tests.<br>Thank You." % permissible_tests_per_day
            else:
                # For browser based
                msg = '''
                    <p class="nfp_P_Text"><span ng-bind="vernacularStaticTextContent['daily_test_limit_text'][0]"></span> %s <span ng-bind="vernacularStaticTextContent['daily_test_limit_text'][1]"></span></p>
                    <button type="button" class="btn center-block nfpBack_btn" onclick="location.href='/my_tests'"><span ng-bind="vernacularStaticTextContent['back_to_my_test_btn']"></span></button>
                    ''' % permissible_tests_per_day
            return (False, error_code, msg)
        ##############################################################################
        # If test is free no need to check below
        q = "SELECT test_free FROM eg_test_meta WHERE ID=$1;"
        test_free = await connection.fetchval(q, test_id)
        if test_free and not self.eg_hosttable_meta['ft_allow_clap']:
            return (True, "", "")
        else:
            q = '''
                SELECT UG.ID, ETS.sch_start, ETS.sch_end, UG.is_open
                FROM eg_%s_user_groups AS UG
                INNER JOIN eg_%s_test_schedules AS ETS ON ETS.user_group_id = UG.ID
                INNER JOIN eg_%s_test_schedule_l5_map AS ETSLM ON ETSLM.sch_id = ETS.id
                WHERE UG.is_open IS NOT NULL AND ETSLM.l5_id = $1 
                ORDER BY ETS.date_created DESC;
                '''% (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            db_result_classroom = await connection.fetchrow(q, test_id)
            is_classroom_test_allowed = False
            if db_result_classroom:
                if db_result_classroom['is_open'] is True:
                    is_classroom_test_allowed = True
                elif db_result_classroom['is_open'] is False:
                    current_datetime = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
                    msg, error_code = "", 412
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_%s_user_report AS EUR
                        INNER JOIN eg_%s_test_schedule_l5_map AS ETSLM ON ETSLM.l5_id = EUR.test_id
                        INNER JOIN eg_%s_test_schedules AS ETS ON ETS.id = ETSLM.sch_id
                        WHERE EUR.user_id = $1 AND EUR.test_id = $2 AND EUR.date_submitted BETWEEN ETS.sch_start AND ETS.sch_end;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    test_report_count = await connection.fetchval(q, self.current_user, test_id)
                    if current_datetime < db_result_classroom['sch_start']:
                        msg = "The test has not started yet"
                    elif current_datetime > db_result_classroom['sch_end']:
                        msg = "The test is over"
                    elif test_report_count > 0:
                        # Prevent user to re-attempt test. Used 414 to show heading of Re-attempt not allowed.
                        error_code = 414
                        msg = "You can't attempt a test more than once. You can view the analytics of this test."
                    else:
                        if test_free:
                            return (True, "", "")
                        is_classroom_test_allowed = True
                    # When a test is not free, then also it can happen that no error condition arose.
                    # In such cases "msg" will remain empty string and we need to let other parts of the code handle the error.
                    if msg:
                        if self.x_device_auth_mech != 'header_based':
                            # For browser based
                            msg = '''
                                <p class="nfp_P_Text nfp_desktopText">%s</p>
                                <p class="nfp_P_Text nfp_mobileText">%s</p>
                                ''' % (msg, msg)
                        return (False, error_code, msg)
                
            if self.eg_hosttable_meta['ft_allow_package_l5_test_limit']:
                '''
                Below query cheks for:
                   • entry in table "eg_l3_id_package_map" for the test
                   • quota of attempted test
                '''
                q = '''
                    SELECT UIPM.ID, (UIPM.l5_nonfree_tests_attempted >= EPWC.l5_nonfree_tests_allowed) AS is_limit_exceed
                    FROM eg_%s_user_id_package_map AS UIPM
                    INNER JOIN eg_%s_payment_transactions AS PT ON PT.ID = UIPM.transaction_id
                    INNER JOIN eg_l3_id_package_map AS L3PM ON L3PM.package_id = UIPM.package_id
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWC ON EPWC.ID = UIPM.package_id
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3PM.l3_id
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    WHERE UIPM.user_id=$1 AND L5.ID = $2
                    ORDER BY PT.date_created DESC;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            else:
                '''
                Below query cheks for:
                   • entry in table "eg_l3_id_package_map" for the test
                '''
                q = '''
                    SELECT UIPM.ID
                    FROM eg_%s_user_id_package_map AS UIPM
                    INNER JOIN eg_l3_id_package_map AS L3PM ON L3PM.package_id = UIPM.package_id
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3PM.l3_id
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    WHERE UIPM.user_id=$1 AND L5.ID = $2;
                    ''' % self.eg_hosttable_prefix
            active_subscription = await connection.fetchrow(q, self.current_user, test_id)

            if active_subscription or test_free:
                # For classroom assitance, allow test if is_open is set to all or if a scheduled test is ready to start, whether purchased or free.
                if is_classroom_test_allowed:
                    return (True, "", "")
                # If classroom assistance is enabled, then check if the user has been alloted the test. Otherwise don't allow to open even if package is bought.
                q = '''
                    SELECT ID
                    FROM eg_%s_user_report
                    WHERE user_id = $1 AND test_id = $2;
                    ''' % self.eg_hosttable_prefix
                test_report_id = await connection.fetchval(q, self.current_user, test_id)
                if not test_free and not test_report_id and self.eg_hosttable_meta['ft_allow_package_l5_test_limit'] and active_subscription['is_limit_exceed']:
                    error_code = 416
                    if self.x_device_auth_mech == 'header_based':
                        # For android based
                        msg = "You have exhausted the test limit for your subscribed package. Please contact the admin for further details."
                    else:
                        # For browser based
                        msg = '''
                            <p class="nfp_P_Text nfp_desktopText" ng-bind="vernacularStaticTextContent['package_test_limit_text']"></p>
                            <p class="nfp_P_Text nfp_mobileText" ng-bind="vernacularStaticTextContent['package_test_limit_text']"></p>
                            <button type="button" class="btn center-block nfpBack_btn" ng-click="error412Hanlder('%s')"><span ng-bind="vernacularStaticTextContent['contact_btn']"></span></button>
                            ''' % self.eg_hosttable_meta['contact_email']
                    return (False, error_code, msg)
                if self.eg_hosttable_meta['ft_allow_clap']:
                    current_datetime = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
                    # Check if test belong to scheduled L2
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_%s_test_schedule_l5_map AS TSLM
                        INNER JOIN eg_%s_test_schedules TS ON TS.ID = TSLM.sch_id
                        INNER JOIN eg_%s_user_groups UG ON TS.user_group_id = UG.ID
                        INNER JOIN eg_tests AS L5 ON L5.ID = TSLM.l5_id
                        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                        INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                        WHERE L2.ID IN (
                            SELECT L4.exam_id
                            FROM eg_tests AS L5
                            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                            WHERE L5.ID = $1
                        ) AND UG.is_open IS NOT TRUE;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    l2_scheduled = await connection.fetchval(q, test_id)
                    if test_free and not l2_scheduled:
                        return (True, "", "")
                    if l2_scheduled:
                        q = '''
                            SELECT COUNT(1)
                            FROM eg_%s_group_user_map AS GUM
                            INNER JOIN eg_%s_test_schedules AS TS ON TS.user_group_id = GUM.user_group_id
                            INNER JOIN eg_%s_test_schedule_l5_map AS TSLM ON TSLM.sch_id = TS.ID
                            WHERE GUM.user_id = $1 AND TSLM.l5_id = $2 AND $3 BETWEEN sch_start AND sch_end;
                            ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                        test_alloted = await connection.fetchval(q, self.current_user, test_id, current_datetime)
                        if not test_alloted:
                            error_code = 412
                            if self.x_device_auth_mech == 'header_based':
                                # For android based
                                msg = "This test hasn't been scheduled to you by the administrator yet."
                            else:
                                # For browser based
                                msg = '''
                                    <p class="nfp_P_Text nfp_desktopText" ng-bind="vernacularStaticTextContent['test_not_scheduled_text']"></p>
                                    <p class="nfp_P_Text nfp_mobileText" ng-bind="vernacularStaticTextContent['test_not_scheduled_text']"></p>
                                    <button type="button" class="btn center-block nfpBack_btn" ng-click="error412Hanlder('%s')"><span ng-bind="vernacularStaticTextContent['contact_btn']"></span></button>
                                    ''' % self.eg_hosttable_meta['contact_email']
                            return (False, error_code, msg)
                        else:
                            q = '''
                                SELECT COUNT(1)
                                FROM eg_%s_user_report AS EUR
                                INNER JOIN eg_%s_test_schedule_l5_map AS ETSLM ON ETSLM.l5_id = EUR.test_id
                                INNER JOIN eg_%s_test_schedules AS ETS ON ETS.id = ETSLM.sch_id
                                WHERE EUR.user_id = $1 AND EUR.test_id = $2 AND EUR.date_submitted BETWEEN ETS.sch_start AND ETS.sch_end;
                                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                            test_report_id = await connection.fetchval(q, self.current_user, test_id)
                            if test_report_id:
                                # Prevent user to re-attempt test. Used 414 to show heading of Re-attempt not allowed.
                                error_code = 414
                                if self.x_device_auth_mech == 'header_based':
                                    # For android based
                                    msg = "You can't attempt a test more than once."
                                else:
                                    msg = '''
                                        <p class="nfp_P_Text" ng-bind="vernacularStaticTextContent['disallow_test_reattempt_text']"></p>
                                        <button type="button" class="btn center-block nfpBack_btn" ng-click="error414Hanlder('/my_report/%s/%s')"><span ng-bind="vernacularStaticTextContent['view_analytics']"></span></button>
                                        ''' % (self.current_user, test_report_id)
                                return (False, error_code, msg)

                # Return positive response, if no other condition above could return "False"
                return (True, "", "")
            else:
                # Show which package the user must buy, in case if user has no active subscription
                q = '''
                    SELECT L2.ID AS l2_id, L2.exam_name AS l2_name, L3.ID AS l3_id
                    FROM eg_tests AS L5
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    WHERE L5.ID = $1;
                '''
                res = await connection.fetchrow(q, test_id)
                error_code = 411
                if self.x_device_auth_mech == 'header_based':
                    # For android based
                    msg = "You don't have an active subscription to view the test. Click to buy package for %s" % res['l2_name']
                    data = {'info': msg, 'l3_id': res['l3_id']}
                    return (False, error_code, data)
                else:
                    # For browser based
                    url = '/tests/%s/%s' % (res['l2_id'], seo_transform(res['l2_name']))
                    msg = '''
                          <p class="nfp_P_Text" ng-bind="vernacularStaticTextContent['active_subscription_text']"></p>
                          <button type="button" class="btn center-block nfpBack_btn" onclick="location.href='%s#unlockTest'"><span ng-bind="vernacularStaticTextContent['buy_btn']"></span> %s</button>
                          ''' % (url, res['l2_name'])
                    return (False, error_code, msg)

    # This is a general error code
    error_code = 400
    return (False, error_code, "")


async def lazyUpdateClientJSONFiles(pool, eg_hosttable_prefix):
    '''
    This function invokes "updatePackInfo()" and "updateCouponPopupJSON()", using a db connection from "pool".
    It parameters are connection pool, and eg_hosttable_prefix unlike the mentioned child function calls that accept single connection.
    Its was created for situations like package name change, when multiple JSON files needs to updated without making the client wait for it.
    Updating JSON files are slow, becasue they need Disk IO. Hence as we cannot do it on the same db connection use by the original API call.

    TODO: Move it out of the event loop to an external task queue or to "services.py" file
    '''
    async def slave():
        async with pool.acquire() as connection:
            await updatePackInfo(connection, eg_hosttable_prefix)
            await updateCouponPopupJSON(connection, eg_hosttable_prefix)
    asyncio.ensure_future(slave())


def getFormattedXDAHeaders(self):
    '''
    This function encapsulates the task of extracting the device data headers present in the request.
    Its data will be directly dumped in the table. Therefore based on the table schema it has to maintain a max character limit of 255

    Also a mapping is used in api.py that converts these names into their friendly version. So if you change anything here, do update it in api.py as well.
    '''
    xda = self.request.headers.get('X-Device-Accept', None)
    if xda == 'android':
        # Agreed header convention used by Android apps
        xda += ' | ' + self.request.headers.get('X-Device-App-Version', '-')
        xda += ' | ' + self.request.headers.get('X-Device-App-package-name', '-')
    else:
        # For web based devices
        is_mobile = self.isMobile()
        if is_mobile:
            if is_mobile == 'ios':
                xda = 'ios'
            else:
                xda = 'web_mobile'
        else:
            xda = 'web_desktop'
    return xda[:255]


async def getDeviceIdsUsingXDAHeaders(connection, eg_hosttable_prefix, request_headers, is_mobile, android_package_ds=None):
    '''
    This function provides "xda_device_id" and "android_app_package_version_id" ids of the device from database
    using XDA Headers (X-Device-Accept, X-Device-App-Version, X-Device-App-package-name) and "User-Agent" Headers present in the incoming request.
    If the data from these Headers are not present in the database, it will create new entries for it.

    Conventions for data incoming in request headers:
        • If device name is "android" then its mandatory to provide its "version". Otherwise the device
          will be treated as "unknown_device"
        • If device name is "android" and "version" is provided but "package" is not provided, then we still count it as
          "android" and the package name is taken as "-". "-" is chosen because of its aesthetic beauty.
          The basis of this is based on following:
                1. Initial historical mistake made by some of the released android apps that sent version headers
                   without package names, and yet we had to capture the information
    Note:
        • "android_app_package_version_id" is relevant only when the device is Android.
        • Request will be server only if the device_name is recognized in the table: "eg_xda_devices". Below are those devices:
            1.  android             : Android app
            2.  web_desktop         : Desktop Site
            3.  web_mobile          : Mobile Site
            4.  sso                 : Single Sign-On
            5.  unknown_device      : If no device is specified
    '''
    if android_package_ds:
        device_name = android_package_ds.get('device_name', None)
    else:
        device_name = request_headers.get('X-Device-Accept', None)
    android_app_package, android_app_version = None, None

    if device_name == "android":
        if android_package_ds:
            android_app_version = android_package_ds.get('android_app_version', None)
        else:
            android_app_version = request_headers.get('X-Device-App-Version', None)            # Get "android_app_version" from headers
        if android_app_version is None:
            device_name = "unknown_device"
        else:
            if android_package_ds:
                android_app_package = android_package_ds.get('android_app_package_name', None)
            else:
                android_app_package = request_headers.get('X-Device-App-package-name', '-')    # Get "android_app_package" from headers
            android_app_version = int(android_app_version)                                 # Change "android_app_version" to int if it is not None
    else:
        if is_mobile:
            if is_mobile == 'ios':
                device_name = 'ios'
            elif is_mobile == 'android':
                device_name = 'android'
            else:
                device_name = 'web_mobile'
        else:
            device_name = 'web_desktop'

    # Structure of the response by this function
    device_ids_ds = {'xda_device_id': None, 'android_app_package_version_id': None}

    # Get "xda_device_id" from database
    q = "SELECT ID FROM eg_xda_devices WHERE device_name=$1;"
    xda_device_id = await connection.fetchval(q, device_name)
    if xda_device_id is None:
        raise HTTPError(403, "Not xda device authenticated")
    device_ids_ds['xda_device_id'] = xda_device_id

    if android_app_package is not None:
        # Getting inside this block implies that "android_app_package" and "android_app_version" are known
        async with connection.transaction():
            # Add android package if its non-existent in database and get id
            q = "SELECT ID, origin_wl_id FROM eg_android_app_packages WHERE package_name=$1;"
            res = await connection.fetchrow(q, android_app_package)
            app_package_id = None
            if res is None:
                q = "INSERT INTO eg_android_app_packages (package_name, origin_wl_id) VALUES ($1, $2) RETURNING ID;"
                app_package_id = await connection.fetchval(q, android_app_package, eg_hosttable_prefix)
            else:
                app_package_id = res['id']
                if res['origin_wl_id'] is None:
                    q = "UPDATE eg_android_app_packages SET origin_wl_id=$1 WHERE ID=$2;"
                    await connection.execute(q, eg_hosttable_prefix, app_package_id)
            # Add android version if its non-existent in database and get id
            q = "SELECT ID FROM eg_android_app_package_versions WHERE app_package_id=$1 AND version_number=$2;"
            android_app_package_version_id = await connection.fetchval(q, app_package_id, android_app_version)
            if android_app_package_version_id is None:
                q = "INSERT INTO eg_android_app_package_versions (app_package_id, version_number) VALUES ($1, $2) RETURNING ID;"
                android_app_package_version_id = await connection.fetchval(q, app_package_id, android_app_version)
            device_ids_ds['android_app_package_version_id'] = android_app_package_version_id

    # Return response DS
    return device_ids_ds

def getIPAddress(request_headers):
    '''
    Keep a record of IP address of user during Sign-up
    HTTP X-Forwarded-For contain client and proxy IP with comma seperated hence client IP at first place. Documentation : https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/X-Forwarded-For
    '''
    ip_address = request_headers.get('cf-connecting-ip') or \
                 request_headers.get('X-Forwarded-For', '').split(',')[0].strip() or \
                 request_headers.get('X-Real-IP') 
    return ip_address

def genPaySuccessAttrs(self, gateway_txnid, amount, **kwargs):
    '''
    This function is used to prepare the arguments for function "awaitPaymentSuccess()" defined in "handlers/api.py".
    "awaitPaymentSuccess()" requires a small copy of attributes of class "BaseHandler" defined in "handlers/base.py" in association with other parameters.
    This is an effort to prevent passing the entire "self" variable. Its done for 2 reasons:
        1. There are situations when we don't have "self" and it has to be recreated from individual parameters.
           This prevents setting wrong expectations for maintiaining other aspects for "self" which was not needed.
        2. Prevent other functions from modifying the contents of "self"
    '''
    return {
        'pool': self.settings['pool'],
        'eg_hosttable_prefix': self.eg_hosttable_prefix,
        'x_device_auth_mech': self.x_device_auth_mech,
        'handler_api_response': self.write_api_response,
        'handler_redirect': self.redirect,
        'gateway_txnid': gateway_txnid,
        'amount': amount,
        **kwargs
    }


def getDateUnitUsingDaysgap(days_gap, daterange_timestamp):
    '''
    Function to calculate nearest unit of date from days_gap.
    If days_gap is not explicitly passed it will be calculated from daterange_timestamp.
    daterange_timestamp is an array object that contains start_date at index 0 and end_date at index 1
    Unit of date, return by this function, is acceptable by date_trunc of postgresql. In other words date unit corresponds to postgresql standard format.
    '''
    if days_gap is None:
        days_gap = (daterange_timestamp[1] - daterange_timestamp[0]).days + 1

    if days_gap > 365: return 'year'
    if days_gap > 31:  return 'month'
    if days_gap > 2:   return 'day'
    return 'hour'


async def insertNewUserInDB(self, user_name, user_email, password, user_phone, xda_device_ids_ds, user_ip_address=None, dont_hash_password=False, skip_phone_password=False, phone_verified=False, custom_fields_data=None, send_password_via_mail_after_social_signup=False, country_code = None, user_batch=None, access_level=9, send_mail=True):
    '''
    Standard function used to insert a new user in database and return back the newly created entry.
    Also in situations of social-signin when "user_phone" is not known before-hand.

    User needs to verify his phone no for normal signup and for special signup case like social-signin, OTP verification is not required.
    "phone_verified" is introduced to detect OTP verified and non verified users.
    '''
    if skip_phone_password:
        '''
        'skip_phone_password' is used to handle special signup cases.
        In these special cases user does not need to enter password and phone no.
        So we generate random password.
        '''
        password = self.hash_password(user_email + str(random.randint(0,100000)))[:10]
        user_phone = None
    
    if dont_hash_password:
        '''
        We use "eg_signup_temp_session" table to temporally store the user data during signup which also includes password.
        And for security reason the password is hashed. Hence we don't need to hash it again.
        '''
        password_hash = password
    else:
        # Hashing the password
        password_hash = self.hash_password(password)

    coi =[]
    if self.settings['whitelabel_priviledge_client_id'] == self.eg_hosttable_prefix: 
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT AAP.l2_id 
                FROM eg_android_app_packages AS AAP
                INNER JOIN eg_android_app_package_versions AS AAPV ON AAP.ID = AAPV.app_package_id
                WHERE AAPV.ID=$1;
                '''
            l2_id = await connection.fetchval(q, xda_device_ids_ds['android_app_package_version_id']) 
        if l2_id:
            coi.append(l2_id)    
    coi = json.dumps(coi)   
    user_meta_key_value_pair_default_dict = {
        'city': '',
        'state': '',
        'qualification': '_ _ _',
        'coi': coi,
        'profile_pic': ''
    }
    user_meta_key_value_list = []
    referrer_code = ""
    if custom_fields_data:
        referrer_code = custom_fields_data.get('referrer_code')
        supported_custom_fields = await getSupportedCustomFieldsInUserSignUp(self)
        for (key, value) in custom_fields_data.items():
            if key in supported_custom_fields:
                user_meta_key_value_list.append([key, await self.sanitize_input(value)])
    
    for (key, value) in user_meta_key_value_pair_default_dict.items():
        if custom_fields_data and key in custom_fields_data:
            continue
        else:
            user_meta_key_value_list.append([key, value])

    async with self.settings['pool'].acquire() as connection:
        async with connection.transaction():
            if country_code:
                q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, phone_country_code, xda_device_id, android_app_package_version_id, phone_verified, ip_address, access_level) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING ID, access_level;" % self.eg_hosttable_prefix
                new_user_data = await connection.fetchrow(q, user_name, user_email, password_hash, user_phone, country_code, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], phone_verified, user_ip_address, access_level)
            else:
                q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, xda_device_id, android_app_package_version_id, phone_verified, ip_address, access_level) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING ID, access_level;" % self.eg_hosttable_prefix
                new_user_data = await connection.fetchrow(q, user_name, user_email, password_hash, user_phone, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], phone_verified, user_ip_address, access_level)
            q = "INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value) VALUES (%s, $1, $2);" % (self.eg_hosttable_prefix, new_user_data['id'])
            await connection.executemany(q, user_meta_key_value_list)
             # Update user_batch if it was choosen for the user
            if user_batch is not None:
                user_batch = int(user_batch)
                q = "INSERT INTO eg_%s_group_user_map(user_id, user_group_id) VALUES($1, $2);" % self.eg_hosttable_prefix
                await connection.execute(q, new_user_data['id'], user_batch)
            if referrer_code:
                await allotCouponsByReferralCode(self, connection, custom_fields_data['referrer_code'], new_user_data['id'])
            
            q = '''
                INSERT INTO eg_cached_data_per_portal (key_name, key_value, origin_wl_id, last_update_date)
                VALUES ($1, '1', $2, $3)
                ON CONFLICT (key_name, origin_wl_id)
                DO UPDATE SET key_value = (eg_cached_data_per_portal.key_value::INT + 1)::TEXT, last_update_date =$3;
                '''
            await connection.execute(q, 'total_users_count', self.eg_hosttable_prefix, datetime.utcnow())
            
    if send_password_via_mail_after_social_signup:                      # In case of social sign up send a notification to let the users know their password via mail
        userdetails_ds = {
            'user_id': new_user_data['id'],
            'user_password': password
        }
        if send_mail:
            await sendMailNotification(self.settings['pool'], self.eg_hosttable_prefix, "RESET_PASSWORD", "USER", userdetails_ds)
    return new_user_data


async def allotCouponsByReferralCode(self, connection, referrer_code, current_user_id):
    '''
    This function is used to allot the coupon to users using Refer and Earn feature.
    Conditions to allot couopn:
        • If referral_code is used for the first time then both referee and referred user get 5% discount.
        • If referrel_code is already used the referred user will get 5% discount coupon and referee will get 2% increase in their alloted coupon
    '''
    q = 'SELECT user_id FROM eg_%s_usermeta WHERE meta_key = $1 AND meta_value = $2;' % self.eg_hosttable_prefix
    referrer_user_id = await connection.fetchval(q, 'referral_code', referrer_code)

    q = 'SELECT COUNT(1) FROM eg_%s_usermeta WHERE meta_key = $1 AND meta_value = $2;' % self.eg_hosttable_prefix
    referral_code_use_count = await connection.fetchval(q, 'referrer_code', referrer_code)

    users_to_allot_coupon = [current_user_id]
    if referral_code_use_count == 1:
        users_to_allot_coupon.append(referrer_user_id)

    percent_discount = 5
    coupon_type = 6                             # Coupon type 6 is used for refer and earn.
    coupon_price = 0                            # Price paid to get this coupon. Irrelevant.
    total_issueable = 1                         # Can be used this many times
    max_discount = 0                            # 0 implies not applicable
    per_user_count = 1                          # How many times a single user can use it
    expiry_date = (datetime.now() + timedelta(days=90)).replace(tzinfo=tz.gettz('UTC'))
    min_cart_value = 99

    '''
    The coupon group which lists the packages on which the current coupon will be applicalble.
    '1008' is a special coupon group that represents all packages.
    '''
    all_packages_coupon_group = '1008'

    for user_id in users_to_allot_coupon:
        coupon_code = uuid4().hex[:10]              # Maximum Coupon Code length should be 10
        # Get coupon group id (ID) from coupon group code (group_code)
        q = "SELECT ID FROM eg_coupon_groups WHERE group_code = $1;"
        coupongroup_id = await connection.fetchval(q, all_packages_coupon_group)
        # Get batch_id which is sum of last batch_id and length of last batch size
        q = '''
            SELECT batch_id, COUNT(1) AS coupon_count
            FROM eg_%s_coupons
            WHERE batch_id IS NOT NULL
            GROUP BY batch_id
            ORDER BY batch_id DESC
            LIMIT 1;
            ''' % self.eg_hosttable_prefix
        coupon_batch_data = await connection.fetchrow(q)
        batch_id = coupon_batch_data['batch_id'] + coupon_batch_data['coupon_count'] if coupon_batch_data else 1

        q = '''
            INSERT INTO eg_%s_coupons (coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, per_user_count, percent_discount, expiry_date, batch_id, alloted_user_id)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);
            ''' % self.eg_hosttable_prefix
        await connection.execute(q, coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, per_user_count, percent_discount, expiry_date, batch_id, user_id)
    if referral_code_use_count > 1:
        percent_discount = percent_discount + (2 * (referral_code_use_count - 1))

        q = '''
            UPDATE eg_%s_coupons
            SET percent_discount = $1, expiry_date = $2
            WHERE alloted_user_id = $3 AND coupongroup_id = $4 AND coupon_type = $5 AND total_issueable = $6;
            ''' % self.eg_hosttable_prefix
        await connection.execute(q, percent_discount, expiry_date, referrer_user_id, coupongroup_id, coupon_type, total_issueable)


async def getSupportedCustomFieldsInUserSignUp(self): 
    supported_custom_fields = ['coaching_name', 'school_college_name', 'course_enrolled_for', 'qualification', 'dob', 'class_name', 'coaching_name', 'father_name', 'state', 'district', 'mother_name', 'referral_code', 'certificate_no', 'city', 'exam_category', 'referral_code', 'referrer_code', 'experience', 'parents_occupation','year_of_passing','stream_of_12th', 'student_serial_number', 'parent_type', 'parent_name', 'fees', 'fee_receipt_number', 'address','adhaar_or_pan', 'promoter_code', 'partner_code', 'pincode', 'branch', 'preference', 'coaching_code', 'coi']
    async with self.settings['pool'].acquire() as connection:
        q = '''
            SELECT meta_value FROM eg_whitelabel_client_features
            WHERE client_id = $1 AND meta_key = $2;
            '''
        signup_fields_keys = await connection.fetchval(q, self.eg_hosttable_prefix, 'signup_form_fields')
    if signup_fields_keys:
        signup_fields_keys = [signup_field[0] for signup_field in escape.json_decode(signup_fields_keys) if signup_field[0] not in ['full_name', 'phone', 'email', 'password']]
        supported_custom_fields = set([*supported_custom_fields, *signup_fields_keys])
    return supported_custom_fields


# This method will return the currency code and symbol for given currency id
async def getCurrencyDetailsByCurrencyId(connection, currency_id='1'):
    q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
    supported_currency_json = await connection.fetchval(q, 'supported_currency_mapping')
    return escape.json_decode(supported_currency_json)[currency_id]


async def sanitizePhoneNo(phone_no):
    '''
    Phone number sanitization
        1. keep only numbers
        2. remove beginning 0
        3. phone length has to be greter than 3 but less than 14
    '''
    phone_no = ''.join(filter(lambda x: x.isdigit(), phone_no))
    phone_no = phone_no.lstrip('0')
    if len(phone_no) > 3 and len(phone_no) < 14:
        return phone_no
    else:
        return None


async def generateType3Coupons(connection, eg_hosttable_prefix, coupongroup_id, group_code, quantity, batch_id):
    '''
    This function is strictly used for generating type 3 coupons only.
    To ensure this fact, only type 3 coupin groups are enabled in table `eg_coupon_group`.
    This fact has to be kept in mind, as our requirements evolve.
    '''
    def generateCouponCodes(quantity):
        # Quick random coupon code generator
        coupon_codes = [uuid4().hex[:10] for _ in range(quantity)]
        return coupon_codes

    #################################################################################

    # Below values are taken from the convention as defined in `genCouponCode.py`
    coupon_type, coupon_price = 3, 0
    min_cart_value, max_discount = 0, 0
    total_issueable, per_user_count = 1, 1
    percent_discount = None
    expiry_date  = "31/Dec/2026 11:59:59 PM"
    expiry_date = datetime.strptime(expiry_date, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    date_created = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    #################################################################################

    # Generate Coupon codes
    coupon_codes = await IOLoop.current().run_in_executor(None, generateCouponCodes, quantity)

    # Generate db_rows to execute many transactions.
    db_rows = [[coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, per_user_count, percent_discount, date_created, expiry_date, batch_id] for coupon_code in coupon_codes]
    q = '''
        INSERT INTO eg_%s_coupons
            (coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, per_user_count, percent_discount, date_created, expiry_date, batch_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);
        ''' % eg_hosttable_prefix
    await connection.executemany(q, db_rows)
    return date_created


async def trackL0L1L2AddUpdateOperation(connection, exam_id, user_id, activity_type, curr_name, updated_name=None):
    '''
    This Function is used to Update eg_tracking_exams_add_update table when L0/L1/L2 is added/updated
    '''
    q = '''
        INSERT INTO eg_tracking_exams_add_update (exam_id, user_id, activity_type, curr_name, updated_name)
            VALUES($1, $2, $3, $4, $5);
        '''
    await connection.execute(q, exam_id, user_id, activity_type, curr_name, updated_name)


def getAppleTierClosestValue(curr_value, currency_code):
    if curr_value == 0:
        # This check is important because if a product price is zero, then it will change its nearest value to be non-zero, which is not correct
        return 0
    '''
    Get closest value in "log(n)" time complexity for the various apple pricing slabs.
    Note: We have intentionally written currency code check such that when a currency code is not supported it will by default have "INR" price tiers.
          This is because, from all the places which call "getAppleTierClosestValue", they don't necessarily have internal error handling, and raising error from here will worsen the user experience.
          But rest assured that we have implemented currency check in last step before user makes payment, so that we don't take payment for currencies which are not supported.
    '''
    if currency_code == '2':
        # USD currency
        apple_price_tiers = [0.29, 2.99, 5, 7.99, 10, 12.99, 15, 17.99, 20, 22.99, 25, 27.99, 30, 32.99, 35, 37.99, 40, 42.99, 45, 47.99, 50, 52.99, 55, 57.99, 60, 62.99, 65, 67.99, 70, 72.99, 75, 77.99, 80, 82.99, 85, 87.99, 90, 92.99, 95, 97.99, 100, 102.99, 105.99, 108.99, 111.99, 114.99, 117.99, 120.99, 123.99, 126.99, 128.99, 131.99, 134.99, 137.99, 140.99, 143.99, 146.99, 149.99, 150, 152.99, 155.99, 158.99, 161.99, 164.99, 167.99, 170.99, 173.99, 176.99, 179.99, 182.99, 185.99, 188.99, 190, 192.99, 195.99, 198.99, 200, 204.99, 209.99, 214.99, 219.99, 224.99, 229.99, 234.99, 239.99, 244.99, 249.99, 250, 254.99, 259.99, 264.99, 269.99, 274.99, 279.99, 284.99, 289.99, 290, 294.99, 299.99, 300, 304.99, 309.99, 314.99, 319.99, 324.99, 329.99, 334.99, 339.99, 344.99, 349.99, 350, 354.99, 359.99, 364.99, 369.99, 374.99, 379.99, 384.99, 389.99, 390, 394.99, 399.99, 400, 404.99, 409.99, 414.99, 419.99, 424.99, 429.99, 434.99, 439.99, 444.99, 449.99, 450, 454.99, 459.99, 464.99, 469.99, 474.99, 479.99, 484.99, 489.99, 490, 494.99, 499.99, 500, 509.99, 519.99, 529.99, 539.99, 549.99, 559.99, 569.99, 579.99, 589.99, 590, 599.99, 600, 609.99, 619.99, 629.99, 639.99, 649.99, 659.99, 669.99, 679.99, 689.99, 690, 699.99, 700, 709.99, 719.99, 729.99, 739.99, 749.99, 759.99, 769.99, 779.99, 789.99, 790, 799.99, 800, 809.99, 819.99, 829.99, 839.99, 849.99, 859.99, 869.99, 879.99, 889.99, 890, 899.99, 900, 909.99, 919.99, 929.99, 939.99, 949.99, 959.99, 969.99, 979.99, 989.99, 990, 999.99, 1000]
    elif currency_code == '4':
        # AED currency
        apple_price_tiers = [0.99, 3.99, 7.99, 10, 12.99, 15, 17.99, 20, 22.99, 25, 27.99, 30, 32.99, 35, 37.99, 40, 42.99, 45, 47.99, 50, 52.99, 55, 57.99, 60, 62.99, 65, 67.99, 70, 72.99, 75, 77.99, 80, 82.99, 85, 87.99, 90, 92.99, 95, 97.99, 100, 102.99, 105.99, 108.99, 111.99, 114.99, 117.99, 120.99, 123.99, 126.99, 128.99, 131.99, 134.99, 137.99, 140.99, 143.99, 146.99, 149.99, 152.99, 155.99, 158.99, 161.99, 164.99, 167.99, 170.99, 173.99, 176.99, 179.99, 182.99, 185.99, 188.99, 192.99, 195.99, 198.99, 204.99, 209.99, 214.99, 219.99, 224.99, 229.99, 234.99, 239.99, 244.99, 249.99, 254.99, 259.99, 264.99, 269.99, 274.99, 279.99, 284.99, 289.99, 294.99, 299.99, 304.99, 309.99, 314.99, 319.99, 324.99, 329.99, 334.99, 339.99, 344.99, 349.99, 354.99, 359.99, 364.99, 369.99, 374.99, 379.99, 384.99, 389.99, 394.99, 399.99, 404.99, 409.99, 414.99, 419.99, 424.99, 429.99, 434.99, 439.99, 444.99, 449.99, 454.99, 459.99, 464.99, 469.99, 474.99, 479.99, 484.99, 489.99, 494.99, 499.99, 509.99, 519.99, 529.99, 539.99, 549.99, 559.99, 569.99, 579.99, 589.99, 599.99, 609.99, 619.99, 629.99, 639.99, 649.99, 659.99, 669.99, 679.99, 689.99, 699.99, 709.99, 719.99, 729.99, 739.99, 749.99, 759.99, 769.99, 779.99, 789.99, 799.99, 809.99, 819.99, 829.99, 839.99, 849.99, 859.99, 869.99, 879.99, 889.99, 899.99, 909.99, 919.99, 929.99, 939.99, 949.99, 959.99, 969.99, 979.99, 989.99, 999.99, 1009.99, 1019.99, 1029.99, 1039.99, 1049.99, 1059.99, 1069.99, 1079.99, 1089.99, 1099.99, 1109.99, 1119.99, 1129.99, 1139.99, 1149.99, 1159.99, 1169.99, 1179.99, 1189.99, 1199.99, 1209.99, 1219.99, 1229.99, 1239.99, 1249.99, 1259.99, 1269.99, 1279.99, 1289.99, 1299.99, 1309.99, 1319.99, 1329.99, 1339.99, 1349.99, 1359.99, 1369.99, 1379.99, 1389.99, 1399.99, 1409.99, 1419.99, 1429.99, 1439.99, 1449.99, 1459.99, 1469.99, 1479.99, 1489.99, 1499.99, 1509.99, 1519.99, 1529.99, 1539.99, 1549.99, 1559.99, 1569.99, 1579.99, 1589.99, 1599.99, 1609.99, 1619.99, 1629.99, 1639.99, 1649.99, 1659.99, 1669.99, 1679.99, 1689.99, 1699.99, 1709.99, 1719.99, 1729.99, 1739.99, 1749.99, 1759.99, 1769.99, 1779.99, 1789.99, 1799.99, 1809.99, 1819.99, 1829.99, 1839.99, 1849.99, 1859.99, 1869.99, 1879.99, 1889.99, 1899.99, 1909.99, 1919.99, 1929.99, 1939.99, 1949.99, 1959.99, 1969.99, 1979.99, 1989.99, 1999.99, 2049.99, 2099.99, 2149.99, 2199.99, 2249.99, 2299.99, 2349.99, 2399.99, 2449.99, 2499.99, 2549.99, 2599.99, 2649.99, 2699.99, 2749.99, 2799.99, 2849.99, 2899.99, 2949.99, 2999.99, 3049.99, 3099.99, 3149.99, 3199.99, 3249.99, 3299.99, 3349.99, 3399.99, 3449.99, 3499.99, 3549.99, 3599.99, 3649.99, 3699.99, 3749.99, 3799.99, 3849.99, 3899.99, 3949.99, 3999.99]
    elif currency_code == '5':
        # GBP currency
        apple_price_tiers = [0.29, 2.99, 5, 7.99, 10, 12.99, 15, 17.99, 20, 22.99, 25, 27.99, 30, 32.99, 35, 37.99, 40, 42.99, 45, 47.99, 50, 52.99, 55, 57.99, 60, 62.99, 65, 67.99, 70, 72.99, 75, 77.99, 80, 82.99, 85, 87.99, 90, 92.99, 95, 97.99, 100, 102.99, 105.99, 108.99, 111.99, 114.99, 117.99, 120.99, 123.99, 126.99, 128.99, 131.99, 134.99, 137.99, 140.99, 143.99, 146.99, 149.99, 150, 152.99, 155.99, 158.99, 161.99, 164.99, 167.99, 170.99, 173.99, 176.99, 179.99, 182.99, 185.99, 188.99, 190, 192.99, 195.99, 198.99, 200, 204.99, 209.99, 214.99, 219.99, 224.99, 229.99, 234.99, 239.99, 244.99, 249.99, 250, 254.99, 259.99, 264.99, 269.99, 274.99, 279.99, 284.99, 289.99, 290, 294.99, 299.99, 300, 304.99, 309.99, 314.99, 319.99, 324.99, 329.99, 334.99, 339.99, 344.99, 349.99, 354.99, 359.99, 364.99, 369.99, 374.99, 379.99, 384.99, 389.99, 390, 394.99, 399.99, 400, 404.99, 409.99, 414.99, 419.99, 424.99, 429.99, 434.99, 439.99, 444.99, 449.99, 454.99, 459.99, 464.99, 469.99, 474.99, 479.99, 484.99, 489.99, 490, 494.99, 499.99, 500, 509.99, 519.99, 529.99, 539.99, 549.99, 559.99, 569.99, 579.99, 589.99, 590, 599.99, 600, 609.99, 619.99, 629.99, 639.99, 649.99, 659.99, 669.99, 679.99, 689.99, 690, 699.99, 700, 709.99, 719.99, 729.99, 739.99, 749.99, 759.99, 769.99, 779.99, 789.99, 790, 799.99, 800, 809.99, 819.99, 829.99, 839.99, 849.99, 859.99, 869.99, 879.99, 889.99, 890, 899.99, 900, 909.99, 919.99, 929.99, 939.99, 949.99, 959.99, 969.99, 979.99, 989.99, 990, 999.99, 1000, 1099.99, 1199.99]
    else:
        # INR currency
        apple_price_tiers = [9, 29, 89, 89, 179, 179, 269, 269, 349, 349, 449, 449, 549, 599, 699, 799, 899, 999, 1099, 1199, 1249, 1299, 1399, 1499, 1599, 1699, 1799, 1899, 1949, 1999, 2099, 2199, 2299, 2399, 2499, 2599, 2699, 2749, 2799, 2899, 2999, 3099, 3199, 3249, 3299, 3399, 3499, 3599, 3699, 3799, 3899, 3999, 4099, 4199, 4299, 4399, 4499, 4999, 5200, 5500, 5900, 6500, 6900, 7500, 7900, 8500, 8900, 9900, 10500, 10900, 11900, 12500, 12900, 13900, 14900, 15500, 15900, 16900, 17900, 18900, 19900, 20900, 21500, 21900, 27900, 29900, 34900, 39900, 44900, 54900, 59900, 69900, 79900, 89900]
    pos = bisect_left(apple_price_tiers, curr_value)
    if pos == len(apple_price_tiers):
        pos = -1
    return apple_price_tiers[pos]


################################################################################################################################


################################################################################################################################
'''
Below functions initialize various states, that are critical for application while running.
They are listed below:
    1. generate_external_common_menu_json() :  Generates the JSON for testseries menu shown in the edugorilla.com
    2. initializeWhiteLabelClientConfig()   :  Initializes whilelabel client list critical for in-memory quick access throughout the application
    3. getSupportedLanguages()              :  Loads the JSON data from supported languages file, for internal use
    4. generatePackageBundleLocationJSON()  :  JS file that holds the location of the exam on which the current bundle applies
'''

#################################################################
# 1. Generates the JSON for testseries menu shown in the edugorilla.com
async def generate_external_common_menu_json(pool):
    DATA = {
        'L0': [],
        'L1': dict(),
        'L2': dict()
    }
    async with pool.acquire() as connection:
        async with connection.transaction():
            # L0
            q = "SELECT ID, exam_name FROM eg_exams WHERE level=0 ORDER BY popularity;"
            L0s = await connection.fetch(q)
            for L0 in L0s:
                url = "/?pid=%s" % L0['id']
                DATA['L0'].append([L0['exam_name'], url, L0['id']])
                DATA['L1'][L0['id']] = []
            # L1
            for L0_id in DATA['L1'].keys():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=1 ORDER BY popularity;"
                L1s = await connection.fetch(q, L0_id)
                for L1 in L1s:
                    url = "/ecatalog/%s/%s" % (L1['id'], seo_transform(L1['exam_name']))
                    DATA['L1'][L0_id].append([L1['exam_name'], url, L1['id']])
                    DATA['L2'][L1['id']] = []
            # L2
            for L1_id in DATA['L2'].keys():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2 ORDER BY popularity;"
                L2s = await connection.fetch(q, L1_id)
                for L2 in L2s:
                    url = "/tests/%s/%s" % (L2['id'],  seo_transform(L2['exam_name']))
                    DATA['L2'][L1_id].append([L2['exam_name'], url])
    with open('static/json/external_common_menu.json', 'w') as f:
        f.write(json.dumps(DATA))
#################################################################

#################################################################
'''
2. Initializes whilelabel client list critical for in-memory quick access throughout the application
   This is invoked on 2 events:
        a) When the application starts
            > Invoked in app.py ('eg_hosttable_prefix' is None in this case)
        b) When eg_whitelabel_client_meta is updated through wl_admin dashboard or new client is added (util/createTables.py)
            > Invoked by upstream_broadcaster.py for all the listening upstreams
        c) When domain is migrated from old domain to new domain or domain is disabled then we remove old domain from in-memory
            > Invoked by upstream_broadcaster.py for all the listening upstreams
'''
async def initializeWhiteLabelClientConfig(config, eg_hosttable_prefix=None, delete_old_domain=None):
    json_encoded_keys = ('homepage_slider', 'homepage_banner', 'homepage_masthead')
    async with config['pool'].acquire() as connection:
        async with connection.transaction():
            if eg_hosttable_prefix is None:
                # During initialization
                q = '''
                    SELECT WC.domain, WC.fqdn, WC.payu_exclusive, WC.show_poweredby, WCM.client_id, WCM.meta_key, WCM.meta_value, WC.ft_allow_clap, WC.ft_allow_offers, WC.ft_allow_offline_pay, WC.ft_allow_l2_single, WC.cookie_domain, WC.ft_allow_package_l5_test_limit
                    FROM eg_whitelabel_clients AS WC
                    INNER JOIN eg_whitelabel_client_meta AS WCM ON WC.ID = WCM.client_id AND auto_load IS TRUE;
                    '''
                res = await connection.fetch(q)
                data = dict()
                for client in res:
                    dom = client['domain']
                    if dom not in data:
                        # Inital parameters taken from main table
                        q = '''
                            SELECT meta_key, meta_value
                            FROM eg_whitelabel_client_features AS EWCF 
                            WHERE EWCF.meta_key = ANY($1::text[]) AND  EWCF.client_id = $2;
                            '''
                        db_result_features = await connection.fetch(q, ['ft_allow_coupon_menu', 'ft_allow_customize_extra_pages', 'ft_allow_test_report_pdf', 'ft_dynamic_test_creation', 'ft_disable_testseries', 'ft_exam_calendar', 'ft_disable_portal'] , client['client_id'])
                        features_remodelled = dict()
                        for row_ft_2 in db_result_features:
                            features_remodelled[row_ft_2['meta_key']] = int(row_ft_2['meta_value'])

                        if features_remodelled.get('ft_disable_portal'):
                            continue

                        data[dom] = {
                            'id': client['client_id'],
                            'fqdn': client['fqdn'],
                            'cookie_domain': client['cookie_domain'],
                            'payu_exclusive': client['payu_exclusive'],
                            'show_poweredby': client['show_poweredby'],
                            'ft_allow_clap': client['ft_allow_clap'],
                            'ft_allow_offers': client['ft_allow_offers'],
                            'ft_allow_offline_pay': client['ft_allow_offline_pay'],
                            'ft_allow_l2_single': client['ft_allow_l2_single'],
                            'ft_allow_package_l5_test_limit': client['ft_allow_package_l5_test_limit'],
                            'ft_allow_coupon_menu': features_remodelled.get('ft_allow_coupon_menu'),
                            'ft_allow_customize_extra_pages': features_remodelled.get('ft_allow_customize_extra_pages'),
                            'ft_allow_test_report_pdf': features_remodelled.get('ft_allow_test_report_pdf')
                        }
                        if features_remodelled.get('ft_dynamic_test_creation'):
                            data[dom]['ft_dynamic_test_creation'] = features_remodelled.get('ft_dynamic_test_creation')
                        if features_remodelled.get('ft_disable_testseries'):
                            data[dom]['ft_disable_testseries'] = features_remodelled.get('ft_disable_testseries')
                        if features_remodelled.get('ft_exam_calendar'):
                            data[dom]['ft_exam_calendar'] = features_remodelled.get('ft_exam_calendar')
                    if client['meta_key'] in json_encoded_keys:
                        data[dom][client['meta_key']] =  escape.json_decode(client['meta_value'])
                    else:
                        data[dom][client['meta_key']] = client['meta_value']
                    # To distinguish edugorilla from general whitelabel client list
                    if client['client_id'] == config['whitelabel_priviledge_client_id']:
                        data[dom]['whitelabel_priviledge_client'] = True
                config['whitelabel_clientlist'] = data
            else:
                # During eg_whitelabel_client_meta updates or new client additions
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_features AS EWCF 
                    WHERE EWCF.meta_key = ANY($1::text[]) AND  EWCF.client_id = $2;
                    '''
                db_result_features = await connection.fetch(q, ['ft_allow_coupon_menu', 'ft_allow_customize_extra_pages', 'ft_allow_test_report_pdf', 'ft_dynamic_test_creation', 'ft_disable_testseries', 'ft_exam_calendar', 'ft_disable_portal'] , eg_hosttable_prefix)
                features_remodelled = dict()
                for row_ft_2 in db_result_features:
                    features_remodelled[row_ft_2['meta_key']] = int(row_ft_2['meta_value'])

                q = '''
                    SELECT WC.domain, WC.fqdn, WC.payu_exclusive, WC.show_poweredby, WCM.meta_key, WCM.meta_value, WC.ft_allow_clap, WC.ft_allow_offers, WC.ft_allow_offline_pay, WC.ft_allow_l2_single, WC.cookie_domain, WC.ft_allow_package_l5_test_limit
                    FROM eg_whitelabel_clients AS WC
                    INNER JOIN eg_whitelabel_client_meta AS WCM ON WC.ID = WCM.client_id AND auto_load IS TRUE AND WC.ID = $1;
                    '''
                res = await connection.fetch(q, eg_hosttable_prefix)
                dom = res[0]['domain']
                if delete_old_domain is not None:
                    config['whitelabel_clientlist'].pop(delete_old_domain, None)
                if 'ft_disable_portal' in features_remodelled:
                    config['whitelabel_clientlist'].pop(dom, None)
                else:
                    data = {
                        'id': eg_hosttable_prefix,
                        'fqdn': res[0]['fqdn'],
                        'cookie_domain': res[0]['cookie_domain'],
                        'payu_exclusive': res[0]['payu_exclusive'],
                        'show_poweredby': res[0]['show_poweredby'],
                        'ft_allow_clap': res[0]['ft_allow_clap'],
                        'ft_allow_offers': res[0]['ft_allow_offers'],
                        'ft_allow_offline_pay': res[0]['ft_allow_offline_pay'],
                        'ft_allow_l2_single': res[0]['ft_allow_l2_single'],
                        'ft_allow_package_l5_test_limit': res[0]['ft_allow_package_l5_test_limit'],
                        'ft_allow_coupon_menu': features_remodelled.get('ft_allow_coupon_menu'),
                        'ft_allow_customize_extra_pages': features_remodelled.get('ft_allow_customize_extra_pages'),
                        'ft_allow_test_report_pdf': features_remodelled.get('ft_allow_test_report_pdf')
                    }
                    if features_remodelled.get('ft_disable_testseries'):
                        data['ft_disable_testseries'] = features_remodelled.get('ft_disable_testseries')
                    if features_remodelled.get('ft_dynamic_test_creation'):
                        data['ft_dynamic_test_creation'] = features_remodelled.get('ft_dynamic_test_creation')
                    if features_remodelled.get('ft_exam_calendar'):
                        data['ft_exam_calendar'] = features_remodelled.get('ft_exam_calendar')
                    if eg_hosttable_prefix == config['whitelabel_priviledge_client_id']:
                        data['whitelabel_priviledge_client'] = True
                    for client in res:
                        if client['meta_key'] in json_encoded_keys:
                            data[client['meta_key']] = escape.json_decode(client['meta_value'])
                        else:
                            data[client['meta_key']] = client['meta_value']
                        config['log'].info('Updated %s --> %s' % (client['domain'], client['meta_key']))
                    # Global dictionary key update shouldn't corrupt data as GIL would serialize the update. Moreover the event loop is single threaded as well.
                    # This method of update is also apt for cases when a new client gets added for which no key with his domain will exist in "config['whitelabel_clientlist']"
                    config['whitelabel_clientlist'][dom] = data
#################################################################

# 3. getSupportedLanguages()              :  Loads the JSON data from supported languages file, for internal use
def getSupportedLanguages():
    with open('static/json/languages_map.json', 'r', encoding='utf-8') as f:
        lang_data = escape.json_decode(f.read())
    return lang_data

################################################################################################################################

# For each bundle (multiple package of same exam), generate the location of various exams covered by these bundles.
# Currently this is used to display information of bundles in wl_admin (View Packages, Edit Price)
async def generatePackageBundleLocationJSON(pool):
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get details per bundle
            q = '''
                SELECT EP.bundle_id, EP.level_applicable, EPMT.exam_id, EPMT.section_id
                FROM eg_examid_package_map_theoretical AS EPMT
                INNER JOIN (
                    SELECT DISTINCT ON (bundle_id) ID AS package_id, bundle_id, level_applicable
                    FROM eg_exam_packages
                ) AS EP ON EP.package_id = EPMT.package_id;
                '''
            bundle_results = await connection.fetch(q)

            # Put all the IDS at same level in same bucket so that they can be queried at ones
            level_bucket = {
                0: dict(),
                2: dict(),
                3: dict()
            }
            for res in bundle_results:
                level = res['level_applicable']
                if level == 0:
                    level_bucket[level][res['exam_id']] = []
                elif level == 2:
                    level_bucket[level][res['exam_id']] = []
                elif level == 3:
                    level_bucket[level][res['section_id']] = []
                else:
                    raise Exception

            # Extract the location of each of these ID in the same bucket
            for level, level_dict in level_bucket.items():
                if level == 0:
                    q = "SELECT ID, exam_name FROM eg_exams WHERE ID = ANY($1::int[]);"
                    level_res = await connection.fetch(q, level_dict.keys())
                    for lr in level_res:
                        level_dict[lr['id']] = [lr['exam_name']]
                elif level == 2:
                    q = '''
                        SELECT L2.ID, L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name
                        FROM eg_exams AS L0
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                        WHERE L2.ID = ANY($1::int[]);
                        '''
                    level_res = await connection.fetch(q, level_dict.keys())
                    for lr in level_res:
                        level_dict[lr['id']] = [lr['l0_name'], lr['l1_name'], lr['l2_name']]
                elif level == 3:
                    q = '''
                        SELECT L3.ID, L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name
                        FROM eg_exams AS L0
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                        INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                        WHERE L3.ID = ANY($1::int[]);
                        '''
                    level_res = await connection.fetch(q, level_dict.keys())
                    for lr in level_res:
                        level_dict[lr['id']] = [lr['l0_name'], lr['l1_name'], lr['l2_name'], lr['l3_name']]
                else:
                    raise Exception

    # Get info about the various ids in the bundle
    DS = dict()
    for res in bundle_results:
        bundle_id, level = res['bundle_id'], res['level_applicable']
        if bundle_id not in DS:
            DS[bundle_id] = []
        if level in [0, 2]:
            DS[bundle_id].append(level_bucket[level][res['exam_id']])
        elif level == 3:
            DS[bundle_id].append(level_bucket[level][res['section_id']])
        else:
            raise Exception

    # Dump as JSON
    with open('static/json/package_bundle_info.json', 'w', encoding='utf-8') as f:
        f.write(escape.json_encode(DS))


async def createMenuJson(pool, eg_hosttable_prefix):
    async with pool.acquire() as connection:
        '''
        Check the exam_menu setting is enabled or not.
        If not enabled then skip the menu generation.
        '''
        q = 'SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key=$1 AND client_id=$2;'
        enable_exam_menu_enabled = await connection.fetchval(q, 'show_exam_menu', eg_hosttable_prefix)
        if not enable_exam_menu_enabled:
            return
        
        q = '''
            SELECT L0.ID AS l0_id, COALESCE(LL0.exam_name, L0.exam_name) AS l0_name, COALESCE(LL0.image_url, L0.image_url) AS l0_image, L1.ID AS l1_id, COALESCE(LL1.exam_name, L1.exam_name) AS l1_name, L2.ID AS l2_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name
            FROM eg_exams AS L0
            INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
            LEFT JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
            LEFT JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
            LEFT JOIN eg_tests AS L5 ON L5.section_id = L4.ID
            LEFT JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID AND ETM.visibility=9
            LEFT JOIN eg_ebook_courses AS EBC ON EBC.l2_id = L2.ID AND EBC.origin_wl_id = $1 AND EBC.active
            LEFT JOIN eg_video_courses AS EVC ON EVC.l2_id = L2.ID AND EVC.origin_wl_id = $1 AND EVC.active
            LEFT JOIN eg_live_class_courses AS ELLC ON ELLC.l2_id = L2.ID AND ELLC.origin_wl_id = $1 AND ELLC.active
            WHERE (EBC.l2_id IS NOT NULL OR EVC.l2_id IS NOT NULL OR ELLC.l2_id IS NOT NULL OR L5.ID IS NOT NULL)
            GROUP BY (L0.ID, LL0.ID, L1.ID, LL1.ID, L2.ID, LL2.ID)
            ORDER BY LL0.popularity, LL1.popularity, LL2.popularity;
            ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix)
        exams = await connection.fetch(q, eg_hosttable_prefix)

    restructured_exams = OrderedDict()
    for exam in exams:
        if exam['l0_id'] in restructured_exams:
            # pass
            if exam['l1_id'] in restructured_exams[exam['l0_id']][2]:
                restructured_exams[exam['l0_id']][2][exam['l1_id']][1].append([exam['l2_id'], exam['l2_name']])
            else:
                restructured_exams[exam['l0_id']][2][exam['l1_id']] = [exam['l1_name'], [[exam['l2_id'], exam['l2_name']]]]
        else:
            restructured_exams[exam['l0_id']] = [
                exam['l0_name'],
                exam['l0_image'] if exam['l0_image'] else '/static/images/default_exam.png', 
                {
                    exam['l1_id']: [exam['l1_name'], [[exam['l2_id'], exam['l2_name']]]]
                }
            ]
    restructured_exams_list = list(restructured_exams.items())
    menu_dir = getWhitelabelClientMediaLocation('emam_menu', eg_hosttable_prefix)
    if not exists(menu_dir):
        makedirs(menu_dir)
    with open('%s/main_menu.json' % menu_dir, 'w', encoding='utf-8') as f:
        f.write(json.dumps(restructured_exams_list))


def getSmsTemplates(is_priviledge_client=False):
    template_ds = {
        1 : 'Your %s OTP for verification is: %s. Code is valid for 2 minutes. OTP is confidential, refrain from sharing it with anyone.',
        2 : 'Your New Temporary %s Password is: %s. Kindly update it from "My Profile" on your next login. Click Here to Log in- %s/login',
        4 : "Use OTP %s to log in to your account. It's valid for 2 minutes. Protect it and avoid sharing. - By TEACHING COMPANY"
    }
    if is_priviledge_client:
        template_ds[3] = 'Dear Client, %s has initiated a credit of Rs. %s to your bank account registered with us. It will be reflected there within 2 working days'

    return template_ds


async def sendSMS(pool, mobile_no, m_type, eg_hosttable_prefix, msg_args_ds):
    async with pool.acquire() as connection:
        '''
        The folowing key is used to store the details about SMS gateway and template

        sms_cred_and_templates : It stores SMS service details 
        DS: {
            "gateway_credentials": {
                "agent_code": 1,
                "access_key": "ck2ljhe5m9bj8ujv000237qof",
                "sender_id": "EDUGOR"
            },
            "sms_template_ids":{
                "1":"1707161199947851246",
                "2":"1707161200114367317",
                "3":"1707161175636451772"
            }
        })
        '''
        if m_type == 4:
            q = '''
                SELECT meta_value
                FROM eg_general_configurations_data
                WHERE meta_key = $1;
                '''
            db_result_sms_data = await connection.fetchval(q, 'default_sms_cred_and_templates')
            template_msg = getSmsTemplates()[m_type]
        else:
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key='sms_cred_and_templates' AND client_id=$1;"
            if m_type == 3:
                db_result_sms_data = await connection.fetchval(q, int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')))
                template_msg = getSmsTemplates(is_priviledge_client=True)[m_type]
            else:
                db_result_sms_data = await connection.fetchval(q, eg_hosttable_prefix)
                template_msg = getSmsTemplates()[m_type]

    if db_result_sms_data:
        ds_sms_cred_and_templates = escape.json_decode(db_result_sms_data)
        name_brand_for_otp_template = ds_sms_cred_and_templates['registered_name'] if ds_sms_cred_and_templates.get('is_unregistered') else msg_args_ds['name_brand']
        access_key = ds_sms_cred_and_templates['gateway_credentials']['access_key']
        sender_id = ds_sms_cred_and_templates['gateway_credentials']['sender_id']
        agent_code = ds_sms_cred_and_templates['gateway_credentials']['agent_code']

        template_id = ds_sms_cred_and_templates['sms_template_ids'][str(m_type)]
        if m_type == 1:
            template_msg = template_msg % (name_brand_for_otp_template, msg_args_ds['otp'])
        elif m_type == 2:
            template_msg = template_msg % (name_brand_for_otp_template, msg_args_ds['password'], msg_args_ds['site_url'])
        elif m_type == 3:
            template_msg = template_msg % (msg_args_ds['name_brand'], msg_args_ds['client_earning'])
        elif m_type == 4:
            template_msg = template_msg % (msg_args_ds['otp'])

        if agent_code == 0:
            request_headers = {
                'authorization': access_key,
                'Content-Type': "application/x-www-form-urlencoded"               
            }
            request_payload = {
                'route': 'v3',
                'sender_id':  sender_id,
                'message': template_msg,
                'language': 'english',
                'numbers': [mobile_no],
                'templateId' : template_id
            }
            async with aiohttp.ClientSession() as session:
                resp = await session.post(getenv('FAST2SMS_GATEWAY_URL'), data=request_payload, headers=request_headers)
                # On Error with service provide, use default service provider of EduGorilla
                if resp.status != 200:
                    await sendSMS(pool, mobile_no, 4, eg_hosttable_prefix, msg_args_ds)

        elif agent_code in [1, 2]:
            request_headers = {
                'Content-Type': 'application/json',
                'apikey'      : access_key
            }
            request_payload = {
                'senderId': sender_id,                # Sender ID assigned to the account
                'number'  : [mobile_no],
                'message' : template_msg,
                'templateId' : template_id
            }
            async with aiohttp.ClientSession() as session:
                resp = await session.post(getenv('MSG_GATEWAY_URL'), data=escape.json_encode(request_payload), headers=request_headers)
                # On Error with service provide, use default service provider of EduGorilla
                if resp.status != 200 and agent_code == 1:
                    await sendSMS(pool, mobile_no, 4, eg_hosttable_prefix, msg_args_ds)

async def checkTestReportAccessRestrictionByOtherUser(self, connection=None, report_id=None):
    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id=$1 AND meta_key=$2"
    if connection is None:
        # Acquiring as a separate variable as to not disturb the previous connection
        async with self.settings['pool'].acquire() as conn:
            restrict_access_of_test_report = await conn.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_restrict_test_report')
    else:
        restrict_access_of_test_report = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_restrict_test_report')
    # For admins allow to open test report independent of any restriction
    if self.access_level <= 8 or not restrict_access_of_test_report:
        return False

    async def conditionCheckForRestriction(conn):
        if restrict_access_of_test_report and report_id is not None:
            q = '''
                SELECT COUNT(1)
                FROM eg_%s_user_report
                WHERE user_id=$1 AND ID=$2;
                ''' % (self.eg_hosttable_prefix)
            db_result_restrict_test_report = await conn.fetchval(q, self.current_user, report_id)
            if db_result_restrict_test_report == 0:
                return True
        
    if connection is None:
        async with self.settings['pool'].acquire() as connection:
            return await conditionCheckForRestriction(connection)
    else:
        return await conditionCheckForRestriction(connection)

async def checkTestAlreadySubmittedForDelayedShowResultClients(self, connection=None, l5_id=None, report_id=None):
    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id=$1 AND meta_key=$2;"
    if connection is None:
        # Acquiring as a separate variable as to not distrub the previous connection
        async with self.settings['pool'].acquire() as conn:
            show_test_report_client_id_with_delay_time = await conn.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_test_report_delay')
    else:
        show_test_report_client_id_with_delay_time = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_test_report_delay')
    # For admins allow to open test independant of previous history
    # Checking if interval to show test or test report is added for the client
    if self.access_level <= 8 or not show_test_report_client_id_with_delay_time:
        return False

    # Allow to open test or report only of the past given test was after interval added for client
    async def conditionCheckForTest(conn):
        if l5_id is not None:
            q = '''
                SELECT COUNT(1)
                FROM eg_%s_user_report
                WHERE user_id=$1
                    AND test_id=$2
                    AND date_submitted BETWEEN NOW() - INTERVAL '%s' AND NOW();
                ''' % (self.eg_hosttable_prefix, show_test_report_client_id_with_delay_time)
            db_result = await conn.fetchval(q, self.current_user, l5_id)
            if db_result:
                return True

        elif report_id is not None:
            q = '''
                SELECT COUNT(1)
                FROM eg_%s_user_report
                WHERE ID=$1
                    AND date_submitted BETWEEN NOW() - INTERVAL '%s' AND NOW();
                ''' % (self.eg_hosttable_prefix, show_test_report_client_id_with_delay_time)
            db_result_test_report = await conn.fetchval(q, report_id)
            if db_result_test_report:
                return True

    if connection is None:
        async with self.settings['pool'].acquire() as connection:
            return await conditionCheckForTest(connection)
    else:
        return await conditionCheckForTest(connection)


async def removeOtherPaymentGateway(connection, keys_to_skip, origin_wl_id):
    payment_gateway_list = ['pg_no_razorpay', 'pg_no_paytm', 'ft_stripe_enabled', 'ft_custom_paypal_json', 'ft_custom_phonepe_json']
    payment_gateway_list = [key for key in payment_gateway_list if key not in keys_to_skip]
    gateway_keys_to_add, gateway_keys_to_remove = [], []
    for key in payment_gateway_list:
        if key in ['pg_no_razorpay', 'pg_no_paytm']:
            gateway_keys_to_add.append([origin_wl_id, key, '1'])
        if key in ['ft_stripe_enabled', 'ft_custom_paypal_json', 'ft_custom_phonepe_json']:
            gateway_keys_to_remove.append(key)
    if gateway_keys_to_remove:
        q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);"
        await connection.execute(q, origin_wl_id, gateway_keys_to_remove)
    if gateway_keys_to_add:
        q = '''
            INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
            VALUES ($1, $2, $3)
            ON CONFLICT DO NOTHING;
            '''
        await connection.executemany(q, gateway_keys_to_add)

def getLiveStreamURLFromId(live_stream_id, schedule_time, fqdn, duration_minutes):
    '''
    Function used to create live stream url from live stream id. It also check meeting is active or not by schedule time.
    '''
    if datetime.now().replace(second=0, microsecond=0) < datetime.strptime(schedule_time, "%Y-%m-%d %H:%M:00+00"):
        return None, True
    elif (datetime.strptime(schedule_time, "%Y-%m-%d %H:%M:00+00") +  timedelta(minutes=int(duration_minutes))) >= datetime.now().replace(second=0, microsecond=0) >= datetime.strptime(schedule_time, "%Y-%m-%d %H:%M:00+00"):
        return "%s/static/media/live_class_play_on_youtube_live_stream.html?digest=" % fqdn + base64.b64encode(escape.json_encode(live_stream_id).encode("utf-8")).decode("utf-8"), True
    else:
        return None, False

# this will return addtional users list, which is created at time of creating portal.
async def getDefaultUsers(self):
    async with self.settings['pool'].acquire() as connection:
        q = '''
        SELECT meta_value
        FROM eg_general_configurations_data
        WHERE meta_key = $1;
        '''
        additional_users_data = await connection.fetchval(q, 'additional_users')
    additional_users = [_['user_email'] for _ in escape.json_decode(additional_users_data)]
    return additional_users

# this function return product wise sales data for graph
async def getProductWiseSalesData(self, mod_optional_q, optional_q_args, db_inner_join_query_as_per_access_level = None, date_unit = None):
    if not db_inner_join_query_as_per_access_level:
        db_inner_join_query_as_per_access_level = ''
    if not mod_optional_q:
        mod_optional_q = ''
    product_graph_data_ds = []
    async with self.settings['pool'].acquire() as connection:
        # Get from_date and to_date from the server and aggregate data according to date_unit
        # which is calculated from days_gap between from_date and to_date
        q = '''
            SELECT MIN(PT.date_created) as from_date, MAX(PT.date_created) AS to_date
            FROM all_wl_client_payment_transactions AS PT
            %s
            %s
            ''' %  (db_inner_join_query_as_per_access_level, mod_optional_q)

        calibrated_date_range = await connection.fetchrow(q, *optional_q_args)
        db_result_product_category = []
        if calibrated_date_range['from_date'] and calibrated_date_range['to_date']:
            # Get product category data in required timeframe
            if not date_unit:
                date_unit = getDateUnitUsingDaysgap(None, [calibrated_date_range['from_date'], calibrated_date_range['to_date']])
            q = '''
                SELECT date_trunc('%s', PT.date_created AT TIME ZONE '-05:30')::TEXT AS truncated_date, SUM(PT.ts_amount)::FLOAT AS ts_amount, SUM(PT.pi_amount)::FLOAT AS pi_amount, SUM(PT.book_amount)::FLOAT AS book_amount,
                    SUM(PT.vdco_amount)::FLOAT AS vdco_amount, SUM(PT.ebco_amount)::FLOAT AS ebco_amount, SUM(PT.lcco_amount)::FLOAT AS lcco_amount, SUM(PT.erpsf_amount)::FLOAT AS erpsf_amount, COUNT(1)
                FROM all_wl_client_payment_transactions AS PT
                %s
                %s
                GROUP BY truncated_date ORDER BY truncated_date;
                ''' % (date_unit, db_inner_join_query_as_per_access_level, mod_optional_q)
            db_result_product_category = await connection.fetch(q, *optional_q_args)
    if db_result_product_category:
        product_graph_data_ds = [(res['truncated_date'], res['ts_amount'], res['pi_amount'], res['book_amount'], res['vdco_amount'], res['ebco_amount'], res['lcco_amount'], res['erpsf_amount']) for res in db_result_product_category]
    response_ds = {
        'data': product_graph_data_ds,
        'date_unit': date_unit
    }
    return response_ds


def getCoursesDefaultHighlights(course_type):
    '''
    Function used to provide default highlights of video course (course_type - video_course).
    '''
    course_highlights = {
        "video_course" : ["100% Positive Reviews by Students", "High Quality and Engaging Content", "Latest Syllabus Covered by Experienced Educators"],
        "ebook_course" : ["Top-notch Content Tailored by Experts", "100% Positive Reviews by Students", "Updated as per the Latest Syllabus"]
    }
    if course_type in course_highlights:
        return course_highlights[course_type]
    else:
        return None

def get_fcm_oauth_access_token(service_account_json_data, scopes):
    # Reference- https://google-auth.readthedocs.io/en/stable/reference/google.oauth2.service_account.html
    credentials = (
        service_account.Credentials
        .from_service_account_info(
            service_account_json_data,
                scopes=scopes
            )
    )
    request = (
        google.auth
        .transport
        .requests
        .Request()
    )
    credentials.refresh(request)
    return credentials.token

async def toggleFeature(self, action, wc_id):
     # Below feature changes need to be broadcasted as they are kept in memory
    if action == 'update_old_feature':
        feature_name = self.get_body_argument("feature")
        # Verify "feature_name" before updating database
        allowed_feature_keys = {'payu_exclusive', 'show_poweredby', 'ft_allow_clap', 'ft_allow_offers', 'ft_allow_offline_pay', 'ft_allow_sso', 'ft_allow_l2_single', 'ft_disable_portal'}
        if feature_name not in allowed_feature_keys:
            return self.write_api_response("", False, "Invalid keys provided")

        # Update key in database
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_whitelabel_clients SET %s = NOT %s WHERE id = $1 RETURNING domain, fqdn, %s;" % (feature_name, feature_name, feature_name)
                db_result_wc_details = await connection.fetchrow(q, wc_id)
                activity_type = 1 if db_result_wc_details[feature_name] else 0

                if activity_type == 1:
                    if feature_name == 'ft_allow_sso':
                        client_name = db_result_wc_details['domain']
                        client_id = gen_salt(24)
                        client_secret = gen_salt(48)
                        token_endpoint_auth_method = 'client_secret_basic'
                        response_type = escape.json_encode(["code"])
                        grant_type = escape.json_encode(["authorization_code"])
                        redirect_uri = escape.json_encode(['%s/sso_client/auth_callback' % db_result_wc_details['fqdn']])
                        scope = escape.json_encode(["openid", "profile", "email"])
                        client_sso_login_endpoint = ''
                        client_cookie_authentication_endpoint = ''
                        client_login_cookie_name = ''

                        q = '''
                            INSERT INTO eg_oauth2_clients (client_name, client_id, client_secret, token_endpoint_auth_method, response_type, grant_type, redirect_uri, scope, origin_wl_id, client_sso_login_endpoint, client_cookie_authentication_endpoint, client_login_cookie_name)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                            ON CONFLICT (origin_wl_id)
                            DO NOTHING;
                            '''
                        await connection.execute(q, client_name, client_id, client_secret, token_endpoint_auth_method, response_type, grant_type, redirect_uri, scope, wc_id, client_sso_login_endpoint, client_cookie_authentication_endpoint, client_login_cookie_name)
                    if feature_name == 'ft_allow_package_l5_test_limit':
                        feature_value = self.get_body_argument("test_limit_value")
                        q = "UPDATE eg_%s_exam_package_wl_client SET l5_nonfree_tests_allowed=$1;" % wc_id
                        await connection.execute(q, int(feature_value))
                # Create record of user who has changed feature for the client. Store UserID, feature name, activity type and client ID.
                q = "INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type) VALUES($1, $2, $3, $4);"
                await connection.execute(q, self.current_user, wc_id, feature_name, activity_type)

        # Broadcase app-servers to update their memory
        await broadcastUpdate(self.settings['log'], wc_id)

        # Return response
        self.write_api_response(1)

    # Below features need nod be broadcasted as they are retrieved at runtime from database
    elif action == 'update_new_feature':
        feature_name = self.get_body_argument("feature")
        feature_current_status = int(self.get_body_argument('feature_current_status'))
        # Verify "feature_name" before updating database
        allowed_feature_keys = {'pg_no_razorpay', 'pg_no_paytm','ft_allow_coupon_menu', 'ft_hide_popular_exams', 'show_exam_menu', 'ft_allow_customize_extra_pages', 'ft_allow_test_report_pdf', 'ft_allow_online_tests', 'ft_show_in_review_tests', 'ft_show_quizes', 'show_client_owned_content_quiz', 'ft_dynamic_test_creation', 'ft_show_news_and_current_affairs', 'ft_homepage_exam_vertical_data', 'ft_test_security_mechanisms', 'ft_allow_live_class_recording', 'ft_allow_no_min_value_discount', 'ft_refer_and_earn', 'ft_exam_calendar', 'ft_allow_sms_provider', 'ft_allow_international_currency', 'ft_disable_portal', 'ft_allow_multi_res_video', 'ft_stripe_enabled', 'ft_allow_bulk_signup', 'ft_allow_package', 'ft_allow_sub_admin_access', 'ft_allow_signup_customisation', 'ft_allow_app_theme_customisation', 'ft_reduce_min_base_price_to_10', 'ft_allow_certificate_generation', 'ft_allow_DIY_kit', "ft_allow_chatgpt"}
        if feature_name not in allowed_feature_keys:
            return self.write_api_response("", False, "Invalid keys provided")

        feature_value = '1'    # To enable toggle feature '1' is added as value.
        if feature_name in ['ft_allow_international_currency', 'ft_allow_package']:
            feature_value = self.get_body_argument("feature_value")
        
        if feature_name in ['ft_disable_portal', 'ft_allow_package'] and wc_id == self.settings['whitelabel_priviledge_client_id']:
            # Do not allow enabling/disabling feature for priviledge client
            return self.write_api_response("", False, "This feature can't be enabled/disabled for priviledged client")
        
        # Update key in database
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                if not feature_current_status:
                    if feature_name == 'ft_allow_sub_admin_access':
                        feature_data = escape.json_decode(self.get_body_argument("feature_value"))
                        feature_value = feature_data['sub_admin_count']
                        feature_amount = feature_data['amount_charged']
                        q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                        await connection.execute(q, wc_id, feature_name)
                    add_client_feature_values = [[wc_id, feature_name, feature_value]]
                    if feature_name == 'ft_allow_international_currency':
                        ''' 
                        Here we are adding this condition because we want below restrictions for those clients only which are dealing in currency other than Rupees.
                        Restrictions are:
                            1. There must not be any pre-existing transactions on the portal.
                            2. Paypal or stripe should be enabled.
                            3. Paypal should be enabled for the supported currencies.
                            4. For T+2 stripe should be enabled, paypal doesn't support T+2.
                            5. Prices should be updated if currency is other than rupees.
                        '''
                        if feature_value != '1':
                            q = "SELECT SUM(amount)::FLOAT FROM eg_%s_payment_transactions;" % wc_id
                            total_amount = await connection.fetchval(q)
                            if total_amount > 0:
                                return self.write_api_response('', False, "International currency can't be enabled.\nTransactions are already done on client's portal.")
                            client_features, q = [], '''
                                SELECT meta_key
                                FROM eg_whitelabel_client_features
                                WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                                '''
                            db_result_client_feature = await connection.fetch(q, wc_id, ["ft_allow_runtime_revenue_sharing", "pg_no_paytm", "ft_custom_paypal_json", "ft_stripe_enabled", "pg_no_razorpay"])
                            for row in db_result_client_feature:
                                client_features.append(row['meta_key'])
                            
                            if 'ft_allow_runtime_revenue_sharing' in client_features:
                                return self.write_api_response("", False, "T+2 is enabled for the client, please disable it and try again.")

                            if "ft_stripe_enabled" not in client_features and "ft_custom_paypal_json" not in client_features:
                                return self.write_api_response('', False, "International currency can't be enabled.\nPlease enable Stripe/Paypal payment gateway in the portal.")
                            elif 'ft_custom_paypal_json' in client_features and feature_value not in ['2', '3', '5']:
                                return self.write_api_response('', False, "International currency can't be enabled.\nPaypal doesn't support provided currency.")
                            elif 'ft_allow_runtime_revenue_sharing' in client_features and 'ft_custom_paypal_json' in client_features:
                                return self.write_api_response("", False, "International currency can't be enabled.\nPaypal doesn't support T+2, Please disable T+2 for the client and try again.")
                            # Removing paytm and razorpay at the time of enabling intenational currency.
                            payment_gateway_list_to_skip = ['ft_stripe_enabled', 'ft_custom_paypal_json']
                            await removeOtherPaymentGateway(connection, payment_gateway_list_to_skip, wc_id)
                            currency_detail = await getCurrencyDetailsByCurrencyId(connection, feature_value)
                            currency_exchange_rate = currency_detail['exchange_rate']
                            q = '''
                                UPDATE eg_%s_exam_package_wl_client
                                SET pack_curr_price = pack_curr_price/$1, pack_orig_price = pack_orig_price/$1;
                                ''' % wc_id
                            await connection.execute(q, currency_exchange_rate)
                            q = '''
                                UPDATE eg_video_courses
                                SET orig_price = orig_price/$1, curr_price = curr_price/$1
                                WHERE origin_wl_id = $2;
                                '''
                            await connection.execute(q, currency_exchange_rate, wc_id)
                            q = '''
                                UPDATE eg_live_class_courses
                                SET orig_price = orig_price/$1, curr_price = curr_price/$1
                                WHERE origin_wl_id = $2;
                                '''
                            await connection.execute(q, currency_exchange_rate, wc_id)
                            q = '''
                                UPDATE eg_ebook_courses
                                SET orig_price = orig_price/$1, curr_price = curr_price/$1
                                WHERE origin_wl_id = $2;
                                '''
                            await connection.execute(q, currency_exchange_rate, wc_id)

                        q = '''
                            ALTER TABLE eg_%s_signup_temp_session
                            ADD COLUMN phone_country_code VARCHAR(4) DEFAULT NULL;
                            ''' % wc_id
                        await connection.execute(q)
                        
                        q = '''
                            ALTER TABLE eg_%s_users
                            ADD COLUMN phone_country_code VARCHAR(4) DEFAULT NULL;
                            ''' % wc_id
                        await connection.execute(q)

                    elif feature_name == 'ft_stripe_enabled':
                        payment_gateway_list_to_skip = ['ft_stripe_enabled']
                        await removeOtherPaymentGateway(connection, payment_gateway_list_to_skip, wc_id)
                    if feature_name in ['ft_allow_sub_admin_access', 'ft_allow_app_theme_customisation', 'ft_allow_signup_customisation']:
                        if feature_name != 'ft_allow_sub_admin_access':
                            feature_amount = self.get_body_argument("feature_value")
                        feature_transaction_type = {
                            'ft_allow_sub_admin_access' : 1,
                            'ft_allow_app_theme_customisation' : 3,
                            'ft_allow_signup_customisation' : 4
                        }
                        q = '''
                            INSERT INTO eg_global_user_transaction(origin_wl_id, transaction_type, transaction_amount)
                            VALUES($1, $2, $3);
                            '''
                        await connection.execute(q, wc_id, feature_transaction_type[feature_name], feature_amount)
                    # Update revenue sharing ft_allow_package feature enable
                    if feature_name in ['ft_allow_package']:
                        q = '''
                            SELECT account_id, revenue_relationship_breakdown
                            FROM eg_affiliate_client_revenue_relationship
                            WHERE revenue_relationship_model_code = 1 AND origin_wl_id = $1 AND currently_active;
                            '''
                        client_revenue_relationship_data = await connection.fetchrow(q, wc_id)
                        if client_revenue_relationship_data:
                            revenue_relationship_breakdown = escape.json_decode(client_revenue_relationship_data['revenue_relationship_breakdown'])
                            q = '''
                                SELECT meta_value
                                FROM eg_general_configurations_data
                                WHERE meta_key = $1; 
                                '''
                            base_price_sharing_prices_modal = escape.json_decode(await connection.fetchval(q, 'default_base_price_sharing_prices_map'))
                            # Get a random package type from existing revenue_relationship_breakdown to calculate sharing percentage
                            pack_type = next(iter(revenue_relationship_breakdown.keys()))
                            for modal_type in base_price_sharing_prices_modal:
                                if pack_type in base_price_sharing_prices_modal[modal_type]:
                                    client_sharing_percentage = revenue_relationship_breakdown[pack_type]['365'] / base_price_sharing_prices_modal[modal_type][pack_type]['365']
                                    # Deactivating revenue sharing marking currently_active as NULL from eg_affiliate_client_revenue_relationship 
                                    pack_type_mapping = {
                                        '1' : ['PT_1'],
                                        '2' : ['PT_3'],
                                        '3' : ['PT_4'],
                                        '4' : ['PT_6'],
                                        '5' : ['PT_4'],
                                        '6' : ['PT_4'],
                                        '7' : ['PT_1', 'PT_2', 'PT_4'],
                                        '8' : ['PT_1', 'PT_2', 'PT_4'],
                                        '9' : ['PT_1', 'PT_2', 'PT_4'],
                                        '11' : ['PT_4']
                                    }
                                    feature_value = escape.json_decode(feature_value)
                                    allowed_pack_type = []
                                    for package in feature_value["allowed_packages"]:
                                        allowed_pack_type.extend(pack_type_mapping[package])
                                    allowed_pack_type = list(set(allowed_pack_type))
                                    pack_type_to_be_added = [pack_type for pack_type in allowed_pack_type if pack_type not in revenue_relationship_breakdown.keys()]
                                    if pack_type_to_be_added:
                                        pack_type_to_be_added_object = dict()
                                        for pack_type in pack_type_to_be_added:
                                            pack_type_to_be_added_object[pack_type] = dict() 
                                            if pack_type in ['PT_1', 'PT_2', 'PT_3', 'PT_6']:
                                                for validity in base_price_sharing_prices_modal['model_breakdown'][pack_type].keys():
                                                    pack_type_to_be_added_object[pack_type][validity] = round((base_price_sharing_prices_modal['model_breakdown'][pack_type][validity] * client_sharing_percentage), 2)
                                            elif pack_type in ['PT_4']:
                                                for validity in base_price_sharing_prices_modal['uncovered_packs_breakdown'][pack_type].keys():
                                                    pack_type_to_be_added_object[pack_type][validity] = round((base_price_sharing_prices_modal['uncovered_packs_breakdown'][pack_type][validity] * client_sharing_percentage), 2)
                                        revenue_relationship_breakdown.update(pack_type_to_be_added_object)
                                    q = '''
                                        UPDATE eg_affiliate_client_revenue_relationship 
                                        SET revenue_relationship_breakdown = $2
                                        WHERE origin_wl_id = $1 AND currently_active IS NOT NULL;
                                        '''
                                    await connection.execute(q, wc_id, escape.json_encode(revenue_relationship_breakdown))
                                    break
                    q = 'INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3);'
                    await connection.executemany(q, add_client_feature_values)
                else:
                    remove_client_feature_values = [[wc_id, feature_name]]
                    if feature_name in  ['pg_no_paytm', 'pg_no_razorpay']:
                        if feature_name == 'pg_no_paytm':
                            q = "SELECT meta_key FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);"
                            db_result_client_feature = await connection.fetch(q, wc_id, ["ft_allow_runtime_revenue_sharing", "ft_allow_international_currency"])
                            for row in db_result_client_feature:
                                if row['meta_key'] == 'ft_allow_runtime_revenue_sharing':
                                    return self.write_api_response("", False, "Paytm pay feature can't be enabled.\nPlease disable T+2 for the client and try again")
                                if row['meta_key'] == 'ft_allow_international_currency' and feature_value != '1':
                                    return self.write_api_response("", False, "Paytm payment gateway can't be enabled.\nInternational currency is enabled for the client")
                        payment_gateway_list_to_skip = ['pg_no_paytm', 'pg_no_razorpay', 'ft_custom_phonepe_json']
                        await removeOtherPaymentGateway(connection, payment_gateway_list_to_skip, wc_id)
                    
                    
                    if feature_name == 'ft_allow_app_theme_customisation':
                        q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                        await connection.execute(q, wc_id, 'ft_app_theme_color_codes')
                    
                    
                    if feature_name == 'ft_allow_signup_customisation':
                        q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                        await connection.execute(q, wc_id, 'signup_form_fields')
                    
                    q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                    await connection.executemany(q, remove_client_feature_values)

                    if feature_name == 'ft_allow_customize_extra_pages':
                        # Delete html files and url from client meta table. The convention for "meta_key" and "html_file" is the as preferred in "wl_admin.py".
                        # Therefore in case of any changes, please keep it in sync in both the places.
                        page_types = [
                            {
                                'meta_key': 'url_about_us',
                                'html_file': 'about_us.html'
                            },
                            {
                                'meta_key': 'url_contact_us',
                                'html_file': 'contact_us.html'
                            }
                        ]
                        html_directory = getWhitelabelClientMediaLocation('custom_html_pages', wc_id)
                        for page in page_types:
                            html_file_path = "%s/%s" % (html_directory, page['html_file'])
                            if os.path.exists(html_file_path):
                                os.remove(html_file_path)
                            q = "UPDATE eg_whitelabel_client_meta SET meta_value = '' WHERE meta_key = $1 AND client_id = $2;"
                            await connection.execute(q, page['meta_key'], wc_id)

                # Create record of user who has changed feature for the client. Store UserID, feature name, activity type and client ID.
                activity_type = 1 if not feature_current_status else 0
                q = "INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type) VALUES($1, $2, $3, $4);"
                await connection.execute(q, self.current_user, wc_id, feature_name, activity_type)

        # Some specific task must be done during the feature settings change for some special setting
        feature_broadcast = ['ft_allow_coupon_menu', 'ft_allow_customize_extra_pages', 'ft_allow_test_report_pdf', 'ft_dynamic_test_creation']
        if feature_name in feature_broadcast:
            # Broadcase app-servers to update their memory
            await broadcastUpdate(self.settings['log'], wc_id)
        elif feature_name == 'ft_disable_portal':
            await broadcastUpdate(self.settings['log'], wc_id, 'disable_client_portal')
        elif feature_name == 'show_exam_menu':
            await createMenuJson(self.settings['pool'], wc_id)

        # Return response
        self.write_api_response(1)

async def evaluateSubmittedTest(connection, test_id, user_id, eg_hosttable_prefix, submitted_data, date_created):
    # 1. test evaluation : db call to get qdata & answers
    q = 'SELECT qdata, sect_data, answer FROM eg_tests WHERE ID=$1;'
    res = await connection.fetchrow(q, test_id)
    ##########################
    # 2. test evaluation: date reshaping for quick evaluation
    default_language = str(submitted_data['default_language'])
    qdata_decoded = escape.json_decode(res['qdata'])
    org_answers = escape.json_decode(res['answer'])
    sec_meta_data = escape.json_decode(res['sect_data'])
    # Check if pertial marking is disabled or not
    disable_partial_marking = qdata_decoded.get('disable_partial_marking')
    # This will be later used to retrieve the order of the section
    sec_id_order_idx_map = {sec['sec_id']: idx_sec for idx_sec, sec in enumerate(qdata_decoded['sec_details'])}
    # This will make the test evaluation easy
    qdata_reformed = {
        x['sec_id']: {
            'sec_name': x['sec_name'][default_language],
            'sec_questions': { y['qid']: [ y['max_marks'], y['neg_marks'], y['qtmpl'] ] for y in x['sec_questions'] }
        } for x in qdata_decoded['sec_details']
    }
    submitted_data_reformed = { x['sec_id']: { y['qid']: y for y in x['sec_data'] } for x in submitted_data['user_input'] }
    ##########################
    # 3. test evaluation: started
    insight, marks_scored_total, visited_questions_count = dict(), 0, 0
    for sec_id in org_answers.keys():
        if sec_id not in submitted_data_reformed:
            continue
        total_questions_in_sec = sec_meta_data[sec_id].get('mx_que_attempt') or sec_meta_data[sec_id].get('q_count')

        # Sectional Loop
        insight[sec_id] = {
            'sec_name': qdata_reformed[sec_id]['sec_name'],
            'not_visited': 0,
            'not_answered': 0,
            'solve_later': 0,
            'correct': 0,
            'wrong': 0,
            'marks_scored': 0,
            'total_marks': sec_meta_data[sec_id]['max_marks'],
            'total_questions': total_questions_in_sec,
            'user_input': dict(),                       # {'qid_1': [0, [1], [2], 1, 56], 'qid_2': [1, [3], [3], 2, 56]}  #For template 1, 2, 3: [correct/wrong, [orig_ans], [wrong_answer], lang_code, ques_timer]  #For template 4, 5: [correct/wrong, orig_ans, wrong_answer, lang_code, ques_timer]
            'sec_idx': sec_id_order_idx_map[sec_id],    # This key will be later to sort the sections in correct order for rendering
            'time_taken': 0
        }
        # Question Loop
        for qid, orig_ans_arr in org_answers[sec_id].items():
            user_input = submitted_data_reformed.get(sec_id, dict()).get(qid)
            if user_input is not None:
                lang_code = str(user_input['lang_code'])
                '''
                1, 2, 3 : 4 options, multi-tick, true/false
                4       : Subjective numeric
                5       : subjective non numeric
                '''
                qtmpl = qdata_reformed[sec_id]['sec_questions'][qid][2]

                if 'ans_arr' in user_input:
                    '''
                    Some design choices to be aware of regarding 'ans_arr':
                        1. For consistency, always array is expected from: user_input['ans_arr']
                            This is saved as in the same form in report insight.
                            So across all API calls (test evaluation, receiving submitted data later, ...) same idea has to be carried.
                    '''

                    all_correct = True
                    orig_ans_arr_mod = []
                    if qtmpl in [1, 3]:
                        orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr[lang_code][0]) if val]
                        if len(orig_ans_arr_mod) != len(user_input['ans_arr']):
                            all_correct = False
                        else:
                            for idx in user_input['ans_arr']:
                                if int(idx) not in orig_ans_arr_mod:
                                    all_correct = False
                                    break
                    if qtmpl == 2:
                        orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr[lang_code][0]) if val]
                        correct_count = 0
                        for idx in user_input['ans_arr']:
                            if int(idx) in orig_ans_arr_mod:
                                correct_count += 1
                        # If Any wrong answer is marked
                        if len(user_input['ans_arr'])-correct_count > 0:
                            all_correct = False
                        else:
                            if disable_partial_marking:
                                if correct_count != len(orig_ans_arr_mod):
                                    # Only if partial marking is disabled & all the right answers are not marked
                                    all_correct = False
                            else:
                                if 0 < correct_count < len(orig_ans_arr_mod):
                                    # Only if partial marking is not disabled & no wrong answer is marked and its not exactly same as the original answer
                                    # In short: Partially correct with no combination of wrong
                                    max_mark = qdata_reformed[sec_id]['sec_questions'][qid][0]
                                    qdata_reformed[sec_id]['sec_questions'][qid][0] = (correct_count * max_mark)/len(orig_ans_arr_mod)          
                    elif qtmpl == 4:
                        orig_ans_arr_mod = orig_ans_arr[lang_code][0]
                        # Temporary check to ensure compliance
                        if not isinstance(user_input['ans_arr'], list):
                            return {'status': False, 'message': "qtmpl 4 should be array"}
                        
                        user_input_ans = float(user_input['ans_arr'][0])
                        if not(float(orig_ans_arr_mod[0]) <= user_input_ans <= float(orig_ans_arr_mod[1])):
                            all_correct = False
                    elif qtmpl == 5:
                        orig_ans_arr_mod = orig_ans_arr[lang_code][0]
                        # Temporary check to ensure compliance
                        if not isinstance(user_input['ans_arr'], list):
                            return {'status': False, 'message': "qtmpl 5 should be array"}
                        
                        user_input_ans = str(user_input['ans_arr'][0])
                        if user_input_ans != orig_ans_arr_mod[0]:
                            all_correct = False
                    if all_correct:
                        insight[sec_id]['correct'] += 1
                        insight[sec_id]['marks_scored'] += qdata_reformed[sec_id]['sec_questions'][qid][0]
                        insight[sec_id]['user_input'][qid] = [1, orig_ans_arr_mod, user_input['ans_arr'], lang_code, user_input['ques_timer'], user_input['q_state']]
                    else:
                        insight[sec_id]['wrong'] += 1
                        insight[sec_id]['marks_scored'] -= qdata_reformed[sec_id]['sec_questions'][qid][1]
                        insight[sec_id]['user_input'][qid] = [0, orig_ans_arr_mod, user_input['ans_arr'], lang_code, user_input['ques_timer'], user_input['q_state']]

                else:
                    # Getting the original answer or answers of a question according to question template
                    orig_ans_arr_mod = []
                    if qtmpl in [1, 3]:
                        orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr[lang_code][0]) if val]
                    elif qtmpl == 2:
                        orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr[lang_code][0]) if val]
                    elif qtmpl == 4:
                        orig_ans_arr_mod = orig_ans_arr[lang_code][0]
                    elif qtmpl == 5:
                        orig_ans_arr_mod = orig_ans_arr[lang_code][0]

                    if user_input['q_state'] == 1:
                        insight[sec_id]['solve_later'] += 1
                    elif user_input['q_state'] == 0:
                        insight[sec_id]['not_answered'] += 1

                    insight[sec_id]['user_input'][qid] = [None, orig_ans_arr_mod, None, lang_code, user_input['ques_timer'], user_input['q_state']]

                insight[sec_id]['time_taken'] += user_input['ques_timer']           # Aggregating time taken in current section

        total_visited_que_in_sec = insight[sec_id]['not_answered'] + insight[sec_id]['solve_later'] + insight[sec_id]['correct'] + insight[sec_id]['wrong']
        '''
        Here we checking the below condition because when any user submits the test that is supported the "optional question in section" feature,
        In that case total_visited_que_in_sec could be greater than total_questions_in_sec.
        But always for normal tests, total_questions_in_sec will be greater than total_visited_que_in_sec.
        '''
        if total_questions_in_sec >= total_visited_que_in_sec:
            insight[sec_id]['not_visited'] = total_questions_in_sec - total_visited_que_in_sec

        marks_scored_total += insight[sec_id]['marks_scored']
        visited_questions_count += total_visited_que_in_sec
    ##########################

    ##########################
    '''
    Tasks:
        1. Delete active test token from eg_test_token
        2. Update the test submitted count in eg_test_meta
        3. Submit report in eg_user_report
        4. If test is not free to attempt, increment the column "l5_nonfree_tests_attempted" count in table "eg_user_id_package_map"
            This will allow to keep the quota of user up-to-date, for feature: "ft_allow_package_l5_test_limit"
    '''
    insight = escape.json_encode(insight)
    async with connection.transaction():
        q = "DELETE FROM eg_%s_test_session WHERE user_id=$1 AND test_id=$2;" % eg_hosttable_prefix
        await connection.execute(q, user_id, test_id)
        q = "UPDATE eg_test_meta SET test_submitted_count = test_submitted_count + 1 WHERE ID=$1;"
        await connection.execute(q, test_id)
        q = '''
            INSERT INTO eg_%s_user_report
                (user_id, test_id, report_insight, marks_scored, time_taken, default_language, date_submitted, visited_questions_count)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING ID, date_submitted;
            ''' % eg_hosttable_prefix
        res = await connection.fetchrow(q, user_id, test_id, insight, marks_scored_total, submitted_data['test_time'], default_language, date_created, visited_questions_count)
        # The significance of variable "date_submitted" is to keep it value same in "eg_user_report" and "eg_ranker" when it finds entry in both
        report_id, date_submitted = res['id'], res['date_submitted']
        #######################################################################
        # TASK 4
        test_free = await connection.fetchval("SELECT test_free FROM eg_test_meta WHERE ID=$1;", test_id)
        if not test_free:
            q = '''
                UPDATE eg_%s_user_id_package_map SET l5_nonfree_tests_attempted = l5_nonfree_tests_attempted + 1
                WHERE ID IN (
                    SELECT UIPM.ID
                    FROM eg_%s_user_id_package_map AS UIPM
                    INNER JOIN eg_%s_payment_transactions AS PT ON PT.ID = UIPM.transaction_id
                    INNER JOIN eg_l3_id_package_map AS L3PM ON L3PM.package_id = UIPM.package_id
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3PM.l3_id
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    WHERE UIPM.user_id=$1 AND L5.ID = $2
                    ORDER BY PT.date_created DESC
                    LIMIT 1
                );
                ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix)
            await connection.execute(q, user_id, test_id)
        #######################################################################


    ##########################
    '''
    >> Updating eg_ranker to later help in rank calculation.
    Here we have 2 options to consider the score of a test for a user:
        1. Best score
        2. Latest score
    We are going by the 2nd because a user wants to evaluate himself on the current given version of a test.
    Also this will make the AIR more dynamic, because even a 1 time topper if scores badly for that test will reduce his rank.
    '''
    # Update the eg_ranker if the current test is best than the previous best of same test
    
    async with connection.transaction():
        # First check if it requires update
        q = "SELECT marks_scored FROM eg_%s_ranker WHERE user_id=$1 AND test_id=$2;" % eg_hosttable_prefix
        res = await connection.fetchval(q, user_id, test_id)
        if res is None:
            # This means it is the first time this user has given the test
            q = "INSERT INTO eg_%s_ranker (user_id, test_id, report_id, marks_scored, time_taken, date_submitted) VALUES($1, $2, $3, $4, $5, $6);" % eg_hosttable_prefix
            await connection.execute(q, user_id, test_id, report_id, marks_scored_total, submitted_data['test_time'], date_submitted)
        else:
            q = "UPDATE eg_%s_ranker SET report_id=$1, marks_scored=$2, time_taken=$3, date_submitted=$4 WHERE user_id=$5 AND test_id=$6;" % eg_hosttable_prefix
            await connection.execute(q, report_id, marks_scored_total, submitted_data['test_time'], date_submitted, user_id, test_id)
        
        q = "SELECT origin_wl_id FROM eg_test_meta WHERE ID = $1;"
        test_owner = await connection.fetchval(q, test_id)

        if test_owner == int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
            q = "SELECT user_name FROM eg_%s_users WHERE ID = $1;" % eg_hosttable_prefix
            user_name = await connection.fetchval(q, user_id)
            
            q = '''
                INSERT INTO eg_whitelabel_client_user_global_ranking
                (user_id, test_id, user_name, report_id, marks_scored, time_taken, date_submitted, origin_wl_id)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                ON CONFLICT (user_id, test_id, origin_wl_id)
                DO UPDATE  SET user_name = $3, report_id = $4, marks_scored = $5, time_taken = $6, date_submitted = $7;
                '''
            await connection.execute(q, user_id, test_id, user_name, report_id, marks_scored_total, submitted_data['test_time'], date_submitted, eg_hosttable_prefix)
    ##########################
    return {'status': True, 'report_id': report_id}

# Updating transactions and revenue earning in  'all_wl_client_payment_transactions' table.
async def updateTransactioAndRevenueEarning(pool, eg_hosttable_prefix, transaction_id, gateway_type, amount, extra_order_data=None, ts_package_id=None, initiated_client_earning=None, amount_received_in_inr=None):
    is_settled = None
    settlement_date = None
    packages_price = {}

    if eg_hosttable_prefix == int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')) and float(amount) <= 0:
        return
    # 1. Handle Apple settlement logic
    if gateway_type == 'apple':
        is_settled = False
        async with pool.acquire() as connection:
            q = "SELECT settlement_date FROM eg_%s_payment_transactions WHERE ID = $1;" % eg_hosttable_prefix
            settlement_date = await connection.fetchval(q, transaction_id)
        if settlement_date:
            settlement_date_data = escape.json_decode(settlement_date)
            is_settled = all(k in settlement_date_data for k in ['eg', 'cl'])
    # 2. Decode extra order data
    if extra_order_data:
        packages_price = escape.json_decode(extra_order_data).get('packages_price', {})
    else:
        packages_price = {'ts': amount}
    # 3. Fetch revenue relationship config
    async with pool.acquire() as connection:
        q = '''
            SELECT ID, revenue_relationship_model_code, revenue_relationship_breakdown
            FROM eg_affiliate_client_revenue_relationship
            WHERE origin_wl_id = $1 and currently_active IS TRUE;
            '''
        db_result = await connection.fetchrow(q, eg_hosttable_prefix)
        revenue_relationship_model_code = db_result['revenue_relationship_model_code'] if db_result else None 
        # 4. Calculate Earnings
        unaccounted_sales, client_earning, edugorilla_earning_without_gst = None, None, None
        sales_amount = amount
        if revenue_relationship_model_code is None:
            edugorilla_earning_without_gst = 0
            client_earning = initiated_client_earning
        else:
            # 5. Determine pack_type and validity
            pack_type, validity = getenv('VIDEO_COURSE_PACK_TYPE'), '365'
            if ts_package_id:
                q = '''
                    SELECT pack_type AS ts_package_type, validity
                    FROM eg_exam_packages
                    WHERE ID = $1;
                '''
                ts_package_detail = await connection.fetchrow(q, ts_package_id)
                if ts_package_detail:
                    pack_type, validity = ts_package_detail['ts_package_type'], ts_package_detail['validity']

            revenue_relationship_breakdown = escape.json_decode(db_result['revenue_relationship_breakdown'])
            if gateway_type == 'razor':
                payment_gateway_charge = 0.02 * sales_amount
            elif gateway_type == 'stripe':
                payment_gateway_charge = 0.05074 * sales_amount if amount_received_in_inr else 0.0354 * sales_amount
            elif gateway_type == 'apple':
                payment_gateway_charge = float(getenv('APPLE_GATEWAY_CHARGE_PERCENTAGE')) * sales_amount
            elif gateway_type == '-':
                payment_gateway_charge = 0
            else:
                return
            if initiated_client_earning:
                client_revenue_released_by_edugorilla = initiated_client_earning
            else:
                if revenue_relationship_model_code == 1:
                    if pack_type not in revenue_relationship_breakdown:
                        unaccounted_sales = sales_amount
                    else:
                        if validity not in revenue_relationship_breakdown[pack_type]:
                            unaccounted_sales = sales_amount
                        else:
                            curr_pack_base_price = revenue_relationship_breakdown[pack_type][validity]
                            client_revenue_released_by_edugorilla = max(0, sales_amount - payment_gateway_charge - curr_pack_base_price)
                elif revenue_relationship_model_code == 2 and revenue_relationship_breakdown:
                    client_revenue_released_by_edugorilla = (sales_amount - payment_gateway_charge) * revenue_relationship_breakdown * 0.01
                else:
                    return
            if unaccounted_sales is None:
                client_revenue_released_by_edugorilla = round(float(client_revenue_released_by_edugorilla), 2)
                dynamic_settlement_charge = round(client_revenue_released_by_edugorilla * 0.00295, 2)
                client_earning = round(client_revenue_released_by_edugorilla - dynamic_settlement_charge, 2)
                edugorilla_earning = sales_amount - payment_gateway_charge - client_revenue_released_by_edugorilla
                edugorilla_earning_without_gst = round(edugorilla_earning / 1.18, 2)
        # 6. Insert transaction data in 'all_wl_client_payment_transactions'
        transaction_data = [transaction_id, eg_hosttable_prefix, amount, packages_price.get('ts'), packages_price.get('pi'), packages_price.get('book'), packages_price.get('vdco'), packages_price.get('ebco'), packages_price.get('lcco'), packages_price.get('erpsf'), is_settled, client_earning, edugorilla_earning_without_gst, unaccounted_sales]

        async with connection.transaction():
            q = '''
                INSERT INTO all_wl_client_payment_transactions(
                    local_primary_key, origin_wl_id, sale_amount, ts_amount,
                    pi_amount, book_amount, vdco_amount, ebco_amount, lcco_amount,
                    erpsf_amount, is_settled, client_earning, edugorilla_earning, unaccounted_sales
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14);
            '''
            await connection.execute(q, *transaction_data)