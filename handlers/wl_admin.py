import os, re, sys, subprocess, time, base64
import random, math, hmac, hashlib, jwt
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from uuid import uuid4
from collections import OrderedDict

import aiohttp, asyncio
from dateutil import tz, parser
from tornado.web import HTTPError, escape
from tornado.ioloop import IOLoop
from bs4 import BeautifulSoup

from settings import (broadcastUpdate, getDropboxAppsBasePaths, initializeWhiteLabelClientConfig,
                      privilegeClientL1L2L3L4Creation, replaceImage, getCurrentTime,
                      replaceSupSub, saveFileUsingFileHandle, saveImageFileUsingFileHandle, deleteImageFileUsingIdFilename,
                      seo_transform, updateNewL3packageMap, getDeviceIdsUsingXDAHeaders,
                      updatePackInfo, sendMailNotification, lazyUpdateClientJSONFiles, getDateUnitUsingDaysgap, 
                      externalServices, sanitizePhoneNo, requestHandlerErrorLogging, getWhitelabelClientMediaLocation, getTopicTagIdsWhichMustHasPassage, getSmsTemplates, sendSMS,
                      getSupportedCustomFieldsInUserSignUp, createMenuJson, getCurrencyDetailsByCurrencyId, getDropboxTempLink, getDefaultUsers)

from .api import (L2Details, awaitPaymentSuccess, razorPayPrePayment, getStudentPackagePurchaseDetails,
                  genPaySuccessAttrs, verifyrazorPayPostPayment, zeroAmountPrePayment, getTestsReportDetailsWithCollegeAssoc, getTestIdsBetweenDateWithCollegeAssoc,
                  fetchQuestionsByQuestionsTopicId, awaitCouponGroupPaymentSuccess, getExamsCalendarEventTypeDefinition)
from .base import BaseHandler, privdomainauthenticated, userAccessByRole
from .sso_utils import allotActivationKeyFunc, allotActivationKeyWithoutNetworkCall
from .services.firebase_cloud_messaging import FCMManager
from tornado.ioloop import IOLoop
import urllib.parse
from collections import OrderedDict

##################################################################################################################

WEBSITE_CUSTOMIZATION_META_KEYS = {
    'homepage': {
        # usm_so        : User Metric Show Original,
        # usm_cceg      : User Metric Current Count EduGorilla
        # show_actv_key : Show Activation Key
        'meta': ('homepage_title'),
        'masthead': ('background', 'usm_so', 'usm_cceg', 'show_actv_key', 'show_banner'),
        'card_slider_banner': ('title', 'descr'),
        'file_meta_keys': ('img'),
        'custom_header': ('header_background_color', 'footer_background_color')
    }
}

'''
Following are the Setting meta keys which are getting used in various services:
1. site_info:
    card_7:
        sms_cred_and_templates : It stores SMS service details 
        DS: {
            "gateway_credentials": {
                "agent_code": 1,
                "access_key": "ck2ljhe5m9bj8ujv000237qof",
                "sender_id": "EDUGOR"
            },
            "sms_template_ids":{
                "1":"1707161199947851246",
                "2":"1707161200136619897",
                "3":"1707161175636451772"
            }
        })
'''

SETTINGS_META_KEYS = {
    'site_info': {
        'card_1': ('name_brand', 'name_registered', 'contact_no', 'contact_email', 'logo_header', 'logo_footer', 'logo_favicon', 'header_logo_redirect_url', 'show_whatsapp_contact'),
        'card_2': ('url_about_us', 'url_contact_us', 'url_disclaimer', 'url_terms_and_conditions', 'url_privacy_policy', 'url_refund_policy', 'url_blog', 'url_advertise_with_us', 'android_main_app_url', 'url_sitemap', 'url_facebook', 'url_twitter', 'url_youtube', 'url_linkedin', 'url_instagram', 'url_telegram', 'ios_main_app_url'),
        'card_3': ('bank_ac_holder_name', 'bank_ac_no', 'bank_ifsc', 'bank_name'),
        'card_4': ('seo_google_analytics_id', 'seo_facebook_pixel_id', 'seo_gtm_code'),
        'card_6': ('notif_email', 'notif_delivery_agent'),
        'card_7': ('sms_cred_and_templates',),
        'file_meta_keys': ('logo_header', 'logo_footer', 'logo_favicon'),
        'payu_exclusive': ('payu_merchant_key', 'payu_salt')
    },
    'social_login_sso': {
        'card_1': ('social_login_fb_app_id', 'social_login_fb_secret', 'social_login_fb_version', 'social_login_google_cl_id'),
    }
}

##################################################################################################################

class ImportFromDoc(BaseHandler):
    '''
    Below code is responsible to:
        1. Rendor Client's Import Status Page in wl_admin
        2. Generate JSON of Client's Imports Details
    '''
    @userAccessByRole
    async def get(self):
        '''
        Below code is responsible to:
            1. Rendor Import From Docx Page in wl_admin (If action is None)
            2. Generate JSON of Client's Imports Details (If action is not None)
        '''
        action = self.get_argument('action', None)
        if action is None:
            self.render("wl_admin/content/import_from_doc.html", rdata=self.eg_hosttable_meta)
        elif action == "get_import_list":
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT id, import_type, import_status, msg, import_date, L5_id FROM eg_all_imports WHERE origin_wl_id=$1 ORDER BY ID DESC;"
                imports = await connection.fetch(q , (self.eg_hosttable_prefix))
            all_imports = []
            import_status_arr = {
                0: "Pending",
                1: "Processing",
                2: "Completed",
                3: "Failed"
            }
            for record in imports:
                temp_dict = dict()
                msg = str(record['msg'])
                import_status_code = int(record['import_status'])
                import_status = import_status_arr[import_status_code]
                import_id = int(record['id'])
                import_date_utc = record['import_date']
                import_date = str(import_date_utc.date())
                import_prefix = int(int(import_date.replace("-" , "")) / 9)
                temp_dict['id'] = str( import_prefix ) + str( import_id )
                temp_dict['import_type'] = str(record['import_type'])
                temp_dict['import_status'] = import_status
                temp_dict['import_date'] = str(import_date_utc)
                temp_dict['msg'] = "" if msg == "None" else msg
                if record['l5_id'] is not None:
                    temp_dict['test_url'] = "/testapp/%s?render=test_mode" %(record['l5_id'])
                all_imports.append(temp_dict)
 
            response = {
                "all_imports": all_imports,
                "upload_max_file_size": 51200 if self.eg_hosttable_prefix in [3059] else float(os.getenv("UPLOAD_MAX_FILE_SIZE"))
            }
            return self.write_api_response(response)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action', None)
        if action == "update_import_status":
            '''
            API Handler to Update Import Status.   
                import_id       :  stores the unique import id.
                import_status   :  stores the import status in numeric format.
            '''         
            import_id = int(self.get_argument('import_id'))
            import_status = int(self.get_argument('import_status'))
            import_msg = self.get_argument('import_msg', '')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_all_imports SET import_status = $1, msg = $2 WHERE ID = $3;"
                    await connection.execute(q, import_status, import_msg, import_id)
            self.write_api_response(1)
        elif action == "update_l5_id":
            '''
            API Handler to Update Import Status.   
                import_id       :  stores the unique import id.
                L5_id           :  stores the L5 ID.
            '''         
            import_id = int(self.get_argument('import_id'))
            L5_id = int(self.get_argument('L5_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_all_imports SET L5_id = $1 WHERE ID = $2;"
                    await connection.execute(q, L5_id, import_id)
            self.write_api_response(1)
        elif action == "submit_docx_or_csv_to_import":
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_all_imports WHERE import_status = ANY($1::INT[]);"
                que_length = await connection.fetchval(q , [0,1])

            if que_length >= 100: # If check will be upadated the value of 'MAX_PLUGGABLE_IMPORT_PROCESSES' in upstream_broadcater.py file will also be updated. 
                return self.write_api_response("", False, "Server's task queue is full.Please try again later.")

            L0_id               = self.get_body_argument('L0')
            L1_id               = self.get_body_argument('L1')
            L2_id               = self.get_body_argument('L2')
            L3_id               = self.get_body_argument('L3')
            L4_id               = self.get_body_argument('L4')
            test_name           = self.get_body_argument('test_name')
            section_name        = self.get_body_arguments('section_name')
            duration            = self.get_body_argument('duration')
            lang_supported      = self.get_body_argument('lang_supported')
            origin_source       = self.get_body_argument('origin_source')
            base_api_url        = self.get_body_argument('base_api_url')
            uploadDocFile       = self.request.files['uploadDocFile']
            pos_marks_list = []
            neg_marks_list = []
            for sec_idx in range(len(section_name)):
                positiveMarks = self.get_body_arguments('positive_marks_%s' % str(sec_idx + 1))
                negativeMarks = self.get_body_arguments('negative_marks_%s' % str(sec_idx + 1))

                # Check that correct marks are provided
                try:
                    for marks in positiveMarks:
                        max_marks = float(marks)
                        if max_marks <= 0:
                            return self.write_api_response("", False, "+ve marks cannot be negative or zero!")
                    for marks in negativeMarks:
                        neg_marks = float(marks)
                        if neg_marks < 0:
                            return self.write_api_response("", False, "-ve marks cannot be negative!")
                except:
                    return self.write_api_response("", False, "Invalid marking provided!")

                pos_marks_list.append(positiveMarks)
                neg_marks_list.append(negativeMarks)

            finalFname_list, wrong_extension = list(), False
            for idx in range(len(uploadDocFile)):
                # In this loop we are checking if any of the uploaded files are not in docx format/extension.
                fname = uploadDocFile[idx]['filename']
                extn = os.path.splitext(fname)[1]
                if origin_source != "Docx" and extn == '.docx':
                    wrong_extension = True
                elif origin_source != "Csv" and extn =='.csv':
                    wrong_extension = True
            if wrong_extension:
                return self.write_api_response("", False, "Invalid File. Please select a Docx or Csv File!")
            else:
                origin_wl_id = self.eg_hosttable_prefix
                import_status = 0
                import_date = datetime.now(tz.gettz('Asia/Kolkata'))
                async with self.settings['pool'].acquire() as connection:
                    q = "INSERT INTO eg_all_imports (origin_wl_id, import_type, import_status, import_date) VALUES ($1, $2, $3, $4) RETURNING ID;"
                    import_id =  await connection.fetchval(q, origin_wl_id, origin_source, import_status, import_date)

                import_docx_folder_path = os.getenv("PLUGGABLE_IMPORT_QUEUE_PATH")
                docx_file_folder_path = import_docx_folder_path + "/%s/" % (str(import_id))

                if not os.path.exists(import_docx_folder_path):
                    os.mkdir(import_docx_folder_path)
                if not os.path.exists(docx_file_folder_path):
                    os.mkdir(docx_file_folder_path)

                for idx in range(len(uploadDocFile)):
                    # In this loop we are saving a file for each uploaded section data file.
                    uploadDocFileData = uploadDocFile[idx]['body']
                    finalFname = (await IOLoop.current().run_in_executor(None, uuid4)).hex + extn
                    # Get Final path for the doc file
                    docx_file_path = docx_file_folder_path + finalFname

                    with open(docx_file_path, 'wb') as fh:
                        fh.write(uploadDocFileData)

                    # Append final file name to the list we declared above.
                    finalFname_list.append(finalFname)

                testData = {
                        "L0_id" : L0_id,
                        "L1_id" : L1_id,
                        "L2_id" : L2_id,
                        "L3_id" : L3_id,
                        "L4_id" : L4_id,
                        "test_name" : test_name,
                        "section_name" : section_name,
                        "duration" : duration,
                        "lang_supported" : lang_supported,
                        "positiveMarks" : pos_marks_list,
                        "negativeMarks" : neg_marks_list,
                        "origin_source" : origin_source,
                        "docx_file_folder_path" : docx_file_folder_path,
                        "finalFname_list" : finalFname_list,
                        "base_api_url" : base_api_url,
                        "eg_hosttable_prefix" : origin_wl_id
                        }

                data = {
                    'import_id'     : import_id,
                    'testDataJson'  : escape.json_encode(testData),
                    'user_cookie'   : self.get_cookie("eg_user")
                    }

                # This url is used here to convert doc file in json  
                agent_url = 'http://localhost:%s/import_docx_process' % os.getenv('BROADCAST_AGENT_PORT')
                await externalServices(self.settings['log'], agent_url, data)
            self.write_api_response(1)

class PackagesView(BaseHandler):
    @userAccessByRole
    def get(self):
        return self.render("wl_admin/packages/view.html", rdata=self.eg_hosttable_meta)

class CreateOffers(BaseHandler):
    @userAccessByRole
    def get(self):
        return self.render("wl_admin/customize_website/offers.html", rdata=self.eg_hosttable_meta)


class AllotActivationKey(BaseHandler):
    @userAccessByRole
    def get(self):
        return self.render("wl_admin/coupons/allot_activation_key.html", rdata=self.eg_hosttable_meta)


class UpdateSiteInfo(BaseHandler):
    @userAccessByRole
    def get(self):
        self.render("wl_admin/settings/update_site_info.html", rdata=self.eg_hosttable_meta)


class OrderStatus(BaseHandler):
    @privdomainauthenticated
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            self.render("wl_admin/orders.html", rdata=self.eg_hosttable_meta)

        elif action == 'get_orders_data':
            # Collect purchasable items order data from eg_transacions_table.
            page_no = int(self.get_argument('page'))
            from_date = self.get_argument('from_date')
            to_date = self.get_argument('to_date')
            status_filter = self.get_argument('status_filter', None)
            max_items_per_page = 50
            offset = (page_no - 1) * max_items_per_page
            optional_q, optional_q_args = list(), list()

            if from_date:
                q = "PT.date_created >= $%s" % str(len(optional_q_args)+1)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = "PT.date_created <= $%s" % str(len(optional_q_args)+1)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)

            if status_filter == 'complete':
                # Only get orders which are marked as completed.
                # In below query we are checking for three possible conditions
                # 1. If book_id and pi_package_id both are available, then order_status_book and order_status_pi both should not be null i.e order processed for both
                # 2. If pi_package_id is available and book_id is NULL, then order_status_pi should not be NULL i.e only pi order recievd and procesed.
                # 3. If book_id is available and pi_package_id is NULL, then order_status_book should not be NULL i.e only book order recieved and processed.
                q = '''
                    ((PT.book_id IS NOT NULL AND PT.order_status_book IS NOT NULL AND PT.pi_package_id IS NOT NULL AND PT.order_status_pi) OR
                    (PT.book_id IS NULL AND PT.pi_package_id IS NOT NULL AND PT.order_status_pi) OR
                    (PT.book_id IS NOT NULL AND PT.order_status_book IS NOT NULL AND PT.pi_package_id IS NULL))
                    '''
            elif status_filter == 'pending':
                # Only get orders which are marked as pending.
                q = "((PT.book_id IS NOT NULL AND PT.order_status_book IS NULL) OR (PT.pi_package_id IS NOT NULL AND NOT PT.order_status_pi))"
            else:
                # Additional query so that only PI and book orders are retrieved and only test series purchases are excluded.
                q = "(PT.book_id IS NOT NULL OR PT.pi_package_id IS NOT NULL)"
            optional_q.append(q)

            optional_q = " AND ".join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT PT.ID, PT.txnid, PT.gateway_txnid, EBD.ID as book_id, PT.date_created::TEXT, EU.user_name, EU.user_email, EU.user_phone, EBD.book_title as book_title, L2.exam_name as l2_name, PIP.pi_sessions_count, PT.order_status_book, PT.order_status_pi, PT.extra_order_data, PT.order_status_book_history::TEXT, COUNT(1) OVER()
                    FROM eg_1_payment_transactions AS PT
                    INNER JOIN eg_1_users AS EU ON EU.ID = PT.user_id
                    LEFT JOIN eg_book_details AS EBD ON EBD.ID = PT.book_id
                    LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.ID = PT.pi_package_id
                    LEFT JOIN eg_exams AS L2 ON L2.ID = PIP.l2_id
                    %s
                    ORDER BY PT.date_created DESC LIMIT %s OFFSET %s;
                    ''' % (mod_optional_q, max_items_per_page, offset)
                db_result_order_data = await connection.fetch(q, *optional_q_args)

                # Get last updated date of Orders Status
                q = '''
                    SELECT MAX(ECSL.date_created)::TEXT FROM eg_cron_services_log AS ECSL
                    INNER JOIN eg_cron_services AS ECS ON ECS.ID = ECSL.cron_id
                    WHERE ECS.script_name = $1;
                    '''
                last_updated_date = await connection.fetchval(q, 'autoUpdateInvoiceToReproAPIAndUpdateOrderStatus.py')

            response_ds = dict()
            response_ds['paged_results'] = [[_['id'], _['user_name'], _['user_phone'], _['user_email'], _['date_created'], _['book_title'], _['l2_name'], _['order_status_book'], _['order_status_pi'], _['extra_order_data'], _['order_status_book_history'], _['book_id'], _['pi_sessions_count'], _['txnid'], _['gateway_txnid']] for _ in db_result_order_data]
            response_ds['page_count'] = math.ceil(db_result_order_data[0]['count'] / max_items_per_page) if db_result_order_data else 0
            response_ds['last_updated_date'] = last_updated_date
            self.write_api_response(response_ds)

    @privdomainauthenticated
    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        # for update PI_session_data
        if action == "update_pi_session_data" :
            # allowed keys which will update at db
            allowed_pi_session_info_keys = ['booking_date', 'booking_link', 'name', 'email']
            update_pi_data = escape.json_decode(self.request.body)
            payment_transactions_table_id = int(update_pi_data['payment_transactions_table_id'])
            pi_session_info = update_pi_data['pi_session_info']
            pi_session_count = int(update_pi_data['pi_session_count'])
            session_id = str(update_pi_data['session_id'])
            allowed_session_id = int(session_id)

            # convert local date to UTC
            naive_datetime = datetime.strptime(pi_session_info['booking_date'], "%Y-%m-%d %H:%M")
            UTC_OFFSET = tz.gettz('Asia/Kolkata').utcoffset(datetime.utcnow())
            result_utc_datetime = naive_datetime - UTC_OFFSET
            pi_session_info['booking_date'] = result_utc_datetime.strftime("%Y-%m-%d %H:%M:%S")

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT extra_order_data FROM eg_1_payment_transactions WHERE ID = $1;"
                db_result_extra_order_data = await connection.fetchval(q, payment_transactions_table_id)

            extra_order_data = escape.json_decode(db_result_extra_order_data) if db_result_extra_order_data else dict()

            if 'pi_session_info' not in extra_order_data:
                extra_order_data['pi_session_info'] = dict()

            if session_id not in extra_order_data['pi_session_info'] :
                # check if the previous session details are submitted or not  
                if allowed_session_id != 1 :
                    if str(allowed_session_id-1) not in extra_order_data['pi_session_info'] :
                        return self.write_api_response('',False, "Please fill the previous session info first!")

                extra_order_data['pi_session_info'][session_id] = dict()
                for key in pi_session_info:
                    if key not in allowed_pi_session_info_keys:
                        return self.write_api_response("", False, "Invalid PI info Keys")
                    extra_order_data['pi_session_info'][session_id][key] = pi_session_info[key]
                
                # If sessions count in pi_session_info key are equal to the total count of pi_sessions we update the order_status_pi
                order_status_pi = len(extra_order_data['pi_session_info']) == pi_session_count

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_1_payment_transactions SET extra_order_data = $2, order_status_pi = $3 WHERE ID = $1;"
                        updated = await connection.execute(q, payment_transactions_table_id, escape.json_encode(extra_order_data), order_status_pi)    
                    if updated :
                        return self.write_api_response(1)
                    else :
                        return self.write_api_response("", False, 'Something Went Wrong')
            else:
                return self.write_api_response("", False, 'PI Session Already Added')

        else:
            return self.write_api_response('', False, 'Invalid Request')

class CustomizeExtraPages(BaseHandler):
    def initialize(self):
        self.page_type_resource_name_mapping = {
            # The keys mentioned here ('about_us', 'contact_us', 'privacy_policy', 'terms_and_conditions', 'disclaimer') are the same keys that are passed from front-end for page types
            # The same key-name convention is also used while sending back the API response.
            'about_us': {
                'official_rurl': "/about_us",       # Official relative URL
                'meta_key': 'url_about_us',
                'html_file': 'about_us.html'
            },
            'contact_us': {
                'official_rurl': "/contact_us",     # Official relative URL
                'meta_key': 'url_contact_us',
                'html_file': 'contact_us.html'
            },
            'privacy_policy': {
                'official_rurl': "/privacy_policy",       # Official relative URL
                'meta_key': 'url_privacy_policy',
                'html_file': 'privacy_policy.html'
            },
            'terms_and_conditions': {
                'official_rurl': "/terms_and_conditions",     # Official relative URL
                'meta_key': 'url_terms_and_conditions',
                'html_file': 'terms_and_conditions.html'
            },
            'disclaimer': {
                'official_rurl': "/disclaimer",     # Official relative URL
                'meta_key': 'url_disclaimer',
                'html_file': 'disclaimer.html'
            }
        }

    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            self.render("wl_admin/customize_website/customize_extra_pages.html", rdata=self.eg_hosttable_meta)

        elif action == 'get_meta_values':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                    '''
                db_result = await connection.fetch(q, self.eg_hosttable_prefix, [_['meta_key'] for _ in self.page_type_resource_name_mapping.values()])

            db_result, response_ds = dict(db_result), dict()
            # Please make sure that the same key name convention is used while sending back the API response as definde in "page_type_resource_name_mapping".
            for page_type, resources in self.page_type_resource_name_mapping.items():
                if resources['meta_key'] in db_result:
                    response_ds[page_type] = {
                        'official_rurl': resources['official_rurl'],
                        'current_url': db_result[resources['meta_key']]
                    }
            return self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        page_type = self.get_body_argument('page_type')
        page_data = self.get_body_argument('page_data')
        radio_button_value = self.get_body_argument('radio_button_value')

        if page_type not in self.page_type_resource_name_mapping:
            return self.write_api_response("", False, "Invalid page_type")

        if radio_button_value == 'html':
            # Update "page_url" variable with the official link, after saving the HTML file data
            html_directory = getWhitelabelClientMediaLocation('custom_html_pages', self.eg_hosttable_prefix)
            if not os.path.exists(html_directory):
                os.makedirs(html_directory)
            html_file_path = "%s/%s" % (html_directory, self.page_type_resource_name_mapping[page_type]['html_file'])
            page_url = self.page_type_resource_name_mapping[page_type]['official_rurl']
            with open(html_file_path, "w", encoding="utf-8") as f:
                f.write(page_data)
        elif radio_button_value == 'url':
            # Update "page_url" variable with the custom URL provided by the user
            page_url = page_data
        else:
            # Return invalid response for unknown page type
            return self.write_api_response("", False, "Invalid radio_button_value")

        # Update DB
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_whitelabel_client_meta(meta_value, meta_key, client_id)
                    VALUES($1, $2, $3)
                    ON CONFLICT(meta_key, client_id) DO UPDATE
                    SET meta_value = $1;
                    '''
                await connection.execute(q, page_url, self.page_type_resource_name_mapping[page_type]['meta_key'], self.eg_hosttable_prefix)
        # Broadcast update to app serverss
        await broadcastUpdate(self.settings['log'], self.eg_hosttable_prefix)
        # Return API response
        self.write_api_response(1)


class PackagesEditPrice(BaseHandler):
    @userAccessByRole
    def get(self):
        return self.render("wl_admin/packages/edit_price.html", rdata=self.eg_hosttable_meta)


##############################################################################################
# Classroom Assistance

class ClassroomAssistCreateUser(BaseHandler):
    @userAccessByRole
    def get(self):
        self.render("wl_admin/classroom_assist/create_user.html", rdata=self.eg_hosttable_meta)

class ClassroomAssistEditUser(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument("action",None)
        if action is None:
            return self.render("wl_admin/classroom_assist/edit_user.html", rdata=self.eg_hosttable_meta)

        if action == "student_ajax_search":
            keyword = self.get_argument('search_text')
            additional_users = await getDefaultUsers(self)
            response_ds = dict()
            async with self.settings['pool'].acquire() as connection:
                if keyword == 'admin':
                    where_condition = 'access_level != $1'
                    query_param = 9
                else:
                    where_condition = "(user_email = $1 OR user_phone = $1) "
                    query_param = keyword

                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_features
                    WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;
                    '''
                db_result_client_features = await connection.fetch(q, ['ft_allow_sub_admin_access', 'signup_form_fields', 'ft_allow_international_currency'], self.eg_hosttable_prefix)
                client_features = dict()
                if db_result_client_features:
                    client_features = {row['meta_key'] : row['meta_value'] for row in db_result_client_features}

                country_code_field = ''
                if 'ft_allow_international_currency' in client_features:
                    country_code_field = ', phone_country_code'
                q = '''
                    SELECT ID, user_name, user_email, user_phone, access_level::INT %s
                    FROM eg_%s_users
                    WHERE %s AND NOT user_email = ANY($2::TEXT[])
                    ORDER BY ID;
                    ''' % (country_code_field, self.eg_hosttable_prefix, where_condition)
                db_result_user_list = await connection.fetch(q, query_param, additional_users)
                if not db_result_user_list:
                    response_ds['user_details'] = []
                    return self.write_api_response(response_ds)

                if client_features.get('ft_allow_sub_admin_access'):
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_%s_users
                        WHERE access_level != 9 AND NOT user_email = ANY($1::TEXT[]);
                        ''' % self.eg_hosttable_prefix
                    sub_admin_count = await connection.fetchval(q, additional_users)
                    # Here we are adding 1 to the given sub_admin_role_count beacause one admin role is given to every client at the time of onboarding.
                    response_ds['sub_admin_access_role_remaining_count'] = int(client_features['ft_allow_sub_admin_access']) + 1 - sub_admin_count

                if client_features.get('signup_form_fields'):
                    response_ds['signup_form_fields'] = client_features['signup_form_fields']
                else:
                    q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                    signup_fields_keys_data = await connection.fetchval(q,'default_signup_form_fields')
                    response_ds['signup_form_fields'] = signup_fields_keys_data
                
                user_details, user_ids, user_meta = [], [], dict()
                for row in db_result_user_list:
                    user_details.append([row['id'], row['user_name'], row['user_email'], row['user_phone'], row['access_level'], row['phone_country_code'] if 'ft_allow_international_currency' in client_features else None])
                    user_ids.append(row['id'])

                q = '''
                    SELECT meta_key, meta_value, user_id
                    FROM eg_%s_usermeta
                    WHERE user_id =  ANY($1::INT[]) AND meta_key = ANY($2::TEXT[]);
                    ''' % self.eg_hosttable_prefix
                db_result_user_meta = await connection.fetch(q, user_ids, [_[0] for _ in escape.json_decode(response_ds['signup_form_fields'])])

                for row in db_result_user_meta:
                    if row['user_id'] not in user_meta:
                        user_meta[row['user_id']] = dict()
                    user_meta[row['user_id']][row['meta_key']] = row['meta_value']

            response_ds['user_details'] = user_details
            response_ds['user_meta'] = user_meta
            return self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        action = self.get_argument("action")

        if action == 'update_email_phone':
            user_id = int(self.get_body_argument('user_id'))
            user_email = self.get_body_argument('user_email')
            user_name = self.get_body_argument('user_name')
            user_phone = self.get_body_argument('user_phone')
            access_level = self.get_body_argument('access_level', None)
            country_code = self.get_body_argument('country_code', None)
            custom_fields = self.get_body_argument('custom_fields', None)
            update_type = 4  # Default email_id, phone_no and access level is updated
            events_dict = {
                1 : "Updated Email",
                2 : "Updated Phone no.",
                3 : "Updated Password",
                4 : "Updated Both Email_id and Phone no.",
                5 : "Updated Access Level"
            } 
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, user_email, user_phone, access_level
                    FROM eg_%s_users
                    WHERE (user_email = $1 OR user_phone = $2);
                    ''' % self.eg_hosttable_prefix
                db_result_user_details = await connection.fetch(q, user_email, user_phone)
                for details in db_result_user_details:
                    if details['id'] != user_id:
                        if details['user_email'] == user_email:
                            return self.write_api_response("", False, "Email is already used for another user!")
                        elif details['user_phone'] == user_phone:
                            return self.write_api_response("", False, "Phone no is already used for another user!")

                    else:
                        if access_level and int(access_level) not in [4, 7, 9, 10]:
                            return self.write_api_response("", False, "Access level is not valid")
                        if not access_level:
                            access_level = details['access_level']
                        # Default: email_id, phone_no and access level all are updated
                        if((details['user_email'] != user_email) and (details['user_phone'] != user_phone) and (details['access_level'] != access_level)):
                            update_type = 4
                        # Only email_id is updated
                        elif(details['user_email'] != user_email):
                            update_type = 1
                        # Only  Phone number is updated
                        elif(details['user_phone'] != user_phone):
                            update_type = 2
                        # Only  Access Level is updated
                        elif(details['access_level'] != access_level):
                            update_type = 5
                    if details['access_level'] == 9:
                        q = '''
                            SELECT meta_value
                            FROM eg_whitelabel_client_features
                            WHERE meta_key = $1 AND client_id = $2;
                            '''
                        sub_admin_access_role_count = await connection.fetchval(q, 'ft_allow_sub_admin_access', self.eg_hosttable_prefix)
                        additional_users = await getDefaultUsers(self)
                        q = '''
                            SELECT COUNT(1)
                            FROM eg_%s_users
                            WHERE access_level != 9 AND NOT user_email = ANY($1::TEXT[]);
                            ''' % self.eg_hosttable_prefix
                        sub_admin_count = await connection.fetchval(q, additional_users)
                        # Here we are adding 1 to the given sub_admin_role_count beacause one admin role is given to every client at the time of onboarding.
                        if sub_admin_access_role_count and int(sub_admin_access_role_count) - sub_admin_count + 1 <= 0:
                            access_level = details['access_level']

                query_ars = [user_email, user_phone, access_level, user_id, user_name]
                country_code_query = ''
                if country_code:
                    country_code_query = ', phone_country_code = $6'
                    query_ars.append(country_code if country_code != '91' else None)

                async with connection.transaction():
                    q = 'UPDATE eg_%s_users SET user_email = $1, user_phone = $2, access_level = $3, user_name = $5 %s WHERE ID = $4;' % (self.eg_hosttable_prefix, country_code_query)
                    await connection.execute(q, *query_ars)
                    
                    q = 'DELETE FROM eg_%s_login_session WHERE user_id = $1;' % self.eg_hosttable_prefix
                    await connection.execute(q, user_id)

                    if custom_fields:
                        custom_fields = escape.json_decode(custom_fields)
                        user_meta_data = [[user_id, key, custom_fields[key]] for key in custom_fields]
                        # Delete operation is performed as a unique constraint is not present in the table due to the fact that it is not possible to update the existing meta key for the user. So by deleting and inserting again, we are maintaining the uniqueness of the meta_key.
                        q = "DELETE FROM eg_%s_usermeta WHERE user_id = $1 AND meta_key = ANY($2::TEXT[]);" % self.eg_hosttable_prefix
                        await connection.execute(q, user_id, [meta[1] for meta in user_meta_data])
                        q = "INSERT INTO eg_%s_usermeta(user_id, meta_key, meta_value) VALUES ($1, $2, $3)" % self.eg_hosttable_prefix
                        await connection.executemany(q, user_meta_data)

                    if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                        q = 'INSERT INTO eg_generic_event_tracking(origin_wl_id, user_id, event_code, event_id, event_meta) VALUES($1, $2, $3, $4, $5);'
                        await connection.execute(q, self.eg_hosttable_prefix, self.current_user, 5, user_id, escape.json_encode({'action' : events_dict[update_type]}))
            return self.write_api_response(1)

        #If we want to reset password
        elif action == "reset_password":
            user_id = int(self.get_body_argument('user_id'))
            # Generate random password
            pwd_length = 8
            possible_characters = "abcdefghijklmnopqrstuvwxyz1234567890"
            random_character_list = [random.choice(possible_characters) for i in range(pwd_length)]
            password = "".join(random_character_list)
            hpassword = self.hash_password(password)      # Hash the password before updating in Database
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                verification_mode = "user_phone"
            else:
                verification_mode = "user_email"

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = 'SELECT %s FROM eg_%s_users WHERE ID = $1;' % (verification_mode, self.eg_hosttable_prefix)
                    user_data = await connection.fetchval(q, user_id)
                    if user_data is None:
                        return self.write_api_response("", False, "User doesn't exist.")

                    q = "UPDATE eg_%s_users SET user_pass = $1 WHERE ID = $2;" % self.eg_hosttable_prefix
                    await connection.execute(q, hpassword, user_id)

                    if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                        q = 'INSERT INTO eg_generic_event_tracking(origin_wl_id, user_id, event_code, event_id, event_meta) VALUES($1, $2, $3, $4, $5);'
                        await connection.execute(q, self.eg_hosttable_prefix, self.current_user, 5, user_id, escape.json_encode({'action' : "Updated Password"}))
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                msg_args_ds = {'password': password, 'name_brand': self.eg_hosttable_meta['name_brand'], "site_url": self.eg_hosttable_meta['fqdn']}
                await sendSMS(self.settings['pool'], user_data, m_type=2, eg_hosttable_prefix=self.eg_hosttable_prefix, msg_args_ds=msg_args_ds)
                message_sent_to = "Mobile Number"
            else:
                ds_userdetails = {
                    'user_id': user_id,
                    'user_password': password
                }
                await sendMailNotification(self.settings['pool'], self.eg_hosttable_prefix, "RESET_PASSWORD", "USER", ds_userdetails)
                message_sent_to = "Email ID"
            self.settings['log'].info(" >> Password Sent to registered %s." % message_sent_to)
            return self.write_api_response("", True, message_sent_to)


class ClassroomAssistGroups(BaseHandler):
    @userAccessByRole
    def get(self):
        self.render("wl_admin/classroom_assist/groups.html", rdata=self.eg_hosttable_meta)

##############################################################################################

class RevenueAnalytics(BaseHandler):
    @userAccessByRole
    def get(self):
        self.render("wl_admin/analytics/revenue.html", rdata=self.eg_hosttable_meta)


class PiPackages(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            self.render("wl_admin/packages/pi_packages.html", rdata=self.eg_hosttable_meta)

        elif action == 'view_pi_packages':
            page = int(self.get_argument('page', 1))
            search_l2_name = self.get_argument('search_l2_name', None)
            max_items_per_page = 50
            offset = (page - 1) * max_items_per_page
            optional_q, optional_q_args = list(), list()

            if search_l2_name:
                q = "EE.exam_name ILIKE $%s" % str(len(optional_q) + 1)
                keyword = await self.sanitize_input(search_l2_name)
                keyword = '%' + keyword + '%'
                optional_q.append(q); optional_q_args.append(keyword)
            optional_q = "".join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT PIP.ID AS id, PIP.l2_id, PIP.pi_sessions_count, PIP.description, PIP.curr_price::FLOAT, PIP.active, EE.exam_name, PIP.orig_price::FLOAT, COUNT(1) OVER() AS pack_count
                    FROM eg_personal_interview_packages AS PIP
                    INNER JOIN eg_exams AS EE ON EE.ID = PIP.l2_id
                    %s
                    LIMIT %s OFFSET %s;
                    ''' % (mod_optional_q, max_items_per_page, offset)
                pi_packages_data = await connection.fetch(q, *optional_q_args)

            response_ds = dict()
            response_ds['paged_results'] = [[_['id'], _['exam_name'], _['l2_id'], _['pi_sessions_count'], _['description'], _['curr_price'], _['active'], _['orig_price']] for _ in pi_packages_data]
            response_ds['page_count'] = math.ceil(pi_packages_data[0]['pack_count']/max_items_per_page) if pi_packages_data else 0
            self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')

        if action == 'update_pi_price':
            # For updatin PI packages price and active status
            pack_id = int(self.get_body_argument('pack_id'))
            curr_price = float(self.get_body_argument('price'))
            active = int(self.get_body_argument('active'))
            original_price = float(self.get_body_argument('orig_price'))
            active = True if active else False
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_personal_interview_packages SET curr_price = $1, active = $2, orig_price=$3 WHERE ID = $4;"
                    await connection.execute(q, curr_price, active, original_price, pack_id)
            self.write_api_response(1)


async def createL3L4(connection, data, eg_hosttable_prefix, whitelabel_priviledge_client_id, current_user):
    '''
    As we are allowing clients to create L3, L4 ids at global level (which is a design flaw, but overcoming this would require lots of changes and we don't have time for that now)
    we should also mark the client who created that.

    Also the main idea is that:
        > When EduGorilla (WHITELABEL_PRIVILEDGE_CLIENT_ID) creates an exam it should appear in all.
        > But when a client creates his own, it should be limited to them only.
        > After creating the ID auto-add into the subscription list
    '''
    if data['l2_id'] is None:      # Checking l2 id value is available or not
        return False, "Invalid L2 Id.", None

    if data['level_val'] == 3:
        q = "SELECT ID FROM eg_sections WHERE exam_id = $1 AND section_name = $2 AND level = $3 AND origin_wl_id = ANY($4::int[]);"
        level_id = await connection.fetchval(q, data['l2_id'], data['level_name'], data['level_val'], [whitelabel_priviledge_client_id, eg_hosttable_prefix])
    elif data['level_val'] == 4:
        if data['l3_id'] is None:      # Checking l3 id value is available or not
            return False, 'L3 Id cannot be "None" for level 4 creation.', None
        q = "SELECT ID FROM eg_sections WHERE parent_id = $1 AND exam_id = $2 AND section_name = $3 AND level = $4 AND origin_wl_id = ANY($5::int[]);"
        level_id = await connection.fetchval(q, data['l3_id'], data['l2_id'], data['level_name'], data['level_val'], [whitelabel_priviledge_client_id, eg_hosttable_prefix])

    if level_id:
        return False, "Level name already exists ! Choose a different name.", level_id
    else:
        async with connection.transaction():
            '''
            Below code is responsible to:
                1. Create new L3/L4 for the client
                2. Subscribe the current client with newly created ID
                2. Update the "eg_l3_id_package_map" so that clicking on unlock brings the right package
                4. If a privilege client creates L3, L4, then do following things extra
                    • auto-subscribe all the clients with it
            '''
            if data['level_val'] == 3:
                question_tags = escape.json_encode(data['question_tags']) if 'question_tags' in data else ''
                l3_tag_id = int(data['l3_tag_id'])
                # Create new section for the client
                q = "INSERT INTO eg_sections(section_name, exam_id, popularity, level, origin_wl_id, user_id) VALUES($1, $2, $3, $4, $5, $6) RETURNING ID;"
                l3_id = await connection.fetchval(q, data['level_name'], data['l2_id'], 0, data['level_val'], eg_hosttable_prefix, current_user)
                # Auto subscribe current client with that ID
                q = "INSERT INTO eg_%s_section_subscription(ID, level) VALUES($1, 3);" % eg_hosttable_prefix
                await connection.execute(q, l3_id)
                q = '''
                    INSERT INTO eg_l3_tag_name_mapping(l3_id, question_tags, l3_tag_id)
                    VALUES($1, $2, $3)
                    ON CONFLICT(l3_id) DO UPDATE SET question_tags = $2, l3_tag_id = $3;
                    '''
                await connection.execute(q, l3_id, question_tags, l3_tag_id)
                # Update eg_l3_id_package_map
                await updateNewL3packageMap(connection, eg_hosttable_prefix, l3_id)
                # If privileged client created it, auto-subscribe all WL clients which have the parent of newly created l3_id
                if eg_hosttable_prefix == whitelabel_priviledge_client_id:
                    await privilegeClientL1L2L3L4Creation(connection, data['level_val'], l3_id, data['l2_id'])
                return True, "New level %s created successfully !" % data['level_val'], l3_id
            elif data['level_val'] == 4:
                # Create new section for the client
                q = "INSERT INTO eg_sections(section_name, exam_id, parent_id, popularity, level, origin_wl_id, user_id) VALUES($1, $2, $3, $4, $5, $6, $7) RETURNING ID;"
                l4_id = await connection.fetchval(q, data['level_name'], data['l2_id'], data['l3_id'], 0, data['level_val'], eg_hosttable_prefix, current_user)
                # Auto subscribe current client with that ID
                q = "INSERT INTO eg_%s_section_subscription(ID, level) VALUES($1, 4);" % eg_hosttable_prefix
                await connection.execute(q, l4_id)
                # If privileged client created it, auto-subscribe all WL clients which have the parent of newly created l4_id
                if eg_hosttable_prefix == whitelabel_priviledge_client_id:
                    await privilegeClientL1L2L3L4Creation(connection, data['level_val'], l4_id, data['l3_id'])
                
                return True, "New level %s created successfully !" % data['level_val'], l4_id
            else:
                return False, "Invalid level", None


class TaxonomyCreateL3L4(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            self.render("wl_admin/content/taxonomy_create_L3_L4.html", rdata=self.eg_hosttable_meta)

        elif action == "get_l3_tag_ids":
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT tag_name_1 AS l3_tag_name_in_eng, ID FROM eg_l3_tags;'
                l3_tags = await connection.fetch(q)
            response_ds = dict()
            response_ds['l3_tags'] = [[_['id'], _['l3_tag_name_in_eng']] for _ in l3_tags]
            return self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        data = escape.json_decode(self.request.body)
        async with self.settings['pool'].acquire() as connection:
            status, msg, _ = await createL3L4(connection, data, self.eg_hosttable_prefix, self.settings['whitelabel_priviledge_client_id'], self.current_user)
            return self.write_api_response("", status, msg)

    async def put(self):
        data = escape.json_decode(self.request.body)
        secret_key = data.get('secret_key', '')
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'duplicate_current_affairs_secret_key';"
            duplicate_current_affairs_secret_key = await connection.fetchval(q)
            if secret_key == duplicate_current_affairs_secret_key:
                status, msg, create_level_id = await createL3L4(connection, data, data['eg_hosttable_prefix'], data['whitelabel_priviledge_client_id'], data['user_id'])
                return self.write_api_response(create_level_id, status, msg)
            else:
                return self.write_api_response('', False, "Invalid Secret key")


class AddQuestion(BaseHandler):
    @userAccessByRole
    async def get(self):
        q_no = self.get_argument('q_no', None)
        if q_no is not None:
            # Cookie presence check
            if not self.get_cookie('qs_L5'):
                return self.write("<h1>Missing L5 value</h1>")
            if not self.get_cookie('qs_L5_Section'):
                return self.write("<h1>Missing L5 Section value</h1>")
            # Cookie Value Checks
            if not q_no.isnumeric():
                return self.write("<h1>Incorrect question number</h1>")
            if not self.get_cookie('qs_L5').isnumeric():
                return self.write("<h1>Incorrect L5_id</h1>")
            # operations team tally the question number with index that is shown in rendered interface
            # that index starts at 1. So accounting for that here
            q_no = int(q_no) - 1
        return self.render("wl_admin/content/add_question.html", q_no=q_no, rdata=self.eg_hosttable_meta)

    @userAccessByRole
    async def post(self):
        # Question level data
        max_marks = self.get_body_argument('max_marks')
        neg_marks = self.get_body_argument('neg_marks')
        passage = self.get_body_argument('passage')
        sol_passage = self.get_body_argument('sol_passage')
        qstring = self.get_body_argument('question')
        explanation = self.get_body_argument('explanation')
        L1 = self.get_body_argument('L1')
        L5 = self.get_body_argument('L5')
        L5_Section = self.get_body_argument('L5_Section')
        lang_code = self.get_body_argument('lang_code')
        q_no = self.get_body_argument('q_no', None)
        edit_next = self.get_body_argument('edit_next', None)
        duplicate_into_other = self.get_body_argument('duplicate_into_other', None)
        files = self.request.files.get('attachments')
        follows_previous = self.get_body_argument('follows_previous', None)
        qa_template = int(self.get_body_argument('qa_template'))
        qa_topic_id = self.get_body_argument('qa_topic_id', None)
        qa_difficulty_id = self.get_body_argument('qa_difficulty_id', None)
        update_question_list = self.get_body_argument('update_question_list', None)
        short_explanation = self.get_body_argument('short_explanation', None)
        if update_question_list is not None:
            update_question_list= escape.json_decode(update_question_list)

        '''
        "edit_delete_passage" and "edit_delete_explanation_passage" can be in following states:
            a. None     - No change to passage state
            b. 1        - Passage is edited
            c. 2        - Passage is deleted
        '''
        edit_delete_passage = self.get_body_argument('edit_delete_passage')
        edit_delete_explanation_passage = self.get_body_argument('edit_delete_explanation_passage')
        if not edit_delete_passage:
            # When edit_delete_passage is empty, we convert it into None, for logic consistency and preciseness
            edit_delete_passage = None
        if edit_delete_passage not in [None, '1', '2']:
            return self.write("<h1>Incorrect 'edit_delete_passage'</h1>")
        
        if not edit_delete_explanation_passage:
            # When edit_delete_explanation_passage is empty, we convert it into None, for logic consistency and preciseness
            edit_delete_explanation_passage = None
        if edit_delete_explanation_passage not in [None, '1', '2']:
            return self.write("<h1>Incorrect 'edit_delete_explanation_passage'</h1>")

        options = []
        q_answer_array = []
        '''
        1. 4 option                 :   Ans array = [[1, 0, 0, 0], ""]
        2. Multi-tick               :   Ans array = [[1, 1, 0, 0], ""]
        3. True False               :   Ans array = [[0, 0], ""]
        4. Subjective Numeric       :   Ans array = [[0, 10], ""]                   # [0, 10]  ~  [min, max]
        5. Subjective Non-Numeric   :   Ans array = [["hello"], ""]                 # Will become useful when we want to test againt a bunch of synonyms
        '''
        if qa_template == 1 or qa_template == 2:
            options = self.get_body_arguments('options')
            answer_input = self.get_body_arguments('answer')
            # answer reshaping
            q_answer_array = [0] * len(options)
            for x in answer_input:
                q_answer_array[int(x)] = 1
        elif qa_template == 3:
            options.append("True")
            options.append("False")
            q_answer_array = [0] * 2
            if self.get_body_argument('radios') == "1":
                q_answer_array[0] = 1
            elif self.get_body_argument('radios') == "0":
                q_answer_array[1] = 1
            else:
                return self.write("<h1>Incorrect Qtemplate_3 Input</h1>")
        elif qa_template == 4:
            try:
                min_ans = int(self.get_body_argument('min_ans'))
            except ValueError:
                try:
                    min_ans = float(self.get_body_argument('min_ans'))
                except ValueError:
                    return self.write("<h1>Incorrect Answer submission</h1>")
            try:
                max_ans = int(self.get_body_argument('max_ans'))
            except ValueError:
                try:
                    max_ans = float(self.get_body_argument('max_ans'))
                except ValueError:
                    return self.write("<h1>Incorrect Answer submission</h1>")
            q_answer_array.append(min_ans)
            q_answer_array.append(max_ans)
        elif qa_template == 5:
            q_answer_array.append(self.get_body_argument('ans'))
        # Determine question signature fate
        if follows_previous == "1": follows_previous = True
        else:                       follows_previous = False
        # Determine duplicate action fate
        if duplicate_into_other == "1": duplicate_into_other = True
        else:                           duplicate_into_other = False

        ########################################################
        # Basic checks and type conversions
        # Check for "L5"
        if not L5.isdigit():
            return self.write("<h1>Incorrect L5</h1>")
        L5 = int(L5)
        # Check for "q_no"
        if q_no is not None:
            if not q_no.isdigit():
                return self.write("<h1>Incorrect q_no</h1>")
            q_no = int(q_no)
        # Check for "qa_topic_id"
        if qa_topic_id is not None:
            if not qa_topic_id.isdigit():
                return self.write("<h1>Incorrect qa_topic_id</h1>")
            qa_topic_id = int(qa_topic_id)
            topic_tag_ids_which_must_has_passage = getTopicTagIdsWhichMustHasPassage()
            if qa_topic_id in topic_tag_ids_which_must_has_passage:
                if not passage:
                    return self.write("<h1>This Topic Tag must has Passage, Try again with Passage for this Topic Tag or change the Topic Tag</h1>")
        # Check for "lang_code"
        if not lang_code.isdigit():
            return self.write("<h1>Incorrect language code</h1>")
        ########################################################

        try:
            # This conversion should be the same as followed in util/autoUpdateSectData.py
            max_marks = round(float(max_marks), int(os.getenv('MARKS_MAX_DECIMAL_PLACES')))
            if max_marks.is_integer():
                max_marks = int(max_marks)
            neg_marks = round(float(neg_marks), int(os.getenv('MARKS_MAX_DECIMAL_PLACES')))
            if neg_marks.is_integer():
                neg_marks = int(neg_marks)
        except:
            return self.write("<h1>Incorrect Question Marking QuestionSubmit()</h1>")
        
        def convertBase64ImageIntoImageFileOfImageTag(html_string):
            soup = BeautifulSoup(html_string, "html.parser")
            for img in soup.find_all('img'):
                if img['src'].startswith("data:image/"):
                    dump_path = "%s/%s/qdump/%s" % (os.getenv("WHITELABEL_CLIENT_MEDIA_PATH"), self.eg_hosttable_prefix, getFileHash(L1))
                    if not os.path.exists(dump_path):
                        os.makedirs(dump_path)
                    ext = ".%s" % img['src'].split(';')[0].split('/')[1]
                    new_filename = getFileHash(img['src'] + ext)
                    new_path = "%s/%s" % (dump_path, new_filename)
                    image_data = base64.b64decode(img['src'].split(',')[1])
                    with open(new_path, "wb") as f:
                        f.write(image_data)
                    img['src'] = new_path
            return str(soup)

        def getFileHash(x):
            if isinstance(x, str):
                fname, ext = os.path.splitext(x)
                fname = sha256((fname+fname[::-1]).encode()).hexdigest()[:32]
                ext = ext.lower()
                return fname+ext
            raise IndexError

        qstring = convertBase64ImageIntoImageFileOfImageTag(qstring)
        passage = convertBase64ImageIntoImageFileOfImageTag(passage)
        qstring = convertBase64ImageIntoImageFileOfImageTag(qstring)
        options = [convertBase64ImageIntoImageFileOfImageTag(opt) for opt in options]
        explanation = convertBase64ImageIntoImageFileOfImageTag(explanation)
        sol_passage = convertBase64ImageIntoImageFileOfImageTag(sol_passage)
        if short_explanation:
            short_explanation = convertBase64ImageIntoImageFileOfImageTag(short_explanation)

        if files:
            dump_path = "%s/%s/qdump/%s" % (os.getenv("WHITELABEL_CLIENT_MEDIA_PATH"), self.eg_hosttable_prefix, getFileHash(L1))
            if not os.path.exists(dump_path):
                os.makedirs(dump_path)
            for filehandle in files:
                filename = filehandle['filename']
                fid, ext = uuid4().hex, os.path.splitext(filename)[1]
                new_filename = getFileHash(fid + ext)
                new_path = "%s/%s" % (dump_path, new_filename)
                with open(new_path, 'wb') as f:
                    f.write(filehandle['body'])
                self.settings['log'].info(" >> Saved new file at location: %s" % new_path)
                ############################
                passage = replaceImage(passage, filename, new_path)
                qstring = replaceImage(qstring, filename, new_path)
                options = [replaceImage(opt, filename, new_path) for opt in options]
                explanation = replaceImage(explanation, filename, new_path)
                sol_passage = replaceImage(sol_passage, filename, new_path)
                if short_explanation:
                    short_explanation = replaceImage(short_explanation, filename, new_path)
                ############################

        # General superscript / subscript replacements
        passage = replaceSupSub(passage)
        qstring = replaceSupSub(qstring)
        options = [replaceSupSub(opt) for opt in options]
        explanation = replaceSupSub(explanation)
        sol_passage = replaceSupSub(sol_passage)
        if short_explanation:
            short_explanation = replaceSupSub(short_explanation)

        if L5 and L5_Section and qstring and q_answer_array:
            try:
                if update_question_list and len(update_question_list):
                    update_question_l5_id_list = list(map(int, update_question_list.keys()))
                    async with self.settings['pool'].acquire() as connection:
                        q = 'SELECT ID, qdata, sect_data FROM eg_tests WHERE ID = ANY($1::INT[]);'
                        db_result_l5_data = await connection.fetch(q, update_question_l5_id_list)
                    for l5_data in db_result_l5_data:
                        update_question_l5_id = l5_data['id']
                        update_question_l5_q_data = escape.json_decode(l5_data['qdata'])
                        update_question_l5_sect_data = escape.json_decode(l5_data['sect_data'])
                        for update_question_l5_sec_node in update_question_l5_q_data['sec_details']:
                            update_question_l5_sec_id = update_question_l5_sec_node['sec_id']
                            if update_question_l5_sec_id in update_question_list[str(update_question_l5_id)]:
                                for update_question_l5_que_index, update_question_l5_que_node in enumerate(update_question_l5_sec_node['sec_questions']):
                                    for update_question_l5_q_id, lang_id in update_question_list[str(update_question_l5_id)][update_question_l5_sec_id]:
                                        if update_question_l5_id == L5 and L5_Section == update_question_l5_sec_id and update_question_l5_que_index == q_no:
                                            resp = await addUpdateQuestion(self, L5, L5_Section, str(lang_id), follows_previous, edit_delete_passage, edit_delete_explanation_passage, duplicate_into_other, passage, qstring, options, q_answer_array, explanation, q_no, max_marks, neg_marks, qa_template, qa_topic_id, qa_difficulty_id, sol_passage, short_explanation)
                                        elif update_question_l5_q_id == update_question_l5_que_node['qid']:
                                            '''
                                            The below algorithm of follows_previous can be understood very easily using the following cases:
                                                I. update_question_l5_que_index == 0
                                                    "follows_previous" will be False because there is no question previously available.
                                                II. update_question_l5_que_index > 0
                                                    A. previous_que_group_code == current_que_group_code
                                                        "follows_previous" will be True because both questions are of the same group.
                                                    B. previous_que_group_code != current_que_group_code
                                                        "follows_previous" will be False because both questions arenot of the same group.
                                            '''
                                            follows_previous_for_duplicate_question = None
                                            if update_question_l5_que_index == 0:
                                                follows_previous_for_duplicate_question = False
                                            else:
                                                previous_que_group_code = update_question_l5_sec_node['sec_questions'][update_question_l5_que_index - 1]['order_sign'][1]
                                                current_que_group_code = update_question_l5_sec_node['sec_questions'][update_question_l5_que_index]['order_sign'][1]
                                                follows_previous_for_duplicate_question = previous_que_group_code == current_que_group_code

                                            async with self.settings['pool'].acquire() as connection:
                                                q = 'SELECT que_topic_id FROM eg_global_question_tag_mapping WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3;'
                                                update_question_l5_qa_topic_id = await connection.fetchval(q, update_question_l5_id, update_question_l5_sec_id, update_question_l5_q_id)

                                            curr_qd_id = update_question_l5_que_node['qd_id'] if 'qd_id' in update_question_l5_que_node else qa_difficulty_id
                                            curr_qa_template = update_question_l5_que_node['qtmpl'] if 'qtmpl' in update_question_l5_que_node else qa_template
                                            curr_que_pos_marks = update_question_l5_que_node['max_marks']
                                            curr_que_neg_marks = update_question_l5_que_node['neg_marks']

                                            resp = await addUpdateQuestion(self, update_question_l5_id, update_question_l5_sec_id, lang_code, follows_previous_for_duplicate_question, edit_delete_passage, edit_delete_explanation_passage, duplicate_into_other, passage, qstring, options, q_answer_array, explanation, update_question_l5_que_index, curr_que_pos_marks, curr_que_neg_marks, curr_qa_template, update_question_l5_qa_topic_id, curr_qd_id, sol_passage, short_explanation)
                else:
                    resp = await addUpdateQuestion(self, L5, L5_Section, lang_code, follows_previous, edit_delete_passage, edit_delete_explanation_passage, duplicate_into_other, passage, qstring, options, q_answer_array, explanation, q_no, max_marks, neg_marks, qa_template, qa_topic_id, qa_difficulty_id, sol_passage, short_explanation)

                if not resp[0]:
                    return self.write(resp[1])
            except Exception:
                # Write the exception in the common error file
                requestHandlerErrorLogging(self, sys.exc_info())
                return self.write("<h1>Something went wrong: Error Code - 121</h1>")
            if q_no is not None and edit_next == "1":
                return self.redirect("/wl_admin/content/add_question?q_no=%s" % str(q_no+2))
            return self.redirect("/wl_admin/content/add_question")
        else:
            return self.write("<h1>Incorrect submission</h1>")


async def addUpdateQuestion(self, L5_id, L5_Section, lang_code, follows_previous, edit_delete_passage, edit_delete_explanation_passage, duplicate_into_other, passage, qstring, options, q_answer_array, explanation, curr_q_no, max_marks, neg_marks, qa_template, qa_topic_id, qa_difficulty_id, explanation_passage, short_explanation):
    '''
    RESTRAINTS:
        1. "follows_previous"
            To prevent extra compution on server side, this option is neglected on question edit.
            Extra comoutation happens in following scenarios:
                a) Any update to current would lead to recomputation of the group numbers lying next
                   (this is dealt beautifully by the admin option: "edit_question_continuity_data")
    '''

    q = '''
        SELECT ET.qdata, ET.answer, ET.sect_data, ET.sol_passage, ETM.lang_supported, ETM.has_passage, ETM.has_sol_passage, ETM.total_question_count
        FROM eg_tests AS ET
        INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
        WHERE ET.ID = $1
        '''
    async with self.settings['pool'].acquire() as connection:
        async with connection.transaction():
            res = await connection.fetchrow(q, L5_id)

    ##########################
    qdata = escape.json_decode(res['qdata'])
    answer = escape.json_decode(res['answer'])
    sect_data = escape.json_decode(res['sect_data'])
    sol_passage = escape.json_decode(res['sol_passage']) if res['sol_passage'] else dict()
    lang_supported = escape.json_decode(res['lang_supported'])
    has_passage = res['has_passage']
    has_sol_passage = res['has_sol_passage']
    # We either take total_question_count from db or 0 is it is null in db, which implies that question is being added to newly created test.
    total_question_count = res['total_question_count'] if res['total_question_count'] else 0
    ##########################

    ##########################
    # max_marks & neg_marks check, as taken place is util/autoUpdateSectData.py
    if max_marks not in sect_data[L5_Section]['slug_pos'] or neg_marks not in sect_data[L5_Section]['slug_neg']:
        return (0, "<h1>Incorrect Question Marking addUpdateQuestion()</h1>")
    # Unknown language
    if lang_code not in lang_supported:
        return (0, "<h1>Invalid language</h1>")
    ##########################

    def getNewSolPassageId(sol_passage, sec_id):
        # Function to cretae a new sol_passage id in "sol_passage[section_id]" node and return its id
        # Convention is to create a sol_passage id that is 1 more than the max value of keys existing in "sol_passage[section_id]"
        # Also it important to make sure that the "new_sol_passage_id" key is always string
        new_sol_passage_id = None
        if sec_id not in sol_passage:
            sol_passage[sec_id] = dict()
            
        if sol_passage[sec_id].keys():
            # Below convention assumes that all "spid" (keys) are integer strings. Whenever this constraint is changed
            # please update the assumption below.
            existing_max_spid = max(map(lambda x: int(x), sol_passage[sec_id].keys()))
            new_sol_passage_id = str(existing_max_spid + 1)
        else:
            # We choose to return from 1 (as the sol_passage id of the first) and not 0 to keep the idea like we have for primary keys in database
            sol_passage[sec_id] = dict()
            new_sol_passage_id = '1'
        sol_passage[sec_id][new_sol_passage_id] = {lg:'' for lg in lang_supported}
        return new_sol_passage_id

    def getNewPassageId(section):
        # Function to cretae a new passage id in "section" node and return its id
        # Convention is to create a passage id that is 1 more than the max value of keys existing in "passages"
        # Also it important to make sure that the "new_passage_id" key is always string
        passages, new_passage_id = section.get('passages'), None
        if passages:
            # Below convention assumes that all "pid" (keys) are integer strings. Whenever this constraint is changed
            # please update the assumption below.
            existing_max_pid = max(map(lambda x: int(x), passages.keys()))
            new_passage_id = str(existing_max_pid+1)
        else:
            # We choose to return from 1 (as the passage id of the first) and not 0 to keep the idea like we have for primary keys in database
            new_passage_id = '1'
            section['passages'] = dict()
        section['passages'][new_passage_id] = {lg:'' for lg in lang_supported}
        return new_passage_id

    def appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, l5_id, section_id, q_id, qd_id, p_id):
        '''
        This function used to create the list for query execution to update the pid and qd_id.
        In this function when we create the child list which will be append into que_list_to_update_pid_in_tag_mapping, we convert the qd_id into int if qd_id isnot None.

        Args:
            que_list_to_update_pid_in_tag_mapping (list): This is the target list where we append the list that are generated in this function.
            l5_id (int): L5_id, that will append into que_list_to_update_pid_in_tag_mapping
            section_id (str): section_id, that will append into que_list_to_update_pid_in_tag_mapping
            q_id (str): Question id, that will append into que_list_to_update_pid_in_tag_mapping
            qd_id (str): Question difficulty id, that will append into que_list_to_update_pid_in_tag_mapping.
            p_id (str): Passage id, that will append into que_list_to_update_pid_in_tag_mapping
        '''
        qd_id = int(qd_id) if qd_id else qd_id
        que_list_to_update_pid_in_tag_mapping.append([l5_id, section_id, q_id, p_id, qd_id])

    que_list_to_update_pid_in_tag_mapping = list()
    for section in qdata['sec_details']:
        sec_id = section['sec_id']
        if sec_id == L5_Section:
            # Make sure that "follows_previous" identity is correct, i.e. when it is set to true, it conveys a genuine idea.
            # This check is important because its assumed so to reduce the complexity of the passage logic written below.
            if curr_q_no is None:
                # New question add case
                if len(section['sec_questions']) == 0:
                    follows_previous = False
            else:
                # Question edit case
                if curr_q_no == 0:
                    follows_previous = False

            if curr_q_no is not None:
                # When "curr_q_no" is not None, it implies that the question is getting edited
                if 0 <= curr_q_no < len(section['sec_questions']):
                    curr_que_node = section['sec_questions'][curr_q_no]

                    if self.eg_hosttable_prefix in [1, 2]:
                        # Check QC status of question.
                        async with self.settings['pool'].acquire() as connection:
                            q = '''
                                SELECT status
                                FROM eg_%s_question_quality_check_tracking
                                WHERE test_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_code = $4
                                ORDER BY qc_date DESC;
                                ''' % self.eg_hosttable_prefix
                            qc_status = await connection.fetchval(q, L5_id, L5_Section, curr_que_node['qid'], lang_code)
                            if qc_status and self.access_level > 7:
                                return (0, "<h1>This question is already marked as QC Passed.<br/>You should first fail the QC mentioning the issue with it then proceed to edit.</h1>")

                    curr_que_node['max_marks'] = max_marks
                    curr_que_node['neg_marks'] = neg_marks
                    curr_que_node['qtmpl'] = qa_template
                    curr_que_node['que'][lang_code]['q_string'] = qstring
                    curr_que_node['que'][lang_code]['q_option'] = options
                    if qa_difficulty_id is not None:
                        curr_que_node['qd_id'] = qa_difficulty_id

                    answer[sec_id][curr_que_node['qid']][lang_code] = [q_answer_array, explanation]
                    if short_explanation:
                        answer[sec_id][curr_que_node['qid']][lang_code].append({'sh_exp': short_explanation})

                    '''
                    The below algorithm of passage can be understood very easily using the following cases:
                         I. follows_previous == True
                                A. curr_group_code == prev_group_code
                                    During editing, current question which was following previous question is still following it.
                                    1) STEP 1: Update for "passage" & "pid" values
                                        3 subcase variations of variable "edit_delete_passage"
                                    2) STEP 2: Update for "sol_passage" & "spid" values
                                        3 subcase variations of variable "edit_delete_explanation_passage"
                                    3) STEP 3: Update "order_sign" values
                                        3 subcase variations of variable "edit_delete_passage"

                                B. curr_group_code != prev_group_code
                                    During editing, current question which wasn't following previous question is made to follow it
                                    1) STEP 1: Update for "passage" & "pid" values
                                        3 subcase variations of variable "edit_delete_passage"
                                    2) STEP 2: Update for "sol_passage" & "spid" values
                                        3 subcase variations of variable "edit_delete_explanation_passage"
                                    3) STEP 3: Update "order_sign" values
                                        3 subcase variations of variable "edit_delete_passage"

                        II. follows_previous == False
                                A. curr_group_code == prev_group_code
                                    During editing, current question which was following previous question is made to un-follow it
                                    1) STEP 1: Update for "passage" & "pid" values
                                        3 subcase variations of variable "edit_delete_passage"
                                    2) STEP 2: Update for "sol_passage" & "spid" values
                                        3 subcase variations of variable "edit_delete_explanation_passage"
                                    3) STEP 3: Update "order_sign" values
                                        3 subcase variations of variable "edit_delete_passage"

                                B. curr_group_code != prev_group_code
                                    During editing, current question which was not following previous question is still not following it
                                    1) STEP 1: Update for "passage" & "pid" values
                                        3 subcase variations of variable "edit_delete_passage"
                                    2) STEP 2: Update for "sol_passage" & "spid" values
                                        3 subcase variations of variable "edit_delete_explanation_passage"
                                    3) STEP 3: Update "order_sign" values
                                        3 subcase variations of variable "edit_delete_passage"
                    '''

                    # There shouldn't be any case when "curr_q_no == 0" and "follows_previous == True" becuase such a situation makes no sense.
                    # Even if the front-end sends such cases, they are explicitly dealt by making "follows_previous" to "False"

                    if follows_previous:
                        prev_que_node = section['sec_questions'][curr_q_no-1]
                        prev_group_code, prev_group_passage_id, prev_group_sol_passage_id = prev_que_node['order_sign'][1], prev_que_node.get('pid'), prev_que_node.get('spid')
                        curr_group_code, curr_group_passage_id, curr_group_sol_passage_id = curr_que_node['order_sign'][1], curr_que_node.get('pid'), curr_que_node.get('spid')

                        if curr_group_code == prev_group_code:
                            ''' During editing, current question which was following previous question is still following it '''

                            ################################################################
                            # STEP 1: Update for "passage" & "pid" values
                            if edit_delete_passage is None:
                                que_node = section['sec_questions'][curr_q_no]
                                appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))

                            elif edit_delete_passage == '1':
                                if curr_group_passage_id is None:
                                    # If passage didn't exist then we have to create a new passage and add to all the questions of this group.
                                    new_passage_id = getNewPassageId(section)

                                    # Update "passage" in section node (we don't need to worry about the existence of 'passage' key in section node as its taken care by "getNewPassageId()")
                                    section['passages'][new_passage_id][lang_code] = passage

                                    # Update "pid" in question node
                                    for que_node in reversed(section['sec_questions'][:curr_q_no]):
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        que_node['pid'] = new_passage_id
                                        appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        que_node['pid'] = new_passage_id
                                        appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))
                                else:
                                    # If passage already existed then we have to just edit it in the current language
                                    section['passages'][curr_group_passage_id][lang_code] = passage

                            elif edit_delete_passage == '2':
                                # Only if passage existed in current question we should proceed. Else there is no point of deletion.
                                if curr_group_passage_id:
                                    # Remove "pid" from question nodes of current group backwards
                                    for que_node in reversed(section['sec_questions'][:curr_q_no]):
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        if 'pid' in que_node:
                                            que_node.pop('pid')
                                        appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), None)
                                    # Remove "pid" from question nodes of current group ahead
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        if 'pid' in que_node:
                                            que_node.pop('pid')
                                        appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), None)
                                    # Remove passage data
                                    section['passages'].pop(curr_group_passage_id)
                            ################################################################
                            
                            ################################################################
                            # STEP 2: Update for "sol_passage" & "spid" values
                            if edit_delete_explanation_passage is None:
                                pass

                            elif edit_delete_explanation_passage == '1':
                                if curr_group_sol_passage_id is None:
                                    # If sol_passage didn't exist then we have to create a new sol_passage for current section and add to all the questions of this group.
                                    new_sol_passage_id = getNewSolPassageId(sol_passage, sec_id)

                                    # Update "sol_passage" in current section id (we don't need to worry about the existence of 'sol_passage[section_id]' key in section node as its taken care by "getNewSolPassageId()")
                                    sol_passage[sec_id][new_sol_passage_id][lang_code] = explanation_passage

                                    # Update "spid" in question node
                                    for que_node in reversed(section['sec_questions'][:curr_q_no]):
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        que_node['spid'] = new_sol_passage_id
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        que_node['spid'] = new_sol_passage_id
                                else:
                                    # If explanation passage already existed then we have to just edit it in the current language
                                    sol_passage[sec_id][curr_group_sol_passage_id][lang_code] = explanation_passage

                            elif edit_delete_explanation_passage == '2':
                                # Only if solution passage existed in current question we should proceed. Else there is no point of deletion.
                                if curr_group_sol_passage_id:
                                    # Remove "spid" from question nodes of current group backwards
                                    for que_node in reversed(section['sec_questions'][:curr_q_no]):
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        if 'spid' in que_node:
                                            que_node.pop('spid')
                                    # Remove "spid" from question nodes of current group ahead
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        if 'spid' in que_node:
                                            que_node.pop('spid')
                                    # Remove sol_passage data
                                    sol_passage[sec_id].pop(curr_group_sol_passage_id)
                            ################################################################

                            ################################################################
                            # STEP 3: Update group code values (no change in group codes)
                            pass
                            ################################################################

                        else:
                            ''' During editing, current question which wasn't following previous question is made to follow it '''

                            ################################################################
                            # STEP 1: Update for "passage" & "pid" values
                            if edit_delete_passage is None:
                                for que_node in section['sec_questions'][curr_q_no:]:
                                    if que_node['order_sign'][1] != curr_group_code:
                                        break
                                    # Remove current group "pid" if it existed
                                    if curr_group_passage_id:
                                        if 'pid' in que_node:
                                            que_node.pop('pid')
                                        appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), None)
                                    # Add previous group "pid" if it existed
                                    if prev_group_passage_id:
                                        que_node['pid'] = prev_group_passage_id
                                        appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))
                                # In case a passage existed in current group it has to be deleted
                                if curr_group_passage_id:
                                    section['passages'].pop(curr_group_passage_id)

                            elif edit_delete_passage == '1':
                                if prev_group_passage_id:
                                    # If passage existed in previous question group then it will be inherited in current question group
                                    # And current group passage will be deleted if it existed
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        que_node['pid'] = prev_group_passage_id
                                        appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))
                                    # Update the edited version of passage obtained
                                    section['passages'][prev_group_passage_id][lang_code] = passage
                                    # Remove the actual passage associated with original question group
                                    if curr_group_passage_id:
                                        section['passages'].pop(curr_group_passage_id)
                                else:
                                    # If passage didn't exist in previous question group, and is being edited in current question group, then there can be 2 situations:
                                    # CASE A: Passage existed in current group
                                    #         Edit data in current language, and apply the "pids" backward
                                    # CASE B: Passage didn't exist in current group
                                    #         Create a new passage and apply the "pids" to the joint group (backward and forward)
                                    if curr_group_passage_id:
                                        # CASE A: Passage existed in current group
                                        section['passages'][curr_group_passage_id][lang_code] = passage
                                        for que_node in reversed(section['sec_questions'][:curr_q_no]):
                                            if que_node['order_sign'][1] != prev_group_code:
                                                break
                                            que_node['pid'] = curr_group_passage_id
                                            appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))
                                    else:
                                        # CASE B: Passage didn't exist in current group
                                        new_passage_id = getNewPassageId(section)
                                        section['passages'][new_passage_id][lang_code] = passage
                                        for que_node in reversed(section['sec_questions'][:curr_q_no]):
                                            if que_node['order_sign'][1] != prev_group_code:
                                                break
                                            que_node['pid'] = new_passage_id
                                            appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))
                                        for que_node in section['sec_questions'][curr_q_no:]:
                                            if que_node['order_sign'][1] != curr_group_code:
                                                break
                                            que_node['pid'] = new_passage_id
                                            appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))

                            elif edit_delete_passage == '2':
                                # Operation not allowed because a user might accidentally delete passage belonging to previous group
                                pass
                            ################################################################

                            ################################################################
                            # STEP 2: Update for "sol_passage" & "spid" values
                            if edit_delete_explanation_passage is None:
                                for que_node in section['sec_questions'][curr_q_no:]:
                                    if que_node['order_sign'][1] != curr_group_code:
                                        break
                                    # Remove current group "spid" if it existed
                                    if curr_group_sol_passage_id:
                                        if 'spid' in que_node:
                                            que_node.pop('spid')
                                    # Add previous group "spid" if it existed
                                    if prev_group_sol_passage_id:
                                        que_node['spid'] = prev_group_sol_passage_id
                                # In case a explanation passage existed in current group it has to be deleted
                                if curr_group_sol_passage_id:
                                    sol_passage[sec_id].pop(curr_group_sol_passage_id)

                            elif edit_delete_explanation_passage == '1':
                                if prev_group_sol_passage_id:
                                    # If explanation passage existed in previous question group then it will be inherited in current question group
                                    # And current group explanation passage will be deleted if it existed
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        que_node['spid'] = prev_group_sol_passage_id
                                    # Update the edited version of explanation passage obtained
                                    sol_passage[sec_id][prev_group_sol_passage_id][lang_code] = explanation_passage
                                    # Remove the actual explanation passage associated with original question group
                                    if curr_group_sol_passage_id:
                                        sol_passage[sec_id].pop(curr_group_sol_passage_id)
                                else:
                                    # If explanation passage didn't exist in previous question group, and is being edited in current question group, then there can be 2 situations:
                                    # CASE A: Explanation passage existed in current group
                                    #         Edit data in current language, and apply the "pids" backward
                                    # CASE B: Explanation passage didn't exist in current group
                                    #         Create a new explanation passage and apply the "pids" to the joint group (backward and forward)
                                    if curr_group_sol_passage_id:
                                        # CASE A: Explanation Passage existed in current group
                                        sol_passage[sec_id][curr_group_sol_passage_id][lang_code] = explanation_passage
                                        for que_node in reversed(section['sec_questions'][:curr_q_no]):
                                            if que_node['order_sign'][1] != prev_group_code:
                                                break
                                            que_node['spid'] = curr_group_sol_passage_id
                                    else:
                                        # CASE B: Explanation Passage didn't exist in current group
                                        new_sol_passage_id = getNewSolPassageId(sol_passage, sec_id)
                                        sol_passage[sec_id][new_sol_passage_id][lang_code] = explanation_passage
                                        for que_node in reversed(section['sec_questions'][:curr_q_no]):
                                            if que_node['order_sign'][1] != prev_group_code:
                                                break
                                            que_node['spid'] = new_sol_passage_id
                                        for que_node in section['sec_questions'][curr_q_no:]:
                                            if que_node['order_sign'][1] != curr_group_code:
                                                break
                                            que_node['spid'] = new_sol_passage_id

                            elif edit_delete_explanation_passage == '2':
                                # Operation not allowed because a user might accidentally delete explanation passage belonging to previous group
                                pass
                            ################################################################

                            ################################################################
                            # STEP 3: Update group code values
                            for que_node in section['sec_questions'][curr_q_no:]:
                                if que_node['order_sign'][1] != curr_group_code:
                                    break
                                que_node['order_sign'][1] = prev_group_code
                            ################################################################

                    else:
                        prev_group_code, prev_group_passage_id, prev_group_sol_passage_id = -1, None, None
                        curr_group_code, curr_group_passage_id, curr_group_sol_passage_id = curr_que_node['order_sign'][1], curr_que_node.get('pid'), curr_que_node.get('spid')
                        if curr_q_no > 0:
                            prev_que_node = section['sec_questions'][curr_q_no-1]
                            prev_group_code, prev_group_passage_id, prev_group_sol_passage_id = prev_que_node['order_sign'][1], prev_que_node.get('pid'), prev_que_node.get('spid')

                        if curr_group_code == prev_group_code:
                            ''' During editing, current question which was following the previous question is made to un-follow it '''

                            ################################################################
                            # STEP 1: Update for "passage" & "pid" values
                            if edit_delete_passage in [None, '2']:
                                # edit_delete_passage == '2' has no meaning in this situation and is almost idenatical to being 'None'.
                                # Hence we are dealing with them together

                                # Proceed only if passage existed in current question group. Otherwise there will be no "pid" to remove
                                if curr_group_passage_id:
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        # Remove current "pid"
                                        if 'pid' in que_node:
                                            que_node.pop('pid')
                                        appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), None)

                            elif edit_delete_passage == '1':
                                # In this case it doesn't matters whether a passage alreadfy existed or not. New passage will be created anyways.

                                # Update new "passage" in section node
                                new_passage_id = getNewPassageId(section)
                                section['passages'][new_passage_id][lang_code] = passage

                                # Update "pid" in question node
                                for que_node in section['sec_questions'][curr_q_no:]:
                                    if que_node['order_sign'][1] != curr_group_code:
                                        break
                                    que_node['pid'] = new_passage_id
                                    appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))
                            ################################################################

                            ################################################################
                            # STEP 2: Update for "sol_passage" & "spid" values
                            if edit_delete_explanation_passage in [None, '2']:
                                # edit_delete_explanation_passage == '2' has no meaning in this situation and is almost idenatical to being 'None'.
                                # Hence we are dealing with them together

                                # Proceed only if explanation passage existed in current question group. Otherwise there will be no "spid" to remove
                                if curr_group_sol_passage_id:
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        # Remove current "spid"
                                        if 'spid' in que_node:
                                            que_node.pop('spid')

                            elif edit_delete_explanation_passage == '1':
                                # In this case it doesn't matters whether a explanation passage alreadfy existed or not. New explanation passage will be created anyways.

                                # Update new "sol_passage" in current section id
                                new_sol_passage_id = getNewSolPassageId(sol_passage, sec_id)
                                sol_passage[sec_id][new_sol_passage_id][lang_code] = explanation_passage

                                # Update "spid" in question node
                                for que_node in section['sec_questions'][curr_q_no:]:
                                    if que_node['order_sign'][1] != curr_group_code:
                                        break
                                    que_node['spid'] = new_sol_passage_id
                            ################################################################

                            ################################################################
                            # STEP 3: Update group code values
                            for que_node in section['sec_questions'][curr_q_no:]:
                                if que_node['order_sign'][1] != curr_group_code:
                                    # Update the group code of all the questions coming after the current group by 1 more than original
                                    que_node['order_sign'][1] += 1
                                else:
                                    # Update new group code for all question belonging to curret question's group (convention is to keep it 1 more than the previous group code)
                                    que_node['order_sign'][1] = prev_group_code + 1
                            ################################################################

                        else:
                            ''' During editing, current question which was not following previous question is still not following it '''

                            ################################################################
                            # STEP 1: Update for "passage" & "pid" values
                            if edit_delete_passage is None:
                                que_node = section['sec_questions'][curr_q_no]
                                appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))

                            elif edit_delete_passage == '1':
                                if curr_group_passage_id:
                                    # Edit passage in the original location
                                    section['passages'][curr_group_passage_id][lang_code] = passage
                                else:
                                    # If passage didn't exist it has to be attached to all the question that are ahead and belong to the same group
                                    # We are not looking back as its not the case for "curr_group_code == prev_group_code"
                                    new_passage_id = getNewPassageId(section)
                                    section['passages'][new_passage_id][lang_code] = passage
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        que_node['pid'] = new_passage_id
                                        appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))

                            elif edit_delete_passage == '2':
                                # Proceed only if passage existed in current question group. Otherwise there will be no "pid" to remove
                                if curr_group_passage_id:
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        # Remove current "pid"
                                        if 'pid' in que_node:
                                            que_node.pop('pid')
                                        appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), None)
                                    section['passages'].pop(curr_group_passage_id)
                            ################################################################
                            
                            ################################################################
                            # STEP 2: Update for "sol_passage" & "spid" values
                            if edit_delete_explanation_passage is None:
                                pass

                            elif edit_delete_explanation_passage == '1':
                                if curr_group_sol_passage_id:
                                    # Edit explanation passage in the original location
                                    sol_passage[sec_id][curr_group_sol_passage_id][lang_code] = explanation_passage
                                else:
                                    # If explanation passage didn't exist it has to be attached to all the question that are ahead and belong to the same group
                                    # We are not looking back as its not the case for "curr_group_code == prev_group_code"
                                    new_sol_passage_id = getNewSolPassageId(sol_passage, sec_id)
                                    sol_passage[sec_id][new_sol_passage_id][lang_code] = explanation_passage
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        que_node['spid'] = new_sol_passage_id

                            elif edit_delete_explanation_passage == '2':
                                # Proceed only if explanation passage existed in current question group. Otherwise there will be no "spid" to remove
                                if curr_group_sol_passage_id:
                                    for que_node in section['sec_questions'][curr_q_no:]:
                                        if que_node['order_sign'][1] != curr_group_code:
                                            break
                                        # Remove current "spid"
                                        if 'spid' in que_node:
                                            que_node.pop('spid')
                                    sol_passage[sec_id].pop(curr_group_sol_passage_id)
                            ################################################################

                            ################################################################
                            # STEP 3: Update group code values (no change in group codes)
                            pass
                            ################################################################

                else:
                    return (0, "<h1>Incorrect Question Number</h1>")
            else:
                '''
                IMPORTANT ASPECTS OF NEW QUESTION INSERTION:
                    1. Language dependant question duplication
                        For a multi-language test paper when a question is getting inserted, 2 things can happen:
                            a) The same question can be duplicated into other languages
                            b) Question input will happen for the language choosen and a default empty body is inititated for all other
                        This is necessary because a question structure is created only at the time of insertions, and all languages are
                        held in this structure.

                    2. Order signature
                        This parameter directly affetcs the way questions are shuffled.
                        It comprises of 2 values: [curr_que_index, group_code]
                            > curr_que_index: This parameter stores the current question index and used as key for shuffling questions within the group.
                            > group_code: This parameter stores the group index of the question, and used as key for shuffling the groups.
                    
                        Note: 
                            a) For questions with same group, it will be ensured that shuffling is limited within the group
                            b) For questions differing in group_code, they will be shuffled randomly within the section
                            c) The convention followed for the order signature of first question is: [0, 0]
                               This has the same idea as expressed in utility file: "test_qdata_fixes_add_sorting_group_signature.py"
                               which was used when it was computing and alloting the new key "order_sign"
                '''
                # Question ID
                new_q_no = len(section['sec_questions'])
                new_q_id, new_q_passage_id, order_sign, new_sol_passage_id = uuid4().hex, None, None, None

                # There shouldn't be any case when "new_q_no == 0" and "follows_previous == True" becuase such a situation makes no sense.
                # Even if the front-end sends such cases, they are explicitly dealt by making "follows_previous" to "False"

                # Prepare / Update "passage" and "order_sign" data
                if follows_previous:
                    prev_que_node = section['sec_questions'][new_q_no-1]
                    prev_group_code, prev_group_passage_id, prev_group_sol_passage_id = prev_que_node['order_sign'][1], prev_que_node.get('pid'), prev_que_node.get('spid')

                    ################################################################
                    # STEP 1: Update for "passage" & "pid" values
                    if edit_delete_passage is None:
                        # When "prev_group_passage_id" doesn't exist, "new_q_passage_id" will become None
                        new_q_passage_id = prev_group_passage_id

                    elif edit_delete_passage == '1':
                        if prev_group_passage_id:
                            # Update existing passage
                            new_q_passage_id = prev_group_passage_id
                            section['passages'][prev_group_passage_id][lang_code] = passage
                        else:
                            # Create new passage and update "pid" in connected question group behind it
                            new_q_passage_id = getNewPassageId(section)
                            section['passages'][new_q_passage_id][lang_code] = passage
                            if duplicate_into_other:
                                for lg in lang_supported:
                                    if lg != lang_code:
                                        section['passages'][new_q_passage_id][lg] = passage

                            for que_node in reversed(section['sec_questions'][:new_q_no]):
                                if que_node['order_sign'][1] != prev_group_code:
                                    break
                                que_node['pid'] = new_q_passage_id
                                appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], que_node['qid'], que_node.get('qd_id'), que_node.get('pid'))

                    elif edit_delete_passage == '2':
                        # Not allowed as a user might accidentally delete the previous question group passages
                        pass
                    ################################################################

                    ################################################################
                    # STEP 2: Update for "sol_passage" & "spid" values
                    if edit_delete_explanation_passage is None:
                        # When "prev_group_sol_passage_id" doesn't exist, "new_sol_passage_id" will become None
                        new_sol_passage_id = prev_group_sol_passage_id

                    elif edit_delete_explanation_passage == '1':
                        if prev_group_sol_passage_id:
                            # Update existing sol_passage
                            new_sol_passage_id = prev_group_sol_passage_id
                            sol_passage[sec_id][prev_group_sol_passage_id][lang_code] = explanation_passage
                        else:
                            # Create new explanation passage and update "spid" in connected question group behind it
                            new_sol_passage_id = getNewSolPassageId(sol_passage, sec_id)
                            sol_passage[sec_id][new_sol_passage_id][lang_code] = explanation_passage
                            if duplicate_into_other:
                                for lg in lang_supported:
                                    if lg != lang_code:
                                        sol_passage[sec_id][sec_id][new_sol_passage_id][lg] = explanation_passage

                            for que_node in reversed(section['sec_questions'][:new_q_no]):
                                if que_node['order_sign'][1] != prev_group_code:
                                    break
                                que_node['spid'] = new_sol_passage_id

                    elif edit_delete_explanation_passage == '2':
                        # Not allowed as a user might accidentally delete the previous question group passages
                        pass
                    ################################################################
                    
                    ################################################################
                    # STEP 3: Prepare "order_sign"
                    order_sign = [section['sec_questions'][-1]['order_sign'][0] + 1, prev_group_code]
                    ################################################################

                else:
                    ################################################################
                    # STEP 1: Update for "passage" & "pid" values
                    if edit_delete_passage is None:
                        pass

                    elif edit_delete_passage == '1':
                        new_q_passage_id = getNewPassageId(section)
                        section['passages'][new_q_passage_id][lang_code] = passage
                        if duplicate_into_other:
                            for lg in lang_supported:
                                if lg != lang_code:
                                    section['passages'][new_q_passage_id][lg] = passage

                    elif edit_delete_passage == '2':
                        # This condition makes no sense as a passage cannot be deleted if it doesn't exists
                        pass
                    ################################################################

                    ################################################################
                    # STEP 2: Update for "sol_passage" & "spid" values
                    if edit_delete_explanation_passage is None:
                        pass

                    elif edit_delete_explanation_passage == '1':
                        new_sol_passage_id = getNewSolPassageId(sol_passage, sec_id)
                        sol_passage[sec_id][new_sol_passage_id][lang_code] = explanation_passage
                        if duplicate_into_other:
                            for lg in lang_supported:
                                if lg != lang_code:
                                    sol_passage[sec_id][new_sol_passage_id][lg] = explanation_passage

                    elif edit_delete_explanation_passage == '2':
                        # This condition makes no sense as a sol_passage cannot be deleted if it doesn't exists
                        pass
                    ################################################################

                    ################################################################
                    # STEP 3: Prepare "order_sign"
                    if new_q_no == 0:
                        # Default initial case
                        order_sign = [0, 0]
                    else:
                        prev_group_code = section['sec_questions'][new_q_no-1]['order_sign'][1]
                        order_sign = [section['sec_questions'][-1]['order_sign'][0] + 1, prev_group_code + 1]
                    ################################################################

                # Prepare "question" and "answer" DS valid for all supported languages
                que_dict, ans_dict = dict(), dict()
                for lg in lang_supported:
                    if duplicate_into_other:
                        # Duplicate data
                        que_dict[lg] = {'q_string': qstring, 'q_option': options}
                        ans_dict[lg] = [q_answer_array, explanation]
                        if short_explanation:
                            ans_dict[lg].append({'sh_exp': short_explanation})
                    else:
                        if lg == lang_code:
                            # True value for language choosen
                            que_dict[lg] = {'q_string': qstring, 'q_option': options}
                            ans_dict[lg] = [q_answer_array, explanation]
                            if short_explanation:
                                ans_dict[lg].append({'sh_exp': short_explanation})
                        else:
                            # Default value for rest
                            que_dict[lg] = {'q_string': "", 'q_option': ["" for _ in options]}
                            # Below construct is choosen so that option dropdown renders properly without highlighting any specific option in "question_submit.html"
                            ans_dict[lg] = [[0 for _ in options], ""]

                # Update question DS
                section['sec_questions'].append({
                    'qid': new_q_id,
                    'order_sign': order_sign,
                    'max_marks': max_marks,
                    'neg_marks': neg_marks,
                    'que': que_dict,
                    'qtmpl': qa_template
                })

                if qa_difficulty_id is not None:
                    section['sec_questions'][-1]['qd_id'] = qa_difficulty_id

                if new_sol_passage_id is not None:
                    section['sec_questions'][-1]['spid'] = new_sol_passage_id
                
                if new_q_passage_id is not None:
                    section['sec_questions'][-1]['pid'] = new_q_passage_id
                    appendListIntoQueListToUpdatePidInTagMapping(que_list_to_update_pid_in_tag_mapping, L5_id, section['sec_id'], section['sec_questions'][-1]['qid'], section['sec_questions'][-1].get('qd_id'), section['sec_questions'][-1]['pid'])

                # Update answer DS
                answer[sec_id][new_q_id] = ans_dict

                # Update 'q_count' & 'max_marks' in sect_data
                mx_que_attempt_in_sec = section.get('mx_que_attempt')
                if mx_que_attempt_in_sec:
                    # Update 'q_count' in sect_data
                    sect_data[sec_id]['q_count'] += 1
                    # Update 'mx_que_attempt' in sect_data
                    if 'mx_que_attempt' in sect_data[sec_id]:
                        if sect_data[sec_id]['mx_que_attempt'] < mx_que_attempt_in_sec:
                            sect_data[sec_id]['mx_que_attempt'] += 1

                    # Update 'max_marks' in sect_data
                    mx_mark_for_optional_questions_section_enabled_sec = mx_que_attempt_in_sec * sect_data[sec_id]['slug_pos'][0]
                    if sect_data[sec_id]['max_marks'] < mx_mark_for_optional_questions_section_enabled_sec:
                        sect_data[sec_id]['max_marks'] += max_marks
                    else:
                        sect_data[sec_id]['max_marks'] = mx_mark_for_optional_questions_section_enabled_sec
                else:
                    sect_data[sec_id]['q_count'] += 1
                    sect_data[sec_id]['max_marks'] += max_marks
                # We decide no of questions added by languages supported by test and then add it to total_question_count
                total_question_count += 1 * len(lang_supported)

            '''
            Deleting the fname key from every language of the question if we add the passage.
            It will happend when we edit the question only not add the question.
            '''
            if edit_delete_passage in [None, '1'] and passage != '' and curr_q_no is not None:
                for curr_que_lang_code in section['sec_questions'][curr_q_no]['que']:
                    if 'fname' in section['sec_questions'][curr_q_no]['que'][curr_que_lang_code]:
                        section['sec_questions'][curr_q_no]['que'][curr_que_lang_code].pop('fname')
                if 'fid' in section['sec_questions'][curr_q_no]:
                    section['sec_questions'][curr_q_no].pop('fid')

            '''
            Change the passage key data according to passage add or delete.
            Here we are fetching the existing passage count in current test to determine if we have to update the has_passage key in eg_test_meta or not.
                • If passage is being added or updated then check if has_package key in eg_test_meta.
                  If the value of the pacakge key is false then update the has_passage key into true.
                • If passage is being deleted then check the existing passage count is more than 1 or not.
                  If passage count more than one then set has_passage key as true in eg_test_meta
            '''
            # Determinate to update eg_test_meta
            # Check for update "has_passage" 
            update_passage_key_in_test_meta = False
            if edit_delete_passage == '1':
                if not has_passage:
                    update_passage_key_in_test_meta = True
                has_passage = True
            
            elif edit_delete_passage == '2':
                update_passage_key_in_test_meta = True
                # Calculate existing packages count
                existing_passages_count = 0
                for single_section in qdata['sec_details']:
                    # Counting total no of passages in this test
                    if single_section.get('passages'):
                        existing_passages_count += len(single_section['passages'])
                if existing_passages_count > 0:
                    has_passage = True
                else:
                    has_passage = False

            # Check for update "has_sol_passage" 
            update_sol_passage_key_in_test_meta = False
            has_sol_passage = False
            if edit_delete_explanation_passage == '1':
                if not has_sol_passage:
                    update_sol_passage_key_in_test_meta = True
                has_sol_passage = True
            
            elif edit_delete_explanation_passage == '2':
                update_sol_passage_key_in_test_meta = True
                # Calculate existing sol_passage id count
                for single_section in qdata['sec_details']:
                    # Counting total no of passages in this test
                    if len(sol_passage[single_section['sec_id']].keys()):
                        has_sol_passage = True
                        break

            qdata = escape.json_encode(qdata)
            answer = escape.json_encode(answer)
            sect_data = escape.json_encode(sect_data)
            sol_passage = escape.json_encode(sol_passage)
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_tests SET qdata = $1, answer = $2, sect_data = $3, sol_passage = $4 WHERE ID = $5;"
                    await connection.execute(q, qdata, answer, sect_data, sol_passage, L5_id)
                    q = 'UPDATE eg_test_meta SET last_updated = NOW(), total_question_count = $1 WHERE ID = $2;'
                    await connection.execute(q, total_question_count, L5_id)
                    if curr_q_no is None:
                        self.settings['log'].info(" ## DB_CALL: Inserted question in L5_id: %s" % L5_id)
                    else:
                        self.settings['log'].info(" ## DB_CALL: Updated question with qno: %s and L5_id: %s" % (curr_q_no, L5_id))
                    ################################################################################################
                    # EXPERIMENTAL FEATURE TO GENERATE QUESTION INPUT / EDIT ANALYTICS
                    # ALSO THE TABLE ONLY EXISTS FOR PRIVILEDGED CLIENT
                    if curr_q_no is not None:
                        # Get the existing question id
                        curr_q_id = section['sec_questions'][curr_q_no]['qid']
                        cur_order_sign_idx_0 = section['sec_questions'][curr_q_no]['order_sign'][0]
                    else:
                        # Get the newly inserted question id (as its newly added it will come on last)
                        curr_q_id = section['sec_questions'][-1]['qid']
                        cur_order_sign_idx_0 = section['sec_questions'][-1]['order_sign'][0]
                    # If topic id is used update the last_date_used column in l2_tag_mapping table.
                    if qa_topic_id is not None:
                        q = '''
                            SELECT ES.exam_id
                            FROM eg_sections AS ES
                            INNER JOIN eg_tests AS ET ON ET.section_id = ES.ID
                            WHERE ET.ID = $1;
                            '''
                        L2_id = await connection.fetchval(q, L5_id)
                        # Inserting or updating language id related to question in eg_global_question_tag_mapping
                        for language_id in lang_supported:
                            if not duplicate_into_other and language_id != lang_code:
                                continue
                            q = '''
                                INSERT INTO eg_global_question_tag_mapping (l5_id, sec_id, q_id, que_topic_id, lang_id, que_template, total_option, order_sign_idx_0)
                                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                                ON CONFLICT (l5_id, sec_id, q_id, lang_id) DO UPDATE SET que_topic_id = $4, que_template = $6, total_option = $7, order_sign_idx_0 = $8, last_updated = NOW() AT TIME ZONE 'UTC';
                                '''
                            await connection.execute(q, L5_id, sec_id, curr_q_id, qa_topic_id, int(language_id), qa_template, len(q_answer_array), cur_order_sign_idx_0)

                    # Updating question difficulty id and passage id in eg_global_question_tag_mapping
                    q = '''
                        UPDATE eg_global_question_tag_mapping
                        SET difficulty_level = $5, pid = $4, last_updated = NOW() AT TIME ZONE 'UTC'
                        WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3;
                        '''
                    await connection.executemany(q, que_list_to_update_pid_in_tag_mapping)

                    q = "INSERT INTO eg_%s_question_input_analytics(user_id, test_id, editing, sec_id, q_id, lang_code) VALUES($1, $2, $3, $4, $5, $6);" % self.eg_hosttable_prefix
                    await connection.execute(q, self.current_user, L5_id, bool(curr_q_no is not None), sec_id, curr_q_id, lang_code)
                    self.settings['log'].info(" ## DB_CALL: UPDATED USER ANALYTICS")
                    
                    # Update test meta for has_passage
                    if update_passage_key_in_test_meta:
                        q = 'UPDATE eg_test_meta SET has_passage = $1 WHERE ID = $2;'
                        await connection.execute(q, has_passage, L5_id)
                    
                    # Update test meta for has_sol_passage
                    if update_sol_passage_key_in_test_meta:
                        q = 'UPDATE eg_test_meta SET has_sol_passage = $1 WHERE ID = $2;'
                        await connection.execute(q, has_sol_passage, L5_id)
                        self.settings['log'].info(" ## DB_CALL: UPDATED TEST META")

                    ################################################################################################
            break
    return (1, "<h1>Updated</h1>")


class TaxonomyCreateL5(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            self.render("wl_admin/content/taxonomy_create_L5.html", rdata=self.eg_hosttable_meta)

        elif action == "get_question_tags":
            l2_id = int(self.get_argument('l2_id'))
            response_ds = list()
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EGQT.ID, EGQT.tag_name
                    FROM eg_global_question_tags AS EGQT
                    INNER JOIN eg_l2_id_global_question_tags_mapping AS QTM ON QTM.que_tag_id = EGQT.ID
                    WHERE QTM.l2_id = $1;
                    '''
                db_result_tags = await connection.fetch(q, l2_id)
            if db_result_tags:
                response_ds = [[_['id'], _['tag_name']] for _ in db_result_tags]

            return self.write_api_response(response_ds)

        elif action == "get_question_count":
            l2_id = int(self.get_argument('l2_id'))
            l3_id = int(self.get_argument('l3_id'))
            tag_id = int(self.get_argument('tag_id'))
            question_from_selected_l2_ids = escape.json_decode(self.get_argument('selected_l2_exams'))
            question_from_selected_l3_ids = escape.json_decode(self.get_argument('selected_l3_exams'))
            question_from_selected_l4_ids = escape.json_decode(self.get_argument('selected_l4_exams'))
            que_template = escape.json_decode(self.get_argument('que_template'))
            difficulty_level = self.get_argument('difficulty_level', None)
            limit = int(self.get_argument('limit', 0))
            difficulty_level = int(difficulty_level) if difficulty_level.isdigit() else difficulty_level
            lang_supported = list(map(int, escape.json_decode(self.get_argument('lang_supported'))))
            allowed_total_max_option = self.get_argument('allowed_total_max_option')
            if allowed_total_max_option:
                allowed_total_max_option = int(allowed_total_max_option)
            show_next_available_passage_group_que_count = self.get_argument('show_next_available_passage_group_que_count', None) is not None

            # fetch questions count
            que_count = await fetchQuestionsByQuestionsTopicId(self.settings['pool'], l2_id, l3_id, difficulty_level, question_from_selected_l2_ids, question_from_selected_l3_ids, question_from_selected_l4_ids, tag_id, lang_supported, que_template, allowed_total_max_option, self.eg_hosttable_prefix, self.settings['whitelabel_priviledge_client_id'], show_count=True, limit=limit, show_next_available_passage_group_que_count=show_next_available_passage_group_que_count) 
            return self.write_api_response(que_count)

        elif action == 'get_l2_exams':
            # This action is used to search the Level 2 exams from table "eg_exams"
            keyword = self.get_argument('keyword')
            # Empty keyword check
            if not keyword:
                return self.write_api_response("", False, "No keyword provided")

            primary_search_keyword = await self.sanitize_input(keyword)
            primary_search_keyword = primary_search_keyword.strip()
            if len(primary_search_keyword) < 3:
                return self.write_api_response("", False, "Keyword should be atleast 3 characters in length")

            primary_search_keyword = '%'+primary_search_keyword.lower()+'%'
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT ID, exam_name FROM eg_exams WHERE level = 2 AND exam_name ILIKE $1;'
                match_l2_exams = await connection.fetch(q, primary_search_keyword)

            # Create and return API response
            response_ds = [{"id": _['id'], "text": _['exam_name']} for _ in match_l2_exams]
            return self.write_api_response(response_ds)
        
        elif action == 'get_topic_wise_created_test_configuration_data':
            blueprint_id = int(self.get_argument('blueprint_id'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT sec_timing_enabled, optional_sec_enabled, optional_que_in_sec_enabled, min_max_non_comp, duration, lang_supported, section_configuration
                    FROM eg_topic_wise_test_configuration_blue_print
                    WHERE ID = $1;
                    '''
                db_result_test_config_data = await connection.fetchrow(q, blueprint_id)

            if db_result_test_config_data:
                response_ds = {
                    'lang_supported': db_result_test_config_data['lang_supported'],
                    'duration': db_result_test_config_data['duration'],
                    'sec_timing': db_result_test_config_data['sec_timing_enabled'],
                    'optional_sec': db_result_test_config_data['optional_sec_enabled'],
                    'optional_que_in_sec': db_result_test_config_data['optional_que_in_sec_enabled'],
                    'min_max_non_comp': db_result_test_config_data['min_max_non_comp'],
                    'sections': db_result_test_config_data['section_configuration']
                }
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "Invalid Blueprint")

        elif action == 'get_blueprint_list':
            l3_id = int(self.get_argument('l3_id'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, blueprint_name, sec_timing_enabled, duration, lang_supported
                    FROM eg_topic_wise_test_configuration_blue_print
                    WHERE l3_id = $1;
                    '''
                db_result_bluepint_data = await connection.fetch(q, l3_id)

            response_ds = list()
            if db_result_bluepint_data:
                response_ds = [[_['id'], _['blueprint_name'], _['sec_timing_enabled'], _['duration'], _['lang_supported']] for _ in db_result_bluepint_data]
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "Test ID not found")

        elif action == 'get_question_tag_name_by_tag_id':
            tag_id = int(self.get_argument('tag_id'))
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT tag_name FROM eg_global_question_tags WHERE ID = $1;'
                tag_name = await connection.fetchval(q, tag_id)
            return self.write_api_response(tag_name)

        elif action == 'get_l2_name':
            l2_ids = escape.json_decode(self.get_argument('l2_ids'))
            l2_ids = list(map(int, l2_ids))
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT ID, exam_name FROM eg_exams WHERE ID = ANY($1::INT[]);'
                db_result_l2_details = await connection.fetch(q, l2_ids)
            response_ds = [{'id': _['id'], 'text': _['exam_name']} for _ in db_result_l2_details]
            return self.write_api_response(response_ds)

        elif action == 'get_parent_data_of_l3_id':
            l3_ids = escape.json_decode(self.get_argument('l3_ids'))
            l3_ids = list(map(int, l3_ids))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L3.ID AS l3_id, L2.ID AS l2_id, L2.exam_name
                    FROM eg_sections AS L3
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    WHERE L3.ID = ANY($1::INT[]);
                    '''
                db_result_l2_details = await connection.fetch(q, l3_ids)
            response_ds = {_['l3_id']: [{'id': _['l2_id'], 'text': _['exam_name']}] for _ in db_result_l2_details}
            return self.write_api_response(response_ds)

        elif action == 'get_parent_data_of_l4_id':
            l4_ids = escape.json_decode(self.get_argument('l4_ids'))
            l4_ids = list(map(int, l4_ids))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L2.ID AS l2_id, L2.exam_name, L4.parent_id AS l3_id, ARRAY_AGG(L4.ID) AS l4_ids
                    FROM eg_sections AS L4
                    INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                    WHERE L4.ID = ANY($1::INT[])
                    GROUP BY L2.ID, L4.parent_id;
                    '''
                db_result_l2_details = await connection.fetch(q, l4_ids)
            response_ds = dict()
            for row in db_result_l2_details:
                if row['l2_id'] not in response_ds:
                    response_ds[row['l2_id']] = dict()
                if 'L3' not in response_ds[row['l2_id']]:
                    response_ds[row['l2_id']]['L3'] = dict()
                if row['l3_id'] not in response_ds[row['l2_id']]['L3']:
                    response_ds[row['l2_id']]['L3'][row['l3_id']] = dict()

                response_ds[row['l2_id']]['l2_data'] = [{'id': row['l2_id'], 'text': row['exam_name']}]
                response_ds[row['l2_id']]['L3'][row['l3_id']] = row['l4_ids']
            return self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        '''
        Difference between:
            • origin_source
                Keeps a track of original source where the test was imported by Vaibhav's tool.
                Hence its primarily meant for EduGorilla use only and doesn't decides the fate of visibility of test.
                For normal tests created via WL Admin dashboard, it stores user id of person creating the test.
            • origin_wl_id
                The whitelabel client id who owns it. This decides the visibility of a test in a domain.
                Only tests that are owned by whitelabel priviledged client id & current domain's id will be shown.
        
        Unbalanced keys in qdata
            • Unbalanced keys implies that they are not guaranteed to be present in all tests.
              So all the client applications have to check for the unbalanced keys, and decide the behaviour of test.
            
            • The reason for this design is that these keys basically decide the properties of tests.
              And not all properties are major. Hence to prevent adding keys un-necesarily, we go for unbalanced.

            • Following are the currently defined un-balanced keys:
                • optional_sec
                    Implies that the test has optional sections.
                    If this key is present in qdata, then it will have 2 more keys
                        mn_non_comp    :   minimum non compulsory sections to be attempted
                        mx_non_comp    :   maximum non compulsory sections to be attempted

        TODO: Move all the un-balanced keys to columns. This will help to sort tests into based from Database level
        '''
        mode = self.get_body_argument('mode', None)

        if mode in ['test_by_question_topic', 'create_blueprint']:
            lang_supported = list(map(int, self.get_arguments('lang_supported')))
            test_duration = int(self.get_body_argument('duration'))
            enable_sec_timing = self.get_body_argument('enable_sec_timing', None) == "1"
            enable_optional_sec = self.get_body_argument('enable_optional_sec', None) == "1"
            optional_que_in_sec = self.get_body_argument('optional_que_in_sec', None) == '1'
            # We save all form arguments sent in request and delete mode key from it, and add que_dist_data_json so that DynamicTestCreation can handle the request.
            body_arguments = dict((key, value[0].decode("utf-8")) for key, value in self.request.arguments.items())
            body_arguments['lang_supported'] = list(map(str, lang_supported))
            L2_id = int(body_arguments['L2'])
            L3_id = int(body_arguments['L3'])
            create_blueprint = self.get_body_argument('create_blueprint', None) == '1'
            blueprint_name = self.get_body_argument('test_name') if mode == 'test_by_question_topic' else self.get_body_argument('blueprint_name')
            del body_arguments['mode']
            question_from_selected_l4_ids = list()

            min_max_non_comp = None
            if enable_optional_sec:
                min_max_non_comp = {
                    "mn_non_comp": int(self.get_body_argument('mn_non_comp')),
                    "mx_non_comp": int(self.get_body_argument('mx_non_comp'))
                }
                min_max_non_comp = escape.json_encode(min_max_non_comp)

            # CHECK 1: Verify all the keys in languages supported, with existing allowed
            for lang in lang_supported :
                if not all(map(lambda x: x in self.settings['languages_supported'], str(lang))):
                    return self.write("<h1>Invalid language choosen</h1>")

            '''
            CHECK 2: If mode is test_by_question_topic 
                L4 id should be numeric and Test name should be unique in that L4.
                Uniqueness of test in a L4 is also used in "DynamicTestCreation" to get the test ID using name.
            '''
            if mode == 'test_by_question_topic':
                L4_id = body_arguments['L4']
                if not L4_id.isdigit():
                    return self.write("<h1>Invalid L4_id</h1>")

                L4_id = int(L4_id)
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT COUNT(1) FROM eg_tests WHERE test_name = $1 AND section_id = $2;"
                    count = await connection.fetchval(q, body_arguments['test_name'], L4_id)
                    self.settings['log'].info(" ## DB_CALL: Uniqueness check for test_name: %s" % body_arguments['test_name'])
                    if count > 0:
                        return self.write("<h1>L5_name '%s' already exists for L4_id: %s</h1>" % (body_arguments['test_name'], L4_id))
                        
            # If we get mode as 'test_by_question_topic' we prepare que_dist_json ds accordingly and pass that to DynamicTestCreation handler to complete the test creation process.
            section_wise_que_dist_data_json = dict()          # Organize dictionary with section count, l5, section, and question ids to forward to DynamicTestCreation
            sect_index = 0
            section_configuration = dict()
            tag_ids_section_wise = dict()
            while True:
                tag_ids_in_section = self.get_body_arguments('tag_ids_in_section_%s' % (sect_index))
                selected_levels_in_section = self.get_body_arguments('selected_levels_in_section_%s' % (sect_index))
                question_from_selected_l2_ids, question_from_selected_l3_ids, question_from_selected_l4_ids = list(), list(), list()
                disable_shuffling = self.get_body_argument('disable_shuffling_%s' % sect_index, None) == '1'

                # It is also possible that user made the test from this mode but didn't select any question tag so we break the loop at starting if no tag is found
                if len(tag_ids_in_section) == 0:
                    break
                
                if sect_index not in section_configuration:
                    section_configuration[sect_index] = {
                        'topic_tag': list(),
                        'selected_l2_ids': list(),
                        'selected_l3_ids': list(),
                        'selected_l4_ids': list()
                    }
                # selected_levels_in_section is used to check the conditional arguement which is only present when user want questions from selected exams otherwise by default it will select from all exams
                for row in selected_levels_in_section:
                    selected_l2_exams = self.get_body_arguments("selected_l2_exams_%s_%s" % (row, sect_index))
                    selected_l3_exams = self.get_body_arguments("selected_l3_exams_%s_%s" % (row, sect_index))
                    selected_l4_exams = self.get_body_arguments("selected_l4_exams_%s_%s" % (row, sect_index))

                    if selected_l4_exams:
                        question_from_selected_l4_ids.extend(selected_l4_exams)
                    elif selected_l3_exams:
                        question_from_selected_l3_ids.extend(selected_l3_exams)
                    elif selected_l2_exams:
                        question_from_selected_l2_ids.extend(selected_l2_exams)

                section_configuration[sect_index]['selected_l2_ids'] = question_from_selected_l2_ids
                section_configuration[sect_index]['selected_l3_ids'] = question_from_selected_l3_ids
                section_configuration[sect_index]['selected_l4_ids'] = question_from_selected_l4_ids

                sect_name = {ls: self.get_body_argument('sect_name_%s_%s' % (sect_index, ls)) for ls in lang_supported}
                pos_marks_list =  list(map(float, self.get_body_arguments('mark_pos_%s' % (sect_index))))
                neg_marks_list =  list(map(float, self.get_body_arguments('mark_neg_%s' % (sect_index))))
                sec_qtmpl_list =  list(map(int, self.get_body_arguments('sec_que_template_%s' % (sect_index))))
                sec_total_option = self.get_body_argument('sec_total_option_%s' % (sect_index), None)
                if sec_total_option:
                    sec_total_option = int(sec_total_option)

                if enable_sec_timing:
                    sec_time = int(self.get_body_argument('sec_time_%s' % (sect_index)))
                    section_configuration[sect_index]['sec_time'] = sec_time

                if optional_que_in_sec:
                    allowed_optional_question = self.get_body_argument('toggle_optional_que_in_sec_%s' % sect_index, None) == '1' if optional_que_in_sec else None
                    mx_que_attempt = int(self.get_body_argument('mx_que_attempt_%s' % sect_index)) if allowed_optional_question else None
                    if mx_que_attempt is not None:
                        section_configuration[sect_index]['mx_que_attempt'] = mx_que_attempt

                if enable_optional_sec:
                    non_compulsory = self.get_body_argument('non_compulsory_%s' % (sect_index), None) == "1"
                    section_configuration[sect_index]['non_compulsory'] = non_compulsory

                if disable_shuffling:
                    section_configuration[sect_index]['disable_shuffling'] = disable_shuffling

                section_configuration[sect_index]['sect_name'] = sect_name
                section_configuration[sect_index]['pos_marks_list'] = pos_marks_list
                section_configuration[sect_index]['neg_marks_list'] = neg_marks_list
                section_configuration[sect_index]['sec_qtmpl_list'] = sec_qtmpl_list
                section_configuration[sect_index]['total_option'] = sec_total_option
                body_arguments['mark_pos_%s' % (sect_index)] = list()
                body_arguments['mark_neg_%s' % (sect_index)] = list()


                temp_que_dist_data_json = dict()     #temporary dictionary used to add data to section_wise_que_dist_data_json
                tag_ids_selected_in_curr_sect_index = []
                for tag_number in tag_ids_in_section:
                    que_template_list = list(map(int, self.get_body_arguments('que_template_%s_%s' % (sect_index, tag_number))))
                    total_options_allowed = self.get_body_argument('total_option_%s_%s' % (sect_index, tag_number), None)
                    if total_options_allowed:
                        total_options_allowed = int(total_options_allowed)
                    pos_marks = float(self.get_body_argument('pos_mark_%s_%s' % (sect_index, tag_number)))
                    neg_marks = float(self.get_body_argument('neg_mark_%s_%s' % (sect_index, tag_number)))
                    body_arguments['mark_pos_%s' % (sect_index)].append(pos_marks)
                    body_arguments['mark_neg_%s' % (sect_index)].append(neg_marks)
                    que_tag = int(self.get_body_argument('que_tags_%s_%s' % (sect_index, tag_number)))
                    tag_ids_selected_in_curr_sect_index.append(que_tag)
                    difficulty_level = self.get_body_argument('que_difficulty_%s_%s' % (sect_index, tag_number))
                    difficulty_level = int(difficulty_level) if difficulty_level.isdigit() else difficulty_level
                    required_questions = int(self.get_body_argument('que_required_%s_%s' % (sect_index, tag_number)))

                    tag_details = {
                        'tag_id': que_tag,
                        'qtmpl_list': que_template_list,
                        'total_options_allowed': total_options_allowed,
                        'difficulty_level': difficulty_level,
                        'total_questions_added': required_questions,
                        'pos_marks': pos_marks,
                        'neg_marks': neg_marks
                    }
                    section_configuration[sect_index]['topic_tag'].append(tag_details)
                    # fetch questions details
                    if mode == 'test_by_question_topic':
                        db_result_questions_data = await fetchQuestionsByQuestionsTopicId(self.settings['pool'], L2_id, L3_id, difficulty_level, question_from_selected_l2_ids, question_from_selected_l3_ids, question_from_selected_l4_ids, que_tag, lang_supported, que_template_list, total_options_allowed, self.eg_hosttable_prefix, self.settings['whitelabel_priviledge_client_id'], limit=required_questions) # pass count = 0 as we need the question details
                        # In this loop we restructure data as per que_dist_json as used in DynamicTestCreation
                        for row in db_result_questions_data:
                            if row['l5_id'] not in temp_que_dist_data_json:
                                temp_que_dist_data_json[row['l5_id']] = dict()

                            if row['sec_id'] not in temp_que_dist_data_json[row['l5_id']]:
                                temp_que_dist_data_json[row['l5_id']][row['sec_id']] = {
                                    "destination_section_id": sect_index,
                                    "qid": list(),
                                    "allowed_total_option": total_options_allowed
                                }
                            row['qid'] = [[_, [pos_marks, neg_marks], row['pid'], que_tag] for _ in row['qid']]
                            temp_que_dist_data_json[row['l5_id']][row['sec_id']]['qid'].extend(row['qid'])
                tag_ids_section_wise[sect_index] = tag_ids_selected_in_curr_sect_index

                if mode == 'test_by_question_topic':
                    section_wise_que_dist_data_json[sect_index] = temp_que_dist_data_json

                sect_index += 1

            # Add que_dist_data_json to body_arguments and send request to DynamicTestCreation
            section_configuration = escape.json_encode(section_configuration)
            auto_created = True if mode == 'test_by_question_topic' else False
            if not auto_created or (auto_created and create_blueprint):
                '''
                'not auto_created' signifies that the user made the blueprint by intenionally going to the blueprint creation page. 
                'auto_created and create_blueprint' signifies that the blueprint was created along with the test creation, but with explicit user's concent.
                '''
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        # Update eg_tests
                        q = '''
                            INSERT INTO eg_topic_wise_test_configuration_blue_print (user_id, l3_id, blueprint_name, section_configuration, sec_timing_enabled, optional_sec_enabled, optional_que_in_sec_enabled, min_max_non_comp, duration, lang_supported, auto_created)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                            RETURNING ID;
                            '''
                        blueprint_id = await connection.fetchval(q, self.current_user, L3_id, blueprint_name, section_configuration, enable_sec_timing, enable_optional_sec, optional_que_in_sec, min_max_non_comp, test_duration, escape.json_encode(lang_supported), auto_created)

            if mode == 'create_blueprint':
                if blueprint_id:
                    self.redirect("/wl_admin/content/add_test?mode=create_blueprint")
                else:
                    return self.write("<h1>Something went wrong while creating blueprint, please try again later.</h1>")
            elif mode == 'test_by_question_topic':
                body_arguments['tag_ids_section_wise'] = escape.json_encode(tag_ids_section_wise)
                body_arguments['que_dist_data_json'] = escape.json_encode(section_wise_que_dist_data_json)
                dynamic_test_creation_url = "%s/wl_admin/content/dynamic_test_creation?action=test_create&test_mode=que_topic_test" % self.eg_hosttable_meta['fqdn']
                cookie = {"eg_user": self.get_cookie("eg_user")}
                async with aiohttp.ClientSession(cookies=cookie) as session:
                    resp = await session.post(dynamic_test_creation_url, data=body_arguments, allow_redirects=False)
                    if resp.status == 200:
                        res_data = await resp.json()
                        if res_data["status"] == False:
                            return self.write(res_data["msg"])
                        self.redirect("/wl_admin/content/add_test?mode=test_by_question_topic")
                    else:
                        return self.write("<h1>Something went wrong while creating test, please try again later.</h1>")

        else:
            # Follow old flow if mode argument is blank or None
            L4_id = self.get_body_argument('L4')
            test_name = self.get_body_argument('test_name')
            duration = self.get_body_argument('duration')
            origin_source = self.get_body_argument('origin_source', None)
            lang_supported = self.get_arguments('lang_supported')
            disable_partial_marking = self.get_body_argument('disable_partial_marking', None) == '1'
            enable_sec_timing = self.get_body_argument('enable_sec_timing', None) == '1'
            enable_optional_sec = self.get_body_argument('enable_optional_sec', None) == '1'
            optional_que_in_sec = self.get_body_argument('optional_que_in_sec', None) == '1'
            mn_non_comp = self.get_body_argument('mn_non_comp', None)
            mx_non_comp = self.get_body_argument('mx_non_comp', None)
            # Bevioural change based on "origin_source"
            if origin_source is None:
                '''
                This implies a normal test creation via WL Admin dashboard.
                It will not be visible, until the its explicitly marked by team to be published.
                By default its in the state of "In Review"
                '''
                origin_source = str(self.current_user)
                test_visibilty = 7
            else:
                '''
                This belong to API input as "origin_source" argument was explicitly passed.
                Following things should be known about it.
                    > "origin_source" should be non-numeric
                        Numeric names are reserved because it would imply the user id of the person creating test using WL Admin dashboard.
                        So API input has to explicitly mention the source name in non_numeric form
                '''
                # CHECK 1: L4 id should be numeric
                if origin_source.isdigit():
                    return self.write("<h1>Supply non-numeric origin_source name</h1>")
                # Currently the visibility is set to 7 as content team need to evaluate ones and only then imported test should go live
                test_visibilty = 7

            # CHECK 2: If "enable_optional_sec" is True, "mn_non_comp" & "mx_non_comp" should be present
            if enable_optional_sec:
                if mn_non_comp is None or not mn_non_comp.isdigit():
                    return self.write("<h1>Invalid minimum non-compulsory section</h1>")
                if mx_non_comp is None or not mx_non_comp.isdigit():
                    return self.write("<h1>Invalid maximum non-compulsory section</h1>")
                mn_non_comp = int(mn_non_comp)
                mx_non_comp = int(mx_non_comp)

            # CHECK 3: L4 id should be numeric
            if not L4_id.isdigit():
                return self.write("<h1>Invalid L4_id</h1>")
            # CHECK 4: Verify all the keys in languages supported, with existing allowed
            if not all(map(lambda x: x in self.settings['languages_supported'], lang_supported)):
                return self.write("<h1>Invalid language choosen</h1>")
            # CHECK 5: Test name should be unique in that L4. Uniqueness of test in a L4 is also used in "DynamicTestCreation" to get the test ID using name
            L4_id = int(L4_id)
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT COUNT(1) FROM eg_tests WHERE test_name = $1 AND section_id = $2;"
                    count = await connection.fetchval(q, test_name, L4_id)
                    self.settings['log'].info(" ## DB_CALL: Uniqueness check for test_name: %s" % test_name)
                    if count > 0:
                        return self.write("<h1>L5_name '%s' already exists for L4_id: %s</h1>" % (test_name, L4_id))

            # Generate as DS as per Database columns
            '''
            'test_name' that occurs inside 'qdata' should never be exposed / edited.
            It was originally kept as the last link that holds the true name for the XXY datasource.
            Hence that was meant for internal use only. For all the external appearences through website, ancestor 'test_name' has to be used.
            For non XXY datasource, its of no significance.
            '''
            L5_DATA = {
                'test_name': test_name,
                'qdata': {
                        'sec_details': [],
                        'test_name': test_name,
                        'test_id': uuid4().hex,
                        'test_time': duration,
                        'sec_timing': enable_sec_timing,
                        'disable_partial_marking': disable_partial_marking,
                        'optional_que_in_sec': optional_que_in_sec
                    },
                'answer': dict(),
                'sect_data': dict(),
                'duration': duration,
                'section_id': int(L4_id)
            }

            if enable_optional_sec:
                # If this key was passed, then its corrsponding keys should also be present
                L5_DATA['qdata']['optional_sec'] = enable_optional_sec
                L5_DATA['qdata']['mn_non_comp'] = mn_non_comp
                L5_DATA['qdata']['mx_non_comp'] = mx_non_comp

            # Section count is variable. So keep iterating until the next in pattern is not found.
            sec_details, sec_count = [], 0
            while True:
                sec_name = {ls: self.get_body_argument('sect_name_%s_%s' % (sec_count, ls)) for ls in lang_supported}
                mark_pos = self.get_body_arguments('mark_pos_%s' % sec_count)
                mark_neg = self.get_body_arguments('mark_neg_%s' % sec_count)
                shuffling = not(self.get_body_argument('disable_shuffling_%s' % sec_count, None) == '1')
                sec_time = int(self.get_body_argument('sec_time_%s' % sec_count)) if enable_sec_timing else None
                non_comp = self.get_body_argument('non_compulsory_%s' % sec_count, None) == '1'
                allowed_optional_question = self.get_body_argument('toggle_optional_que_in_sec_%s' % sec_count, None) == '1' if optional_que_in_sec else None
                mx_que_attempt = int(self.get_body_argument('mx_que_attempt_%s' % sec_count)) if allowed_optional_question else None

                # Conversions 2.
                #   > First convert to float. (This will preserve any default decimals)
                #   > Then check if its integer.
                #       > If integer, then convert to integer
                #       > Else, round the float to 2 decimal places
                try:
                    mark_pos_variations = [float(mp) for mp in mark_pos]
                    mark_neg_variations = [float(mp) for mp in mark_neg]
                except:
                    return self.write("<h1>Invalid marks in section name: %s</h1>" % next(iter(sec_name.values())))
                # Pos Marks check
                for idx_mp, mp in enumerate(mark_pos_variations):
                    if mp < 0:
                        return self.write("<h1>+ve marks cannot be negative.</h1>")
                    else:
                        if mp.is_integer():
                            mark_pos_variations[idx_mp] = int(mp)
                        else:
                            mark_pos_variations[idx_mp] = round(mp, int(os.getenv('MARKS_MAX_DECIMAL_PLACES')))
                # Neg Marks check
                for idx_mn, mn in enumerate(mark_neg_variations):
                    if mn < 0:
                        return self.write("<h1>-ve marks cannot be negative.</h1>")
                    else:
                        if mn.is_integer():
                            mark_neg_variations[idx_mn] = int(mn)
                        else:
                            mark_neg_variations[idx_mn] = round(mn, int(os.getenv('MARKS_MAX_DECIMAL_PLACES')))

                sec_id = uuid4().hex
                # Update sect_data
                L5_DATA['sect_data'][sec_id] = {
                    'max_marks': 0,
                    'q_count': 0,
                    'dist_pos': [],
                    'dist_neg': [],
                    'slug_pos': mark_pos_variations,
                    'slug_neg': mark_neg_variations
                }

                per_sect_qdata = {
                    'sec_id': sec_id,
                    'sec_name': sec_name,
                    'sec_questions': [],
                    'shuffling': shuffling
                }

                if mx_que_attempt is not None:
                    per_sect_qdata["mx_que_attempt"] = mx_que_attempt
                    L5_DATA['sect_data'][sec_id]['mx_que_attempt'] = 0

                if non_comp:
                    per_sect_qdata['non_comp'] = non_comp

                if enable_sec_timing:
                    per_sect_qdata['sec_time'] = sec_time
                # Update qdata
                L5_DATA['qdata']['sec_details'].append(per_sect_qdata)
                # Update answer
                L5_DATA['answer'][sec_id] = dict()

                sec_count += 1

                # Keep a check on max section (the current limit is increased from 10 to 18 because a test "NEET MDS" has 17 sections)
                if sec_count > 18:
                    return self.write("<h1>Total sections cannot be more than 18</h1>")

                # Check if next marks exists
                if self.get_body_argument('mark_pos_%s' % sec_count, None) is None:
                    break

            # Update in database
            L5_DATA['qdata'] = escape.json_encode(L5_DATA['qdata'])
            L5_DATA['sect_data'] = escape.json_encode(L5_DATA['sect_data'])
            L5_DATA['answer'] = escape.json_encode(L5_DATA['answer'])

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Update eg_tests
                    q = "INSERT INTO eg_tests(test_name, qdata, answer, sect_data, duration, section_id) VALUES($1, $2, $3, $4, $5, $6) RETURNING ID;"
                    new_l5_id = await connection.fetchval(q, L5_DATA['test_name'], L5_DATA['qdata'], L5_DATA['answer'], L5_DATA['sect_data'], L5_DATA['duration'], L4_id)
                    self.settings['log'].info(" ## DB_CALL: Create new Test with ID: %s" % new_l5_id)
                    # Update eg_testmeta
                    q = "INSERT INTO eg_test_meta(ID, origin_source, origin_wl_id, visibility, lang_supported) VALUES($1, $2, $3, $4, $5);"
                    await connection.execute(q, new_l5_id, origin_source, self.eg_hosttable_prefix, test_visibilty, escape.json_encode(lang_supported))
                    self.settings['log'].info(" ## DB_CALL: Updated eg_test_meta with new Test ID: %s" % new_l5_id)

            # This redirect behaviour is checked in the handler DynamicTestCreation as a sign of success.
            # In case you modify it please update the logic in that place as well.
            self.redirect("/wl_admin/content/add_test")


class ContentEditTestProperties(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/content/edit_test_properties.html", rdata=self.eg_hosttable_meta)

        if action == "get_taxonomy_exam_name":
            l5_id = int(self.get_argument('l5_id'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name, L4.section_name AS l4_name, L5.test_name AS l5_name,
                        L0.ID AS l0_id, L1.ID AS l1_id, L2.ID AS l2_id, L3.ID AS l3_id, L4.ID AS l4_id, L5.ID AS l5_id
                    FROM eg_tests AS L5
                    INNER JOIN eg_sections AS L4 ON L5.section_id=L4.ID
                    INNER JOIN eg_sections AS L3 ON L3.ID=L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID=L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID=L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID=L1.parent_id
                    WHERE L5.ID=$1;
                    '''
                res = await connection.fetchrow(q, l5_id)
            response_ds = [(res['l0_id'], res['l0_name']), (res['l1_id'], res['l1_name']), (res['l2_id'], res['l2_name']), (res['l3_id'], res['l3_name']), (res['l4_id'], res['l4_name']), (res['l5_id'], res['l5_name'])]
            return self.write_api_response(response_ds)

        if action == 'get_l5_test_details':
            l5_id = int(self.get_argument('l5_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ET.test_name, ET.qdata, ET.duration, ET.sect_data, ETM.custom_features
                    FROM eg_tests AS ET 
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=ET.ID
                    WHERE ET.id=$1 AND ETM.origin_wl_id=$2;
                    '''
                res = await connection.fetchrow(q, l5_id, self.eg_hosttable_prefix)
            data = []
            if res:
                data = [res['test_name'], res['qdata'], res['duration'], res['sect_data'], res['custom_features']]
            self.write_api_response(data)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        if action == 'edit_test_properties':
            l5_id = int(self.get_body_argument('l5_id'))
            test_name = self.get_body_argument('test_name')
            duration = self.get_body_argument('duration')
            sec_ids = self.get_body_arguments('sec_id')
            disable_partial_marking = self.get_body_argument('disable_partial_marking', None) == '1'
            enable_sec_timing = self.get_body_argument('enable_sec_timing', None) == '1'
            show_calculator = self.get_body_argument('show_calculator', None) == '1'
            show_custom_instruction = self.get_body_argument('show_custom_instruction', None) == '1'

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ET.qdata, ET.sect_data, ETM.lang_supported, ETM.custom_features
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=ET.ID
                    WHERE ET.ID=$1 AND ETM.origin_wl_id=$2;
                    '''
                res = await connection.fetchrow(q, l5_id, self.eg_hosttable_prefix)
            # Get l5 test data
            qdata = escape.json_decode(res['qdata'])
            sect_data = escape.json_decode(res['sect_data'])
            lang_supported = escape.json_decode(res['lang_supported'])
            custom_features = escape.json_decode(res['custom_features']) if res['custom_features'] else dict()

            user_aggregated_sec_dataset = dict()
            for sec_id in sec_ids:
                sec_name = {ls: self.get_body_argument('sec_name_%s_%s' % (ls, sec_id)) for ls in lang_supported}
                sec_time = int(self.get_body_argument('sec_time_%s' % sec_id)) if enable_sec_timing else None
                shuffling = not(self.get_body_argument('disable_shuffling_%s' % sec_id, None) == '1')
                try:
                    slug_pos_list = []
                    for sec_max_mark in self.get_body_arguments('max_marks_%s' % sec_id):
                        sec_max_mark = float(sec_max_mark)
                        if sec_max_mark <= 0:
                            return self.write_api_response("", False, "+ve marks cannot be negative or zero in section %s" % sec_name[lang_supported[0]])
                        sec_max_mark = round(sec_max_mark, int(os.getenv('MARKS_MAX_DECIMAL_PLACES')))
                        slug_pos_list.append(sec_max_mark)

                    slug_neg_list = []
                    for sec_neg_mark in self.get_body_arguments('neg_marks_%s' % sec_id):
                        sec_neg_mark = float(sec_neg_mark)
                        if sec_neg_mark < 0:
                            return self.write_api_response("", False, "-ve marks cannot be negative in section %s" % sec_name[lang_supported[0]])
                        sec_neg_mark = round(sec_neg_mark, int(os.getenv('MARKS_MAX_DECIMAL_PLACES')))
                        slug_neg_list.append(sec_neg_mark)
                except:
                    return self.write_api_response("", False, "Invalid marking provided in section %s" % sec_name[lang_supported[0]])

                user_aggregated_sec_dataset[sec_id] = [sec_name, shuffling, sec_time, slug_pos_list, slug_neg_list]

            # Update sec_timing
            qdata['disable_partial_marking'] = disable_partial_marking
            # Update sec_timing
            qdata['sec_timing'] = enable_sec_timing
            # Update Test duration
            qdata['test_time'] = duration
            # Update Show/Hide Calculator
            custom_features['show_calculator'] = show_calculator
            # Update Show/Hide Calculator
            custom_features['show_custom_instruction'] = show_custom_instruction
            # Update Section name and section timing in qdata
            for sec_data in qdata['sec_details']:
                if sec_data['sec_id'] in user_aggregated_sec_dataset:
                    sec_data['sec_name'] = user_aggregated_sec_dataset[sec_data['sec_id']][0]
                    sec_data['shuffling'] = user_aggregated_sec_dataset[sec_data['sec_id']][1]
                    if enable_sec_timing:
                        sec_data['sec_time'] = user_aggregated_sec_dataset[sec_data['sec_id']][2]
                    else:
                        if 'sec_time' in sec_data:
                            # Delete sec_time varaible if present before
                            del sec_data['sec_time']

                    marks_updated = False
                    if sect_data[sec_data['sec_id']]['slug_pos'] != slug_pos_list or sect_data[sec_data['sec_id']]['slug_neg'] != slug_neg_list:
                        marks_updated = True
                        sect_data[sec_data['sec_id']]['slug_pos'] = slug_pos_list
                        sect_data[sec_data['sec_id']]['slug_neg'] = slug_neg_list

            # Encode data so as to store in the database
            qdata = escape.json_encode(qdata)
            sect_data = escape.json_encode(sect_data)
            custom_features = escape.json_encode(custom_features)
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_tests SET test_name = $1, qdata = $2, sect_data = $3, duration = $4 WHERE ID = $5;"
                    await connection.execute(q, test_name, qdata, sect_data, duration, l5_id)
                    if marks_updated:
                        q = "UPDATE eg_test_meta SET custom_features = $1, last_date_marks_updated = NOW() WHERE ID = $2;"
                        await connection.execute(q, custom_features, l5_id)
                    else:
                        q = "UPDATE eg_test_meta SET custom_features = $1, last_updated = NOW() WHERE ID = $2;"
                        await connection.execute(q, custom_features, l5_id)
            self.write_api_response(1)


class AddExamImages(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/customize_website/update_exam_images.html", rdata=self.eg_hosttable_meta)

        # Table query to get image url. If priviledge client then use global exam table(L2 otherwise LL2). For more details go for eg_exam_subscription table
        get_exam_image_q = "LL2.image_url"
        # If previledge user then get image url for global table(eg_exams)
        if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
            get_exam_image_q = "L2.image_url"

        if action == "get_existing_images":
            max_row_per_page = 20
            response_ds = {
                'count': 0,
                'paged_results': [],
                'max_row_per_page': max_row_per_page
            }

            exam_name = self.get_argument('exam_name', None)
            page = int(self.get_argument('page'))
            offset = (page - 1) * max_row_per_page

            ###################################################
            optional_q = []
            optional_q_args = []

            # CASE: exam_name
            if exam_name:
                q = "(L0.exam_name ILIKE ${0} OR L1.exam_name ILIKE ${0} OR L2.exam_name ILIKE ${0})".format(len(optional_q)+1)
                exam_name = '%'+exam_name+'%'
                optional_q.append(q); optional_q_args.append(exam_name)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################
            async with self.settings['pool'].acquire() as connection:
                q_count = '''
                    SELECT COUNT(1)
                    FROM eg_%s_exam_subscription AS LL2
                    INNER JOIN eg_exams AS L2 ON L2.ID = LL2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE %s IS NOT NULL %s
                    ''' % (self.eg_hosttable_prefix, get_exam_image_q, mod_optional_q)

                q_data = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L2.ID AS l2_id, L2.image_url
                    FROM eg_%s_exam_subscription AS LL2
                    INNER JOIN eg_exams AS L2 ON L2.ID = LL2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE %s IS NOT NULL %s
                    ORDER BY L0.exam_name, L1.exam_name, L2.exam_name
                    LIMIT %s OFFSET %s;
                    ''' % (self.eg_hosttable_prefix, get_exam_image_q, mod_optional_q, max_row_per_page, offset)

                paged_results = await connection.fetch(q_data, *optional_q_args)
                count = await connection.fetchval(q_count, *optional_q_args)

            response_ds['paged_results'] = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l2_id'], _['image_url']] for _ in paged_results]
            response_ds['count'] = count

            return self.write_api_response(response_ds)
        
        if action == 'get_missing_images':
            max_row_per_page = 10
            response_ds = {
                'count': 0,
                'paged_results': [],
                'max_row_per_page': max_row_per_page
            }

            exam_name = self.get_argument('exam_name', None)
            page = int(self.get_argument('page'))
            offset = (page - 1) * max_row_per_page

            ###################################################
            optional_q = []
            optional_q_args = []

            # CASE: exam_name
            if exam_name:
                q = "(L0.exam_name ILIKE ${0} OR L1.exam_name ILIKE ${0} OR L2.exam_name ILIKE ${0})".format(len(optional_q)+1)
                exam_name = '%'+exam_name+'%'
                optional_q.append(q); optional_q_args.append(exam_name)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################
            async with self.settings['pool'].acquire() as connection:
                q_count = '''
                    SELECT COUNT(1)
                    FROM eg_%s_exam_subscription AS LL2
                    INNER JOIN eg_exams AS L2 ON L2.ID = LL2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE %s IS NULL %s
                    ''' % (self.eg_hosttable_prefix, get_exam_image_q, mod_optional_q)

                q_data = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L2.ID AS l2_id
                    FROM eg_%s_exam_subscription AS LL2
                    INNER JOIN eg_exams AS L2 ON L2.ID = LL2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE %s IS NULL %s
                    ORDER BY L0.exam_name, L1.exam_name, L2.exam_name LIMIT %s OFFSET %s;
                    ''' % (self.eg_hosttable_prefix, get_exam_image_q, mod_optional_q, max_row_per_page, offset)

                paged_results = await connection.fetch(q_data, *optional_q_args)
                count = await connection.fetchval(q_count, *optional_q_args)

            response_ds['paged_results'] = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l2_id']] for _ in paged_results]
            response_ds['count'] = count

            return self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        def saveFileUsingFileHandle(filehandle):
            base_path = getWhitelabelClientMediaLocation('l2_exam_images', self.eg_hosttable_prefix)
            if not os.path.exists(base_path):
                os.makedirs(base_path)
            filename = filehandle['filename']
            extension = os.path.splitext(filename)[1]
            token = uuid4().hex
            img_filename = token + extension
            file_abspath = "%s/%s" % (base_path, img_filename)
            with open(file_abspath, 'wb') as f:
                f.write(filehandle['body'])
            # Below convention will keep the filenames standardized for direct adressing by URL
            file_abspath = "/" + file_abspath
            return file_abspath

        action = self.get_argument('action', None)

        # # Table query to get image url. If priviledge client then use global exam table(L2 otherwise LL2). For more details go for eg_exam_subscription table
        exam_table_name = "eg_%s_exam_subscription" % self.eg_hosttable_prefix
        if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
            # If previledge client then perform operation on global exam table(eg_exams) 
            exam_table_name = "eg_exams"

        if action == "add_image":
            file_abspath = saveFileUsingFileHandle(self.request.files["l2_file"][0])
            l2_id = int(self.get_body_argument("l2_id"))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE %s
                        SET image_url = $1
                        WHERE ID = $2 RETURNING (
                            SELECT image_url FROM %s WHERE ID = $2
                        );
                        ''' % (exam_table_name, exam_table_name)
                    old_image_url = await connection.fetchval(q, file_abspath, l2_id)
            if old_image_url is not None:
                # This may happen when the user adds image to an existing image
                old_image_url = old_image_url.lstrip("/")   # Remove the starting slash in image path
                os.remove(old_image_url)
            self.write_api_response(1)

        elif action == "del_image":
            l2_id = int(self.get_body_argument("l2_id"))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE %s
                        SET image_url = NULL
                        WHERE ID = $1 RETURNING (
                            SELECT image_url FROM %s WHERE ID = $1
                        );
                        ''' % (exam_table_name, exam_table_name)
                    old_image_url = await connection.fetchval(q, l2_id)
            old_image_url = old_image_url.lstrip("/")       # Remove the starting slash in image path
            os.remove(old_image_url)
            self.write_api_response(1)


class SocialLogin_SSO(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            self.render("wl_admin/settings/social_login_sso.html", rdata=self.eg_hosttable_meta)

        elif action == 'social_login_info':
            allowed_non_file_keys = SETTINGS_META_KEYS['social_login_sso']['card_1']
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key = ANY($2::text[]);"
                resp = await connection.fetch(q, self.eg_hosttable_prefix, allowed_non_file_keys)
            data = {x['meta_key']:x['meta_value'] for x in resp}
            return self.write_api_response(data)

        elif action == 'sso_config_info':
            # Get client SSO data
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT client_sso_login_endpoint, client_cookie_authentication_endpoint, client_login_cookie_name, forgot_password_url, client_api_key, signup_url
                    FROM eg_oauth2_clients WHERE origin_wl_id=$1;
                    '''
                resp = await connection.fetchrow(q, self.eg_hosttable_prefix)
            if resp:
                data = dict()
                wordpress_cookie_name = os.getenv('WORDPRESS_LOGIN_COOKIE_NAME')
                # Add key of "website_framework_choice". This is used by JS to change forms accordingly.
                if wordpress_cookie_name in resp['client_login_cookie_name']:
                    data['website_framework_choice'] = "1"
                else:
                    data['website_framework_choice'] = "0"
                    data.update(dict(resp.items()))
                return self.write_api_response(data)
            else:
                return self.write_api_response("", False, "You haven't been registered for SSO by the administrator.")
        else:
            return self.write_api_response("", False, "Invalid action")


    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        if action == 'social_login_info':
            # Aggregate data
            data = []
            allowed_non_file_keys = SETTINGS_META_KEYS['social_login_sso']['card_1']
            for key in self.request.body_arguments.keys():
                if key not in allowed_non_file_keys:
                    continue
                value = await self.sanitize_input(self.get_body_argument(key))
                data.append([value, key, self.eg_hosttable_prefix])
            # Update data
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_whitelabel_client_meta SET meta_value=$1 WHERE meta_key=$2 AND client_id=$3;"
                    await connection.executemany(q, data)
            # Broadcast to all appservers
            await broadcastUpdate(self.settings['log'], self.eg_hosttable_prefix)
            self.write_api_response(1)

        elif action == 'sso_config_info':
            # Aggregate data
            website_framework = self.get_body_argument('website_framework')
            client_api_key = self.get_body_argument('client_api_key', '').strip()
            client_api_key = client_api_key if client_api_key else None
            forgot_password_url, signup_url = None, None
            if website_framework == '0':
                client_sso_login_endpoint = self.get_body_argument('client_sso_login_endpoint')
                client_login_cookie_name = self.get_body_argument('client_login_cookie_name')
                client_cookie_authentication_endpoint = self.get_body_argument('client_cookie_authentication_endpoint')
                forgot_password_url = self.get_body_argument('forgot_password_url')
                signup_url = self.get_body_argument('signup_url')
            elif website_framework == '1':
                # For wordpress
                wordpress_resource_enpoints = {
                    # Below values can change. Currently they default to the URLS for WordPress plugin developed by EduGorilla.
                    # Currently a similar dictionary is used in the project SSO Provider which also creates client
                    'login_ednpoint': '/wp-json/get-user-data-using-login-credentials/v1/',
                    'cookie_name': os.getenv('WORDPRESS_LOGIN_COOKIE_NAME'),
                    'cookie_endpoint': '/wp-json/get-user-data-using-cookie/v1/'
                }
                # Below is a bad way to obtain the abs path of primary domain. Its kept until the full design is realized.
                primary_domain_abs_path = self.eg_hosttable_meta['fqdn'].split('://')[0] + '://' + '.'.join(self.eg_hosttable_meta['fqdn'].split('.')[-2:])
                # Form the other important keys
                client_sso_login_endpoint = primary_domain_abs_path + wordpress_resource_enpoints['login_ednpoint']
                client_login_cookie_name = wordpress_resource_enpoints['cookie_name']
                client_cookie_authentication_endpoint = primary_domain_abs_path + wordpress_resource_enpoints['cookie_endpoint']
            else:
                return self.write_api_response("", False, "Invalid website_framework !")

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_oauth2_clients
                        SET 
                            client_sso_login_endpoint = $1,
                            client_cookie_authentication_endpoint = $2,
                            client_login_cookie_name = $3,
                            forgot_password_url = $4,
                            client_api_key = $5,
                            signup_url = $6
                        WHERE
                            origin_wl_id=$7;
                        '''
                    await connection.execute(q, client_sso_login_endpoint, client_cookie_authentication_endpoint, client_login_cookie_name, forgot_password_url, client_api_key, signup_url, self.eg_hosttable_prefix)
            self.write_api_response(1)


class DynamicTestCreation(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            self.render("wl_admin/content/dynamic_test_creation.html", rdata=self.eg_hosttable_meta)

        elif action == 'get_l5_lang':
            l5_id = int(self.get_argument('l5_id'))
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT lang_supported FROM eg_test_meta WHERE id=$1;"
                res = await connection.fetchval(q, l5_id)
            self.write_api_response(res)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')

        if action == 'get_l5_data':
            l5_ids = escape.json_decode(self.request.body)
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L5.ID, COALESCE(LL5.test_name, L5.test_name) AS test_name, L5.qdata
                    FROM eg_tests AS L5
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    WHERE L5.ID = ANY($1::int[]);
                    ''' % self.eg_hosttable_prefix
                results = await connection.fetch(q, l5_ids)
            data = {res['id']: [res['test_name'], res['qdata']] for res in results}
            return self.write_api_response(data)

        elif action == 'test_create':
            test_mode = self.get_argument('test_mode', None)
            que_dist_data_json = escape.json_decode(self.get_body_argument('que_dist_data_json'))
            l5_id = self.get_body_argument('l5_id', None)
            que_l5_id_list = list()
            tag_ids_section_wise = dict()
            if test_mode == "que_topic_test":
                tag_ids_section_wise = escape.json_decode(self.get_body_argument('tag_ids_section_wise'))
                for _ in que_dist_data_json:
                    que_l5_id_list.extend(que_dist_data_json[_].keys())
                que_l5_id_list = list(map(int, set(que_l5_id_list)))
            else:
                que_l5_id_list = list(map(int, que_dist_data_json.keys()))

            l4_id = int(self.get_body_argument('L4'))

            optional_q, optional_q_args = [], []
            start_idx_optional_arguments = 3
            if l5_id is None:
                # Create the test by callingexisting handler
                test_creation_url = "%s/wl_admin/content/add_test" % self.eg_hosttable_meta['fqdn']
                async with aiohttp.ClientSession() as session:
                    # We are explicitly preventing redirects as errors are also sent back with 200.
                    # Hence 302 will indirectly signify that test creation was a success
                    resp = await session.post(test_creation_url, data=self.request.body, headers=self.request.headers, allow_redirects=False)
                    if resp.status != 302:
                        return self.write_api_response("", False, "Something went wrong while creating test !")
                # Insert the questions as per the distribution
                # As of now we don't have the id of the newly created test. We depend on the fact that if a test was successfully created,
                # Its name is guaranteed to be unique in that L4. We also narrow down using the "user_id" & "origin_wl_id", and time of creation in past 20 seconds
                test_name = self.get_body_argument('test_name')
                datecreated_range = datetime.utcnow().replace(tzinfo=tz.gettz('UTC')) - timedelta(seconds=20)
                q = "ET.test_name=$%s" % (len(optional_q) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(test_name)
                q = "ETM.date_created >= $%s" % (len(optional_q) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(datecreated_range)
                q = "ETM.origin_source = $%s" % (len(optional_q) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(str(self.current_user))
            else:
                l5_id = int(l5_id)
                q = "ET.ID=$%s" % (len(optional_q) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(l5_id)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            def getNewTopicAndPassageId(section, old_data, data_type):
                # Function to cretae a new id for data in "section" node and return its id
                # This function follows convention used already in database for different data i.e passages and sec_topic.
                # Also it important to make sure that the new_data_id key is always string
                data, new_data_id = section.get(data_type), None
                if data:
                    # Below convention assumes that all id (keys) are integer strings. Whenever this constraint is changed
                    # please update the assumption below.
                    existing_max_data_id = max(map(lambda x: int(x), data.keys()))
                    new_data_id = str(existing_max_data_id + 1)
                else:
                    # We set new_data_id according to old convention followed for passages or sec_topic.
                    new_data_id = '1' if data_type == 'passages' else '0'
                    section[data_type] = dict()
                section[data_type][new_data_id] = old_data
                return new_data_id

            def getNewSolPassageId(sol_passage, dest_sec_id, old_sol_passage_data):
                # Function to cretae a new sol_passage id in "sol_passage[section_id]" node and return its id
                # Convention is to create a sol_passage id that is 1 more than the max value of keys existing in "sol_passage[section_id]"
                # Also it important to make sure that the "new_sol_passage_id" key is always string
                new_sol_passage_id = None
                if dest_sec_id not in sol_passage:
                    sol_passage[dest_sec_id] = dict()

                if sol_passage[dest_sec_id].keys():
                    # Below convention assumes that all "spid" (keys) are integer strings. Whenever this constraint is changed
                    # please update the assumption below.
                    existing_max_spid = max(map(lambda x: int(x), sol_passage[dest_sec_id].keys()))
                    new_sol_passage_id = str(existing_max_spid + 1)
                else:
                    # We choose to return from 1 (as the sol_passage id of the first) and not 0 to keep the idea like we have for primary keys in database
                    sol_passage[dest_sec_id] = dict()
                    new_sol_passage_id = '1'
                sol_passage[dest_sec_id][new_sol_passage_id] = dict()
                for language in lang_supported:
                    sol_passage[dest_sec_id][new_sol_passage_id][language] = ""
                    if language in old_sol_passage_data:
                        sol_passage[dest_sec_id][new_sol_passage_id][language] = old_sol_passage_data[language]
                return new_sol_passage_id
            
            def restructuredQueDistDataJsonForTopicWise(que_dist_data_json):
                '''
                This function is used to recreate the que_dist_data_json dictionary after sorting the qid based on pid and topic tag id.

                We mention the DS of final_restructured_que_dist_data_json is mentioned
                final_restructured_que_dist_data_json = {
                    <sec_index> : {
                        <tag_id>: {
                            <origin_l5_id>: {
                                <origin_sec_id>: {
                                    'destination_section_id': <integer value>,
                                    'allowed_total_option':  <integer value>,
                                    'qid': [
                                        [qid, [+ve marks, -ve marks]],
                                        [qid, [+ve marks, -ve marks]],
                                        [qid, [+ve marks, -ve marks]],
                                        .....
                                    ]
                                }
                            }
                        }
                    }
                }
                '''
                final_restructured_que_dist_data_json = dict()
                for sect_count in que_dist_data_json:
                    que_sec_id_tag_id_and_qid_list_mapping = dict()
                    for origin_l5_id, sec_distribution in que_dist_data_json[sect_count].items():
                        for origin_sec_id in sec_distribution:
                            temp_passage_que_sec_id_tag_id_and_qid_list_mapping = dict()
                            for qid_details in sec_distribution[origin_sec_id]['qid']:
                                que_pid = qid_details[2]
                                que_topic_tag_id = qid_details[3]

                                qid_details = qid_details[:2]   # Store only qid and [+ve marks, --ve marks]

                                if que_topic_tag_id not in que_sec_id_tag_id_and_qid_list_mapping:
                                    que_sec_id_tag_id_and_qid_list_mapping[que_topic_tag_id] = dict()
                                if origin_l5_id not in que_sec_id_tag_id_and_qid_list_mapping[que_topic_tag_id]:
                                    que_sec_id_tag_id_and_qid_list_mapping[que_topic_tag_id][origin_l5_id] = dict()
                                if origin_sec_id not in que_sec_id_tag_id_and_qid_list_mapping[que_topic_tag_id][origin_l5_id]:
                                    que_sec_id_tag_id_and_qid_list_mapping[que_topic_tag_id][origin_l5_id][origin_sec_id] = {
                                        'destination_section_id':sec_distribution[origin_sec_id]['destination_section_id'],
                                        'allowed_total_option':sec_distribution[origin_sec_id]['allowed_total_option'],
                                        'qid': list()
                                    }

                                if que_pid is None:
                                    que_sec_id_tag_id_and_qid_list_mapping[que_topic_tag_id][origin_l5_id][origin_sec_id]['qid'].append(qid_details)
                                else:
                                    if que_pid not in temp_passage_que_sec_id_tag_id_and_qid_list_mapping:
                                        temp_passage_que_sec_id_tag_id_and_qid_list_mapping[que_pid] = dict()
                                    if que_topic_tag_id not in temp_passage_que_sec_id_tag_id_and_qid_list_mapping[que_pid]:
                                        temp_passage_que_sec_id_tag_id_and_qid_list_mapping[que_pid][que_topic_tag_id] = list()
                                    temp_passage_que_sec_id_tag_id_and_qid_list_mapping[que_pid][que_topic_tag_id].append(qid_details)

                            mixed_tag_id_key = 'mixed_tag_id'   # This is a custom key, in this key we stores all qids that have the passage and cover multiple topic tag 
                            for pid_key in temp_passage_que_sec_id_tag_id_and_qid_list_mapping:
                                tag_id_list = list(temp_passage_que_sec_id_tag_id_and_qid_list_mapping[pid_key].keys())
                                if len(tag_id_list) == 1:
                                    temp_tag_id = tag_id_list[0]
                                    for q_ids_list in temp_passage_que_sec_id_tag_id_and_qid_list_mapping[pid_key][temp_tag_id]:
                                        que_sec_id_tag_id_and_qid_list_mapping[temp_tag_id][origin_l5_id][origin_sec_id]['qid'].append(q_ids_list)
                                else:
                                    if mixed_tag_id_key not in que_sec_id_tag_id_and_qid_list_mapping:
                                        que_sec_id_tag_id_and_qid_list_mapping[mixed_tag_id_key] = dict()
                                    if origin_l5_id not in que_sec_id_tag_id_and_qid_list_mapping[mixed_tag_id_key]:
                                        que_sec_id_tag_id_and_qid_list_mapping[mixed_tag_id_key][origin_l5_id] = dict()
                                    if origin_sec_id not in que_sec_id_tag_id_and_qid_list_mapping[mixed_tag_id_key][origin_l5_id]:
                                        que_sec_id_tag_id_and_qid_list_mapping[mixed_tag_id_key][origin_l5_id][origin_sec_id] = {
                                            'destination_section_id':sec_distribution[origin_sec_id]['destination_section_id'],
                                            'allowed_total_option':sec_distribution[origin_sec_id]['allowed_total_option'],
                                            'qid': list()
                                        }
                                    for temp_tag_id in temp_passage_que_sec_id_tag_id_and_qid_list_mapping[pid_key]:
                                        for q_ids_list in temp_passage_que_sec_id_tag_id_and_qid_list_mapping[pid_key][temp_tag_id]:
                                            que_sec_id_tag_id_and_qid_list_mapping[mixed_tag_id_key][origin_l5_id][origin_sec_id]['qid'].append(q_ids_list)
                    final_restructured_que_dist_data_json[sect_count] = que_sec_id_tag_id_and_qid_list_mapping
                return final_restructured_que_dist_data_json

            def copyQuestionFromOriginalReferenceToDestination(origin_l5_id, sec_distribution, test_has_passages, prev_group_code, l2_tag_duplication_list, ques_tag_duplication_list, qp_qc_duplication_list, question_source_location_list, test_has_sol_passages, src_sec_old_pid_new_pid_mapping, src_sec_old_spid_new_spid_mapping):
                '''
                Copy questions from original references to destination.

                Args:
                    sec_distribution (dict):
                        Store the address of the question.
                    test_has_passages (Boolean):
                        This stores the passage status of the test. If pid is not available in any question that is mentioned in sec_distribution. 
                        Then this function will return the test_has_passages which are available in the function parameter.
                        Note: We pass this variable in parameter because when multiple section are available in any test and call this function multiple time.
                              At that time if the previous section had a passage and the next section has not any passage, that time we send this variable as True.

                Returns:
                    Boolean: return that test has passage or not.
                '''
                for origin_sec_id, dist_data in sec_distribution.items():
                    # Check destination section index. Section were created in order of index by the test creation function
                    # Hence we can be certain that questions will be dumped in the correct sections
                    print('>> dist_data', dist_data)
                    dest_sec_index = dist_data['destination_section_id']
                    dest_sec_id = new_l5_ds['qdata']['sec_details'][dest_sec_index]['sec_id']
                    dest_sec_handle = new_l5_ds['qdata']['sec_details'][dest_sec_index]
                    dest_sol_passage = new_l5_ds['sol_passage']
                    if test_mode != "que_topic_test":
                        dest_pos_marks_per_que = new_l5_ds['sect_data'][dest_sec_id]['slug_pos'][0]   # must be edited 
                        dest_neg_marks_per_que = new_l5_ds['sect_data'][dest_sec_id]['slug_neg'][0]   # must be edited 

                    if dest_sec_id not in src_sec_old_pid_new_pid_mapping:
                        src_sec_old_pid_new_pid_mapping[dest_sec_id] = dict()
                    if origin_l5_id not in src_sec_old_pid_new_pid_mapping[dest_sec_id]:
                        src_sec_old_pid_new_pid_mapping[dest_sec_id][origin_l5_id] = dict()
                    if origin_sec_id not in src_sec_old_pid_new_pid_mapping[dest_sec_id][origin_l5_id]:
                        src_sec_old_pid_new_pid_mapping[dest_sec_id][origin_l5_id][origin_sec_id] = dict()

                    if dest_sec_id not in src_sec_old_spid_new_spid_mapping:
                        src_sec_old_spid_new_spid_mapping[dest_sec_id] = dict()
                    if origin_l5_id not in src_sec_old_spid_new_spid_mapping[dest_sec_id]:
                        src_sec_old_spid_new_spid_mapping[dest_sec_id][origin_l5_id] = dict()
                    if origin_sec_id not in src_sec_old_spid_new_spid_mapping[dest_sec_id][origin_l5_id]:
                        src_sec_old_spid_new_spid_mapping[dest_sec_id][origin_l5_id][origin_sec_id] = dict()

                    previous_passage_id = 0
                    for qid in dist_data['qid']:
                        ''' 
                        In case of que_topic_test creation the +ve marks and the -ve marks are sended with the qid in a list 
                        in that case the format of the qid is qid = ['qid', [+ve, -ve]]
                        In other cases the format of the qid is qid = 'qid'
                        '''
                        if test_mode == "que_topic_test":
                            dest_pos_marks_per_que, dest_neg_marks_per_que = qid[1]
                            # separate qid from the list
                            qid = qid[0]
                        # Extract que & ans from origin
                        new_qid_while_conflict_on_dtc =  qid
                        raw_que = marked_l5s_for_duplication[origin_l5_id]['qdata_reformed'][origin_sec_id]['sec_questions'][qid]
                        raw_ans = marked_l5s_for_duplication[origin_l5_id]['answer'][origin_sec_id][qid]
                        que_difficulty_level = raw_que.get('qd_id')
                        if new_qid_while_conflict_on_dtc in [_['qid'] for _ in dest_sec_handle['sec_questions']]:
                            # if this qid is already added then generate a new qid for the same question. 
                            new_qid_while_conflict_on_dtc = uuid4().hex
                            raw_que['qid'] = new_qid_while_conflict_on_dtc
                        # Add passage data if present
                        pid = raw_que.get('pid')
                        if pid:
                            test_has_passages = True
                            if pid not in src_sec_old_pid_new_pid_mapping[dest_sec_id][origin_l5_id][origin_sec_id]:
                                # Extract old passage data
                                old_passage_data = marked_l5s_for_duplication[origin_l5_id]['qdata_reformed'][origin_sec_id]['passages'][pid]
                                # Add this passage into destination section handle, and get the new passage id
                                new_pid = getNewTopicAndPassageId(dest_sec_handle, old_passage_data, 'passages')
                                # Add the new passage id into mapping which we will use to convert into its new id and put a reference in the question node
                                src_sec_old_pid_new_pid_mapping[dest_sec_id][origin_l5_id][origin_sec_id][pid] = new_pid
                            raw_que['pid'] = src_sec_old_pid_new_pid_mapping[dest_sec_id][origin_l5_id][origin_sec_id][pid]
                            if previous_passage_id != src_sec_old_pid_new_pid_mapping[dest_sec_id][origin_l5_id][origin_sec_id][pid]:
                                previous_passage_id = src_sec_old_pid_new_pid_mapping[dest_sec_id][origin_l5_id][origin_sec_id][pid]
                                prev_group_code += 1
                        else:
                            prev_group_code += 1

                        # Add solution passage data if present
                        spid = raw_que.get('spid')
                        if spid:
                            test_has_sol_passages = True
                            if spid not in src_sec_old_spid_new_spid_mapping[dest_sec_id][origin_l5_id][origin_sec_id]:
                                # Extract old passage data
                                old_sol_passage_data = marked_l5s_for_duplication[origin_l5_id]['sol_passage'][origin_sec_id][spid]
                                # Add this passage into destination section handle, and get the new passage id
                                new_spid = getNewSolPassageId(dest_sol_passage, dest_sec_id, old_sol_passage_data)
                                # Add the new passage id into mapping which we will use to convert into its new id and put a reference in the question node
                                src_sec_old_spid_new_spid_mapping[dest_sec_id][origin_l5_id][origin_sec_id][spid] = new_spid
                            raw_que['spid'] = src_sec_old_spid_new_spid_mapping[dest_sec_id][origin_l5_id][origin_sec_id][spid]
                        question_source_location = {
                            'l5_id': origin_l5_id,
                            'sec_id': origin_sec_id,
                            'q_id': qid
                        }
                        question_source_location_list.append([new_l5_ds['id'], dest_sec_id, new_qid_while_conflict_on_dtc, escape.json_encode(question_source_location)])
                        # Update max marks, negative marks, and order sign in destination
                        raw_que['max_marks'] = dest_pos_marks_per_que
                        raw_que['neg_marks'] = dest_neg_marks_per_que
                        if len(dest_sec_handle['sec_questions']):
                            order_sign = [dest_sec_handle['sec_questions'][-1]['order_sign'][0] + 1, prev_group_code]
                        else:
                            order_sign = [0, 0]
                        raw_que['order_sign'] = order_sign
                        for lang_code in lang_supported:
                            que_difficulty_level = int(que_difficulty_level) if que_difficulty_level else None
                            que_template = raw_que['qtmpl']
                            allowed_total_option = len(raw_ans[lang_code][0])
                            l2_tag_duplication_list.append([l2_id, int(origin_l5_id), origin_sec_id, qid, int(lang_code)])
                            ques_tag_duplication_list.append([int(origin_l5_id), origin_sec_id, qid, new_l5_ds['id'], dest_sec_id, int(lang_code), que_difficulty_level, que_template, allowed_total_option, raw_que.get('pid'), new_qid_while_conflict_on_dtc, order_sign[1]])
                            qp_qc_duplication_list.append([int(origin_l5_id), origin_sec_id, qid, new_l5_ds['id'], dest_sec_id, lang_code, True, new_qid_while_conflict_on_dtc])

                        # Update que & ans in destination
                        dest_sec_handle['sec_questions'].append(raw_que)
                        new_l5_ds['answer'][dest_sec_id][new_qid_while_conflict_on_dtc] = raw_ans
                    if dest_sec_id in new_l5_ds['sol_passage']:
                        new_l5_ds['sol_passage'][dest_sec_id] = dest_sol_passage[dest_sec_id]
                return test_has_passages, l2_tag_duplication_list, ques_tag_duplication_list, qp_qc_duplication_list, question_source_location_list, prev_group_code, test_has_sol_passages, src_sec_old_pid_new_pid_mapping, src_sec_old_spid_new_spid_mapping

            async with self.settings['pool'].acquire() as connection:
                # Get ID of newly created test as we don't know it explicitly
                q = '''
                    SELECT ET.ID, ET.qdata, ET.sect_data, ET.answer, ETM.date_created, L2.ID AS l2_id, ETM.lang_supported, ET.sol_passage
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID = ET.section_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                    WHERE ET.section_id = $1 AND  ETM.origin_wl_id = $2 %s;
                    ''' % mod_optional_q
                new_l5_ds = await connection.fetchrow(q, l4_id, self.eg_hosttable_prefix, *optional_q_args)
                if not new_l5_ds:
                    return self.write_api_response("", False, "Created test not found !")

                try:
                    l2_id = new_l5_ds['l2_id']
                    lang_supported = escape.json_decode(new_l5_ds['lang_supported'])
                    new_l5_ds = {
                        'id': new_l5_ds['id'],
                        'qdata': escape.json_decode(new_l5_ds['qdata']),
                        'answer': escape.json_decode(new_l5_ds['answer']),
                        'sect_data': escape.json_decode(new_l5_ds['sect_data']),
                        'lang_supported': escape.json_decode(new_l5_ds['lang_supported']),
                        'sol_passage': escape.json_decode(new_l5_ds['sol_passage']) if new_l5_ds['sol_passage'] else dict()
                    }
                    # Get qdata of tests that were referenced and organize them for quick data access
                    q = "SELECT ID, qdata, sect_data, answer, sol_passage FROM eg_tests WHERE ID=ANY($1::int[]);"
                    selected_l5_nodes_data = await connection.fetch(q, que_l5_id_list)
                    marked_l5s_for_duplication = OrderedDict()
                    for l5_node in selected_l5_nodes_data:
                        qdata_reformed = {
                            sec['sec_id']: {
                                'passages': sec.get('passages', dict()),
                                'sec_topic': sec.get('sec_topic'),
                                'sec_questions': {que['qid']: que for que in sec['sec_questions']}
                            }
                            for sec in escape.json_decode(l5_node['qdata'])['sec_details']
                        }
                        marked_l5s_for_duplication[str(l5_node['id'])] = {
                            'qdata_reformed': qdata_reformed,
                            'answer': escape.json_decode(l5_node['answer']),
                            'sol_passage': escape.json_decode(l5_node['sol_passage']) if l5_node['sol_passage'] else dict()
                        }
                    l2_tag_duplication_list = list()         # Restructuring data into list to use it into query for inserting l2 tags into eg_l2_id_global_question_tags_mapping
                    ques_tag_duplication_list = list()       # Restructuring data into list to use it into query for inserting question rows in eg_global_question_tag_mapping
                    qp_qc_duplication_list = list()          # Restructuring data into list to use it into query for inserting question rows in eg_question_question_pass_tracking, eg_question_quality_check_tracking
                    question_source_location_list = list()   # Restructuring data into list to use it into query for inserting question source location and question destination in row in eg_dtc_question_origin_source
                    test_has_passages = False                # We will use this key to later update the eg_test_meta
                    test_has_sol_passages = False            # We will use this key to later update the eg_test_meta
                    prev_group_code = -1    # Here we declare prev_group_code = -1, because we set the prev_group_code by adding 1

                    '''
                    DS for src_sec_old_pid_new_pid_mapping and src_sec_old_spid_new_spid_mapping:
                    src_sec_old_pid_new_pid_mapping = {
                        des_sec_id: {
                            origin_l5_id: {
                                origin_sec_id: {
                                    origin_pid1: dest_pid1,
                                    origin_pid2: dest_pid2,
                                    ........
                                }
                            }
                        }
                    }

                    src_sec_old_spid_new_spid_mapping = {
                        des_sec_id: {
                            origin_l5_id: {
                                origin_sec_id: {
                                    origin_pid1: dest_pid1,
                                    origin_pid2: dest_pid2,
                                    ........
                                }
                            }
                        }
                    }
                    '''
                    src_sec_old_pid_new_pid_mapping = dict()
                    src_sec_old_spid_new_spid_mapping = dict()
                    if test_mode == "que_topic_test":
                        # Copy questions from original references to destination
                        restructured_que_dist_data_json = restructuredQueDistDataJsonForTopicWise(que_dist_data_json)
                        for sect_count in restructured_que_dist_data_json:
                            # Creating a list with non repeating tag ids for the current sect_count
                            ordered_list_of_unique_tag_ids_in_current_section = []
                            for tag_id in tag_ids_section_wise[sect_count]:
                                if tag_id not in ordered_list_of_unique_tag_ids_in_current_section:
                                    ordered_list_of_unique_tag_ids_in_current_section.append(tag_id)
                            for que_tag_id in ordered_list_of_unique_tag_ids_in_current_section:
                                for origin_l5_id, sec_distribution in restructured_que_dist_data_json[sect_count][que_tag_id].items():
                                    test_has_passages, l2_tag_duplication_list, ques_tag_duplication_list, qp_qc_duplication_list, question_source_location_list, prev_group_code, test_has_sol_passages, src_sec_old_pid_new_pid_mapping, src_sec_old_spid_new_spid_mapping = copyQuestionFromOriginalReferenceToDestination(origin_l5_id, sec_distribution, test_has_passages, prev_group_code, l2_tag_duplication_list, ques_tag_duplication_list, qp_qc_duplication_list, question_source_location_list, test_has_sol_passages, src_sec_old_pid_new_pid_mapping, src_sec_old_spid_new_spid_mapping)
                    else:
                        # Copy questions from original references to destination
                        for origin_l5_id, sec_distribution in que_dist_data_json.items():
                            test_has_passages, l2_tag_duplication_list, ques_tag_duplication_list, qp_qc_duplication_list, question_source_location_list, prev_group_code, test_has_sol_passages, src_sec_old_pid_new_pid_mapping, src_sec_old_spid_new_spid_mapping = copyQuestionFromOriginalReferenceToDestination(origin_l5_id, sec_distribution, test_has_passages, prev_group_code, l2_tag_duplication_list, ques_tag_duplication_list, qp_qc_duplication_list, question_source_location_list, test_has_sol_passages, src_sec_old_pid_new_pid_mapping, src_sec_old_spid_new_spid_mapping)

                    # Sanitize que data, answer data and passage data i.e if newly created test has only one language and these data exist in two languages then delete the extra data.
                    for section in new_l5_ds['qdata']['sec_details']:
                        # Loop over questions to delete extra lang questions
                        for que_node in section['sec_questions']:
                            lang_available = list(que_node['que'].keys())
                            # Get language codes to delete for question
                            lang_delete = list(set(lang_supported) ^ set(lang_available))
                            for lang in lang_delete:
                                # Delete que for language
                                que_node['que'].pop(lang)
                        if test_has_passages and 'passages' in section:
                            # Loop over passages to delete extra lang answers
                            for passage_id in section['passages']:
                                passage = section['passages'][passage_id]
                                lang_available = list(passage.keys())
                                lang_delete = list(set(lang_supported) ^ set(lang_available))
                                for lang in lang_delete:
                                    passage.pop(lang)
                    # Loop over answers to delete extra lang answers
                    for answer_node in new_l5_ds['answer'].values():
                        for answer in answer_node.values():
                            lang_available = list(answer.keys())
                            lang_delete = list(set(lang_supported) ^ set(lang_available))
                            for lang in lang_delete:
                                answer.pop(lang)

                    # Ones everything is done. Update the sec_data and total_question_count for the test
                    total_question_count = 0
                    for sec in new_l5_ds['qdata']['sec_details']:
                        total_question_count += len(sec['sec_questions'])
                        sec_handle = new_l5_ds['sect_data'][sec['sec_id']]
                        sec_handle['q_count'] = len(sec['sec_questions'])
                        sec_handle['dist_pos'] = list()
                        sec_handle['dist_neg'] = list()
                        sec_handle['max_marks'] = 0
                        dist_question_count  = 1
                        dist_pos_count = 1
                        dist_neg_count = 1
                        for que in sec['sec_questions'] :
                            if(not sec_handle['dist_pos']):    # if sec_handle['dist_pos'] is null then append 
                                sec_handle['dist_pos'].append([dist_pos_count, dist_question_count, float(que['max_marks'])])
                            else :
                                '''
                                    check the previous question's positive mark with present question's positive mark 
                                    if both are equal then only update the dist_question_count otherwise append new list 
                                '''
                                if (sec_handle['dist_pos'][-1][2] != float(que['max_marks'])):
                                    sec_handle['dist_pos'].append([dist_pos_count, dist_question_count, float(que['max_marks'])])
                                else :
                                    sec_handle['dist_pos'][-1][1] = dist_question_count

                            if(not sec_handle['dist_neg']):   # if sec_handle['dist_neg'] is null then append 
                                sec_handle['dist_neg'].append([dist_neg_count, dist_question_count, float(que['neg_marks'])])
                            else:
                                '''
                                    check the previous question's negetive mark with present question's negetive mark 
                                    if both are equal then only update the dist_question_count otherwise append new list 
                                '''
                                if (sec_handle['dist_neg'][-1][2] != float(que['neg_marks'])):
                                    sec_handle['dist_neg'].append([dist_neg_count, dist_question_count, float(que['neg_marks'])])
                                else :
                                    sec_handle['dist_neg'][-1][1] = dist_question_count

                            sec_handle['max_marks'] += float(que['max_marks'])
                            dist_question_count += 1
                            dist_pos_count += 1
                            dist_neg_count += 1
                        mx_que_attempt_in_sec = sec.get('mx_que_attempt')
                        if mx_que_attempt_in_sec:
                            mx_mark_for_optional_questions_section_enabled_sec = mx_que_attempt_in_sec * sec_handle['slug_pos'][0]
                            sec_handle['max_marks'] = mx_mark_for_optional_questions_section_enabled_sec
                            sec_handle['mx_que_attempt'] = mx_que_attempt_in_sec
                        new_l5_ds['sect_data'][sec['sec_id']] = sec_handle

                    # Update database
                    new_l5_ds['qdata'] = escape.json_encode(new_l5_ds['qdata'])
                    new_l5_ds['answer'] = escape.json_encode(new_l5_ds['answer'])
                    new_l5_ds['sect_data'] = escape.json_encode(new_l5_ds['sect_data'])
                    new_l5_ds['sol_passage'] = escape.json_encode(new_l5_ds['sol_passage'])
                    async with connection.transaction():
                        # Insert l2 tags into eg_l2_id_global_question_tags_mapping
                        q = '''
                            INSERT INTO eg_l2_id_global_question_tags_mapping(l2_id, que_tag_id)
                                SELECT $1, que_topic_id
                                FROM eg_global_question_tag_mapping
                                WHERE l5_id = $2 AND sec_id = $3 AND q_id = $4 AND lang_id = $5
                            ON CONFLICT (l2_id, que_tag_id) DO NOTHING;
                            '''
                        await connection.executemany(q, l2_tag_duplication_list)
                        # Insert question rows in eg_global_question_tag_mapping
                        q = '''
                            INSERT INTO eg_global_question_tag_mapping (l5_id, sec_id, q_id, que_topic_id, lang_id, difficulty_level, que_template, total_option, que_signature, pid, order_sign_idx_0)
                                SELECT $4, $5, $11, que_topic_id, $6, $7, $8, $9, que_signature, $10, $12
                                FROM eg_global_question_tag_mapping
                                WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = $6;
                            '''
                        await connection.executemany(q, ques_tag_duplication_list)

                        # Insert question rows in eg_question_question_pass_tracking
                        q = '''
                            INSERT INTO eg_%s_question_question_pass_tracking (test_id, sec_id, q_id, lang_code, qp_user_id, qp_date, qp_review_fail_user_id, qp_review_fail_date, qp_review_fail_comment, qp_review_fail_screenshots, status, force_recheck)
                                SELECT $4, $5, $8, lang_code, qp_user_id, qp_date, qp_review_fail_user_id, qp_review_fail_date, qp_review_fail_comment, qp_review_fail_screenshots, status, $7
                                FROM eg_%s_question_question_pass_tracking
                                WHERE test_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_code = $6;
                            ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                        await connection.executemany(q, qp_qc_duplication_list)

                        # Insert question rows in eg_question_quality_check_tracking
                        q = '''
                            INSERT INTO eg_%s_question_quality_check_tracking (test_id, sec_id, q_id, lang_code, qc_user_id, qc_date, qc_review_user_id, qc_review_date, qc_review_fail_comment, qc_review_fail_screenshots, passed_qc_review_fail_user_id, passed_qc_review_fail_date, passed_qc_review_fail_comment, passed_qc_review_fail_screenshots, status, force_recheck)
                                SELECT $4, $5, $8, lang_code, qc_user_id, qc_date, qc_review_user_id, qc_review_date, qc_review_fail_comment, qc_review_fail_screenshots, passed_qc_review_fail_user_id, passed_qc_review_fail_date, passed_qc_review_fail_comment, passed_qc_review_fail_screenshots, status, $7
                                FROM eg_%s_question_quality_check_tracking
                                WHERE test_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_code = $6;
                            ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                        await connection.executemany(q, qp_qc_duplication_list)

                        q = "UPDATE eg_tests SET qdata = $1, answer = $2, sect_data = $3, sol_passage = $4 WHERE ID = $5;"
                        await connection.execute(q, new_l5_ds['qdata'], new_l5_ds['answer'], new_l5_ds['sect_data'], new_l5_ds['sol_passage'], new_l5_ds['id'])

                        q = "INSERT INTO eg_dtc_question_origin_source (dest_l5_id, dest_sec_id, dest_q_id, question_source_location) VALUES($1, $2, $3, $4)"
                        await connection.executemany(q, question_source_location_list)

                        topic_wise_test = True if test_mode == "que_topic_test" else None
                        # Update total_question_count and que_topic_test in eg_test_meta table
                        q = "UPDATE eg_test_meta SET total_question_count = $1, topic_wise_test = $3 WHERE ID = $2;"
                        await connection.execute(q, total_question_count, new_l5_ds['id'], topic_wise_test)

                        if test_has_passages or test_has_sol_passages:
                            # Update "has_passage" and "has_sol_passage" if the test contained passages or explantion passage
                            q = "UPDATE eg_test_meta SET has_passage = $1, has_sol_passage = $2 WHERE ID = $3;"
                            await connection.execute(q, test_has_passages, test_has_sol_passages, new_l5_ds['id'])
                    return self.write_api_response(1, True, "Test Created Successfully !<br>Your newly created test is listed here. Click on render to check & then publish to make it visible on website.")
                except Exception:
                    # Write the exception in the common error file
                    requestHandlerErrorLogging(self, sys.exc_info())
                    # Delete newly created test in case of any exception
                    async with connection.transaction():
                        q = "DELETE FROM eg_test_meta WHERE ID=$1;"
                        await connection.execute(q, new_l5_ds['id'])
                        q = "DELETE FROM eg_tests WHERE ID=$1;"
                        await connection.execute(q, new_l5_ds['id'])
                    return self.write_api_response("", False, "Something went wrong while duplicating question. Deleted temporary created tests !")


class DuplicateCurrentAffairs(BaseHandler):
    @privdomainauthenticated
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            self.render("wl_admin/content/duplicate_current_affairs.html", rdata=self.eg_hosttable_meta)
        
        elif action == 'get_l2s':
            exam_name = self.get_argument('exam_name', None)
            checkbox_filter = self.get_argument('checkbox_filter', None)
            page_no = int(self.get_argument('page_no', 1))

            max_row_per_page = 20
            offset = (page_no - 1) * max_row_per_page
            ###################################################
            optional_q = []
            optional_q_args = []
            start_idx_optional_arguments = 1
            # CASE: exam_name
            if exam_name:
                q = "(L0.exam_name ILIKE ${0} OR L1.exam_name ILIKE ${0} OR L2.exam_name ILIKE ${0})".format(len(optional_q) + start_idx_optional_arguments)
                exam_name = '%'+exam_name+'%'
                optional_q.append(q); optional_q_args.append(exam_name)
            
            # CASE: Selected exams for current affairs duplicate
            if checkbox_filter:
                q = "L2.duplicate_current_affairs"
                optional_q.append(q)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L2.ID AS l2_id, COUNT(1) OVER() AS total_count, L2.current_affairs_marking, L2.duplicate_current_affairs
                    FROM eg_exams AS L2
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    %s
                    LIMIT %s OFFSET %s;
                    '''%(mod_optional_q, max_row_per_page, offset)
                res = await connection.fetch(q, *optional_q_args)

                # Get last updated date from eg_cron_services_log
                q = '''
                    SELECT MAX(ECSL.date_created)::TEXT FROM eg_cron_services_log AS ECSL
                    INNER JOIN eg_cron_services AS ECS ON ECS.ID = ECSL.cron_id
                    WHERE ECS.script_name = $1;
                    '''
                current_affairs_last_update = await connection.fetchval(q, 'duplicateCurrentAffairsL3L4L5.py')
            
            response_ds = {"l2_info": [], 'count': 0}
            if res:
                response_ds['l2_info'] = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l2_id'], _['duplicate_current_affairs'], _['current_affairs_marking']] for _ in res]
                response_ds['count'] = res[0]['total_count']
            response_ds['last_update_date'] = current_affairs_last_update

            return self.write_api_response(response_ds)

    @privdomainauthenticated
    @userAccessByRole
    async def post(self):
        target_l2_id = self.get_body_argument('target_l2_id')
        marking_data = self.get_body_argument('marking_data')
        # Update status for duplicate_current_affairs status
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    UPDATE eg_exams
                    SET duplicate_current_affairs = TRUE, current_affairs_marking = $1
                    WHERE ID = $2;
                    '''
                await connection.execute(q, marking_data, int(target_l2_id))

        self.write_api_response(1)


class RecentExams(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            self.render("wl_admin/content/recent_exams.html", rdata=self.eg_hosttable_meta)

        if action == 'get_l2_exams':
            page_no = int(self.get_argument('page'))
            limit = self.get_argument('limit', None)
            if limit == 'ALL' :
                offset = 0
            else:
                offset = (page_no - 1) * 50
                limit = 50
            response_ds = {
                'count': 0,
                'paged_results': {
                    'exam_data': [],
                    'test_count_data': dict()
                }
            }

            async with self.settings['pool'].acquire() as connection:
                # Inner join needs to be done becuase there are abandoned L2s floating around which needs to be cleaned
                # Ones they are cleaned, we can go with direct count using level 2 checks
                q_data = '''
                    SELECT L2.ID AS l2_id, L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L2.date_created::TEXT, ARRAY_AGG(AAP.package_name) AS package_names, COUNT(1) OVER() as total_count
                    FROM eg_exams AS L2
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID 
                    INNER JOIN eg_exams AS L1 ON L1.ID=L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID=L1.parent_id
                    LEFT JOIN eg_android_app_packages AS AAP ON AAP.l2_id=L2.ID
                    WHERE L2.level=2
                    GROUP BY L2.ID, L1.ID, L0.ID
                    ORDER BY L2.date_created DESC, L2.ID DESC LIMIT %s OFFSET %s;
                    ''' % (self.eg_hosttable_prefix, limit, offset)
                q = '''
                    SELECT L2.ID AS l2_id, COUNT(1) AS l5_count
                    FROM eg_exams AS L2
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID=L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID=L1.parent_id
                    INNER JOIN eg_sections AS L3 ON L3.exam_id=L2.ID
                    INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID = L3.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id=L3.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=L5.ID
                    WHERE L2.level=2 AND ETM.visibility=9 AND ETM.origin_wl_id=$1
                    GROUP BY l2_id;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)

                exam_data = await connection.fetch(q_data)
                if limit != 'ALL':
                    response_ds['count'] = exam_data[0]['total_count']
                test_count = await connection.fetch(q, self.eg_hosttable_prefix)

            response_ds['paged_results']['exam_data'] = [(_['l0_name'], _['l1_name'], _['l2_name'], _['date_created'], _['l2_id'], _['package_names']) for _ in exam_data]
            response_ds['paged_results']['test_count_data'] = { _['l2_id']: _['l5_count'] for _ in test_count }
            self.write_api_response(response_ds)


class ExamsCalendar(BaseHandler):
    def initialize(self):
        # Below are the various events related to the exam
        self.event_type_definition = getExamsCalendarEventTypeDefinition()
        self.events_key_ordered_by_popularity = ['6', '1', '2', '7', '3', '4', '5']

    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        
        if action is None:
            return self.render("wl_admin/content/exams_calendar.html", rdata=self.eg_hosttable_meta)

        if action == 'get_event_details':
            return self.write_api_response({"events": self.event_type_definition, "ordered_events_keys": self.events_key_ordered_by_popularity})

        if action == 'existing_upcoming_exams':
            max_row_per_page = 25
            response_ds = {
                'count': 0,
                'paged_results': [],
                'max_row_per_page': max_row_per_page
            }

            exam_name = self.get_argument('exam_name', None)
            from_date = self.get_argument('from_date')
            to_date = self.get_argument('to_date')
            page = int(self.get_argument('page'))
            event_type_filter = self.get_argument('event_type_filter', None)
            filter_tentative_date = self.get_argument('filter_tentative_date', None)
            offset = (page - 1) * max_row_per_page
            optional_argument_start_idx = 1

            ###################################################
            optional_q, optional_q_args = list(), list()

            # CASE: exam_name
            if exam_name:
                q = "(L0.exam_name ILIKE ${0} OR L1.exam_name ILIKE ${0} OR L2.exam_name ILIKE ${0})".format(len(optional_q) + optional_argument_start_idx)
                exam_name = '%'+exam_name+'%'
                optional_q.append(q); optional_q_args.append(exam_name)
            # CASE: Date
            if from_date:
                q = 'EEC.date_start >= $%s' % (len(optional_q_args) + optional_argument_start_idx)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'EEC.date_end <= $%s' % (len(optional_q_args) + optional_argument_start_idx)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)
            # CASE: event_type_filter
            if event_type_filter:
                # If event_type_filter variable is available it means that we need to filter by the even type recieved from frontend
                event_type_filter = int(event_type_filter)
                q = 'EEC.event_type = $%s' % (len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q); optional_q_args.append(event_type_filter)
            # CASE: filter_tentaive_date
            if filter_tentative_date:
                # If filter_tentative_date variable is available we'll only send exams with tentative_date column as true
                q = 'EEC.tentative_date'
                optional_q.append(q)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################

            # Get data with latest update date and with user name
            async with self.settings['pool'].acquire() as connection:
                q_data = '''
                    SELECT EEC.ID AS exam_calender_id, L2.ID AS l2_id, L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, EEC.event_type::TEXT, 
                    EEC.date_start::TEXT, EEC.date_end::TEXT, EEC.reference_url, (ARRAY_AGG((EU.user_name, ETEC.date_updated) ORDER BY ETEC.date_updated DESC))[1] AS user_and_updated_date, 
                    EEC.tentative_date,  COUNT(1) OVER() AS total_row_count
                    FROM eg_exams_calendar AS EEC
                    INNER JOIN eg_exams AS L2 ON L2.ID = EEC.l2_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    LEFT JOIN eg_tracking_exams_calendar AS ETEC ON ETEC.exam_calender_id = EEC.ID
                    LEFT JOIN eg_%s_users AS EU ON EU.ID = ETEC.user_id
                    %s
                    GROUP BY EEC.ID, L2.ID, L1.ID, L0.ID
                    ORDER BY EEC.date_start, l2_name LIMIT %s OFFSET %s;
                    ''' % (self.eg_hosttable_prefix, mod_optional_q, max_row_per_page, offset)
                res = await connection.fetch(q_data, *optional_q_args)
                count = res[0]['total_row_count'] if res else 0

            response_ds['paged_results'] = [[_['l0_name'], _['l1_name'], _['l2_name'], _['date_start'], _['date_end'], _['exam_calender_id'], _['event_type'], _['reference_url'], _['user_and_updated_date'][0], str(_['user_and_updated_date'][1]), _['tentative_date'], _['l2_id']] for _ in res]
            response_ds['count'] = count
            return self.write_api_response(response_ds)

        if action == 'get_upcoming_exam_data_by_id':
            exam_id = int(self.get_argument('exam_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, EEC.event_type AS event_id, EEC.date_start::TEXT, EEC.date_end::TEXT, EEC.tentative_date, EEC.reference_url
                    FROM eg_exams_calendar AS EEC
                    INNER JOIN eg_exams AS L2 ON L2.ID=EEC.l2_id
                    INNER JOIN eg_exams AS L1 ON L1.ID=L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID=L1.parent_id
                    WHERE EEC.ID=$1;
                    '''
                results = await connection.fetch(q, exam_id)
            response_ds = [[res['l0_name'], res['l1_name'], res['l2_name'], res['date_start'], res['date_end'], res['tentative_date'], res['reference_url'], res['event_id']] for res in results]
            return self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        async def updateL2SinglePageJson(l2_id):
            '''
            Update l2 single page json file with new generated table of Important dates and events
            '''
            file_abspath = "%s/%s/%s.json" % (os.getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH"), self.eg_hosttable_prefix, l2_id)
            if os.path.exists(file_abspath):
                with open(file_abspath, 'r', encoding='utf-8') as f:
                    l2_json_data = f.read()
                l2_json_data = escape.json_decode(l2_json_data)

                for page_data in l2_json_data['page_data']:
                    # Update the HTML in JSON for the heading 'important date'
                    if 'important date' not in page_data['card_title'].lower():
                        continue

                    # Get all the events associated with the current exam
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                            SELECT date_start at time zone '-05:30' AS date_start, date_end at time zone '-05:30' AS date_end, event_type::TEXT, tentative_date
                            FROM eg_exams_calendar
                            WHERE l2_id = $1;
                            '''
                        db_events_data = await connection.fetch(q, l2_id)
                    db_events_data = {_['event_type']: _ for _ in db_events_data}

                    events_html =  ''
                    for event_type in self.events_key_ordered_by_popularity:
                        if event_type not in db_events_data:
                            continue

                        start_date, end_date = db_events_data[event_type]['date_start'].strftime("%a, %b %d,%Y"), db_events_data[event_type]['date_end'].strftime("%a, %b %d,%Y")
                        event_name_date_text = []
                        # Take only single date if start and end date are same and event type
                        if start_date == end_date:
                            if not event_type == '7':
                                event_name_date_text.append([self.event_type_definition[event_type], start_date])
                        else:
                            if event_type in ['4', '5']:
                                # Range format events will be handled here. It means that the events for which the "Start Date" and "Last Date" are supposed to be shown in the same line.
                                event_name_date_text.append([self.event_type_definition[event_type], '%s - %s' % (start_date, end_date)])
                            elif event_type in ['2', '7']:
                                # Special case handling when 'Online Payment' and 'Challan Payment' are both present, and their start dates are same.
                                # In such cases we only show the last date for 'Challan Payment' and both the dates for 'Online Payment' with some text modifications. This is as per the disucssion with DM team.
                                if '7' in db_events_data and '2' in db_events_data and db_events_data['2']['date_start'] == db_events_data['7']['date_start']:
                                    if event_type == '7':
                                        event_name_date_text.append(['Last Date of %s' % self.event_type_definition[event_type], end_date])
                                    else:
                                        event_name_date_text.append(['Start Date of Payment', start_date])
                                        event_name_date_text.append(['Last Date of Online Payment', end_date])

                            if not event_name_date_text:
                                # Control comes here when the "Start Date" and "Last Date" is different, and it was not exclusively handled in the above special cases.
                                event_name_date_text.append(['Start Date of %s' % self.event_type_definition[event_type], start_date])
                                event_name_date_text.append(['Last Date of %s' % self.event_type_definition[event_type], end_date])

                        # Prepare HTML for each events
                        for event_text in event_name_date_text:
                            events_html += '''
                                <tr>
                                    <td><p dir="ltr">&nbsp;%s</p></td>
                                    <td><p dir="ltr" role="presentation">&nbsp;%s</p></td>
                                </tr>
                                ''' % (event_text[0], '%s%s' % (event_text[1], ' (Tentative)' if db_events_data[event_type]['tentative_date'] else ''))

                    events_html_final = '''
                        <table style="border-collapse: collapse; border-color: #CED4D9; border-style: solid;" border="2"><colgroup><col width="293"><col width="283"></colgroup>
                            <tbody>
                                <tr>
                                    <td><p dir="ltr"><strong>&nbsp;Event</strong></p></td>
                                    <td><p dir="ltr"><strong>&nbsp;Event Date</strong></p></td>
                                </tr>
                                %s
                            </tbody>
                        </table>
                        ''' % events_html
                    # Update JSON data
                    page_data['card_desc'] = events_html_final
                    # Break after update the page data
                    break

                # Update the JSON file
                l2_json_data = escape.json_encode(l2_json_data)
                with open(file_abspath, 'w', encoding='utf-8') as f:
                    f.write(l2_json_data)

        action = self.get_argument('action')

        if action == 'create_upcoming_exam':
            l2_id = int(self.get_body_argument('l2_id'))
            reference_url = self.get_body_argument('reference_url')
            event_id = int(self.get_body_argument('event_type'))
            tentaive_exam_date = bool(int(self.get_body_argument('tentative_exam_date')))
            date_start = self.get_body_argument('from_date')
            date_end = self.get_body_argument('to_date')

            # Convert date_start and date_end into a format acceptable by postgresql
            date_start = datetime.strptime(date_start, "%Y-%m-%d %H:%M:%S %z")
            date_end = datetime.strptime(date_end, "%Y-%m-%d %H:%M:%S %z")

            # Below response_ds to make it easy for handling the "true" and "false" cases without writing an "if-else"
            response_ds = {'status': False, 'msg': None}
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Create Upcoming Exam
                    q = 'SELECT COUNT(1) FROM eg_exams_calendar WHERE l2_id = $1 AND event_type = $2'
                    same_event_count = await connection.fetchval(q, l2_id, event_id)
                    if same_event_count == 0:
                        # Update the exam calendar table
                        q = '''
                            INSERT INTO eg_exams_calendar (l2_id, date_start, date_end, tentative_date, reference_url, event_type)
                            VALUES ($1, $2, $3, $4, $5, $6)
                            RETURNING ID;
                            '''
                        exam_id = await connection.fetchval(q, l2_id, date_start, date_end, tentaive_exam_date, reference_url, event_id)

                        # Update the user history table associated with the exam calendar table
                        q = '''
                            INSERT INTO eg_tracking_exams_calendar(user_id, exam_calender_id)
                            VALUES ($1, $2);
                            '''
                        await connection.execute(q, self.current_user, exam_id)
                        response_ds['status'] = True
                        response_ds['msg']="SuccessFully Updated"
                    else:
                        response_ds['status'] = False
                        response_ds['msg'] = "Cannot add! This event already exists."

            # Update Exam events in L2 json file
            await updateL2SinglePageJson(l2_id)

            return self.write_api_response(1, response_ds['status'], response_ds['msg'])

        if action == 'edit_upcoming_exam':
            exam_id = int(self.get_body_argument('exam_id'))
            l2_id = int(self.get_body_argument('l2_id'))
            reference_url = self.get_body_argument('reference_url')
            event_type = int(self.get_body_argument('event_type'))
            tentaive_exam_date = bool(int(self.get_body_argument('tentative_exam_date')))
            date_start = self.get_body_argument('from_date')
            date_end = self.get_body_argument('to_date')

            # Convert date_start and date_end into a format acceptable by postgresql
            date_start = datetime.strptime(date_start, "%Y-%m-%d %H:%M:%S %z")
            date_end = datetime.strptime(date_end, "%Y-%m-%d %H:%M:%S %z")

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Create Upcoming Exam
                    q = "UPDATE eg_exams_calendar SET date_start=$1, date_end=$2, tentative_date=$3, reference_url=$4, event_type=$5 WHERE ID=$6;"
                    await connection.fetchval(q, date_start, date_end, tentaive_exam_date, reference_url, event_type, exam_id)
                    # Create a record of user who has created upcoming exam
                    q = '''
                        INSERT INTO eg_tracking_exams_calendar(user_id, exam_calender_id)
                        VALUES ($1, $2);
                        '''
                    await connection.execute(q, self.current_user, exam_id)

            # Update Exam events in L2 json file
            await updateL2SinglePageJson(l2_id)

            return self.write_api_response(1, True, "Successfully Updated")


# Handler for question pass history page
class ActivityHistory(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/content/show_history.html", rdata=self.eg_hosttable_meta)

        elif action == 'question_pass_history':
            test_id = int(self.get_argument('test_id'))
            from_date = self.get_argument('from_date', None)
            to_date = self.get_argument('to_date', None)
            user_email = self.get_argument('user_email', None)
            show_qp_review_fail = self.get_argument('show_fail', None)
            page_no = int(self.get_argument('page', 1))

            limit = 20
            offset = (page_no - 1) * limit

            if show_qp_review_fail:
                show_qp_review_fail = int(show_qp_review_fail)
            
            optional_q = []; optional_q_args = []; show_qp_review_fail_optional_q = []; date_optional_q = []
            # Start index of optional arguments
            optional_argument_start_idx = 5
            # CASE: date
            if from_date:
                q = 'EQQPT.qp_date >= $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                # Check for show_qp_review_fail and add optional query for fail date
                if show_qp_review_fail:
                    show_qp_review_fail_q = 'EQQPT.qp_review_fail_date >= $%s ' % str(len(optional_q_args) + optional_argument_start_idx)
                    show_qp_review_fail_optional_q.append(show_qp_review_fail_q)
                date_optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'EQQPT.qp_date <= $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                # Check for show_qp_review_fail and add optional query for fail date
                if show_qp_review_fail:
                    show_qp_review_fail_q = 'EQQPT.qp_review_fail_date <= $%s ' % str(len(optional_q_args) + optional_argument_start_idx)
                    show_qp_review_fail_optional_q.append(show_qp_review_fail_q)
                date_optional_q.append(q); optional_q_args.append(to_date)
            
            # Prepair query for final date
            show_qp_review_fail_mod_q = ' AND '.join(show_qp_review_fail_optional_q)
            date_q = ' AND '.join(date_optional_q)
            if show_qp_review_fail_mod_q:
                final_date_q = '((%s) OR (%s))' % (date_q, show_qp_review_fail_mod_q)
            else:
                qp_status_q = '%sEQQPT.status = TRUE' % (' AND ' if date_q else '')
                final_date_q = ' %s%s ' % (date_q if date_q else '', qp_status_q if not show_qp_review_fail else '')
            # append final date query into optional_q
            if final_date_q.strip():
                optional_q.append(final_date_q)

            # CASE: user email
            if user_email:
                q = 'EU.user_email = $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q); optional_q_args.append(user_email)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            
            async with self.settings['pool'].acquire() as connection:
                # Get history. The query is written such that data can be obtained only if the test is owned by the client.
                q = '''
                    SELECT EU.user_name, EQQPT.qp_date::TEXT, EQQPT.q_id, EQQPT.sec_id, EQQPT.qp_review_fail_date::TEXT, EQQPT.lang_code, COUNT(1) OVER() AS total_count, EU.user_email
                    FROM eg_%s_question_question_pass_tracking AS EQQPT
                    INNER JOIN eg_%s_users AS EU ON EU.ID = EQQPT.qp_user_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = EQQPT.test_id
                    WHERE EQQPT.test_id = $1 AND ETM.origin_wl_id = $2
                    %s
                    ORDER BY EQQPT.qp_date DESC OFFSET $3 LIMIT $4;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q)
                qp_history = await connection.fetch(q, test_id, self.eg_hosttable_prefix, offset, limit, *optional_q_args)

                total_count = 0
                qdata = None
                if qp_history:
                    q = "SELECT qdata FROM eg_tests WHERE ID = $1;"
                    qdata = await connection.fetchval(q, test_id)
                    total_count = qp_history[0]['total_count']

            # We are computing the mapping in server itself to prevent leaking "qdata"
            sec_id_name_mapping, qid_number_mapping = dict(), dict()
            if qdata is not None:
                qdata = escape.json_decode(qdata)
                for sec_node in qdata['sec_details']:
                    sec_id, sec_name = sec_node['sec_id'], sorted(sec_node['sec_name'].items(), key=lambda x: x[0])[0][1]
                    sec_id_name_mapping[sec_id] = sec_name
                    for idx, que in enumerate(sec_node['sec_questions']):
                        qid_number_mapping[sec_id + '_' + que['qid']] = idx + 1

            # Prepare history DS
            qp_history_data = list(map(lambda row: [row['user_name'], row['user_email'], row['sec_id'], row['q_id'], row['qp_date'], row['lang_code'], row['qp_review_fail_date']], qp_history))

            # Prepare response
            response_ds = {
                'total_count': total_count,
                'history_data': qp_history_data,
                'sec_id_name_mapping': sec_id_name_mapping,
                'qid_number_mapping': qid_number_mapping
            }
            # Send repsonse
            return self.write_api_response(response_ds)

        elif action == 'qc_history':
            test_id = int(self.get_argument('test_id'))
            from_date = self.get_argument('from_date', None)
            to_date = self.get_argument('to_date', None)
            user_email = self.get_argument('user_email', None)
            show_qc_review_fail = self.get_argument('show_fail', None)
            page_no = int(self.get_argument('page', 1))

            limit = 20
            offset = (page_no - 1) * limit

            if show_qc_review_fail:
                show_qc_review_fail = int(show_qc_review_fail)
            
            optional_q = []; optional_q_args = []; show_qc_review_fail_optional_q = []; date_optional_q = []
            optional_argument_start_idx = 5
            # CASE: date
            if from_date:
                q = 'EQQCT.qc_date >= $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                # Check for show_qc_review_fail and add optional query for fail date
                if show_qc_review_fail:
                    show_qc_review_fail_q = 'EQQCT.qc_review_date >= $%s ' % str(len(optional_q_args) + optional_argument_start_idx)
                    show_qc_review_fail_optional_q.append(show_qc_review_fail_q)
                date_optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'EQQCT.qc_date <= $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                # Check for show_qc_review_fail and add optional query for fail date
                if show_qc_review_fail:
                    show_qc_review_fail_q = 'EQQCT.qc_review_date <= $%s ' % str(len(optional_q_args) + optional_argument_start_idx)
                    show_qc_review_fail_optional_q.append(show_qc_review_fail_q)
                date_optional_q.append(q); optional_q_args.append(to_date)
            
            # Prepair query for final date
            show_qc_review_fail_mod_q = ' AND '.join(show_qc_review_fail_optional_q)
            date_q = ' AND '.join(date_optional_q)
            if show_qc_review_fail_mod_q:
                final_date_q = '((%s) OR (%s))' % (date_q, show_qc_review_fail_mod_q)
            else:
                qc_status_q = '%sEQQCT.status = TRUE' % (' AND ' if date_q else '')
                final_date_q = ' %s%s ' % (date_q if date_q else '', qc_status_q if not show_qc_review_fail else '')
            # append final date query into optional_q
            if final_date_q.strip():
                optional_q.append(final_date_q)

            # CASE: user email
            if user_email:
                q = 'EU.user_email = $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q); optional_q_args.append(user_email)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            
            async with self.settings['pool'].acquire() as connection:
                # Get history. The query is written such that data can be obtained only if the test is owned by the client.
                q = '''
                    SELECT EU.user_name, EQQCT.qc_date::TEXT, EQQCT.q_id, EQQCT.sec_id, EQQCT.qc_review_date::TEXT, EQQCT.lang_code, COUNT(1) OVER() AS total_count, EU.user_email
                    FROM eg_%s_question_quality_check_tracking AS EQQCT
                    INNER JOIN eg_%s_users AS EU ON EU.ID = EQQCT.qc_user_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = EQQCT.test_id
                    WHERE EQQCT.test_id = $1 AND ETM.origin_wl_id = $2
                    %s
                    ORDER BY EQQCT.qc_review_date OFFSET $3 LIMIT $4;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q)
                qc_pass_history = await connection.fetch(q, test_id, self.eg_hosttable_prefix, offset, limit, *optional_q_args)

                total_count = 0
                qdata = None
                if qc_pass_history:
                    q = "SELECT qdata FROM eg_tests WHERE ID = $1;"
                    qdata = await connection.fetchval(q, test_id)
                    total_count = qc_pass_history[0]['total_count']

            # We are computing the mapping in server itself to prevent leaking "qdata"
            sec_id_name_mapping, qid_number_mapping = dict(), dict()
            if qdata is not None:
                qdata = escape.json_decode(qdata)
                for sec_node in qdata['sec_details']:
                    sec_id, sec_name = sec_node['sec_id'], sorted(sec_node['sec_name'].items(), key=lambda x: x[0])[0][1]
                    sec_id_name_mapping[sec_id] = sec_name
                    for idx, que in enumerate(sec_node['sec_questions']):
                        qid_number_mapping[sec_id + '_' + que['qid']] = idx + 1

            # Prepare history DS
            qc_pass_history_data = list(map(lambda row: [row['user_name'], row['user_email'], row['sec_id'], row['q_id'], row['qc_date'], row['lang_code'], row['qc_review_date']], qc_pass_history))

            # Prepare response
            response_ds = {
                'total_count': total_count,
                'history_data': qc_pass_history_data,
                'sec_id_name_mapping': sec_id_name_mapping,
                'qid_number_mapping': qid_number_mapping
            }
            # Send repsonse
            return self.write_api_response(response_ds)

        elif action == 'qa_history':
            test_id = int(self.get_argument('test_id'))
            sec_id = self.get_argument('sec_id', None)
            q_id = self.get_argument('q_id', None)
            from_date = self.get_argument('from_date', None)
            to_date = self.get_argument('to_date', None)
            user_email = self.get_argument('user_email', None)
            show_qa_review_fail = self.get_argument('show_fail', None)
            page_no = int(self.get_argument('page', 1))

            limit = 20
            offset = (page_no - 1) * limit

            if show_qa_review_fail:
                show_qa_review_fail = int(show_qa_review_fail)
            
            optional_q = []; optional_q_args = []
            optional_argument_start_idx = 5
            # CASE: date
            if from_date:
                q = 'EQQCT.qc_review_date >= $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'EQQCT.qc_review_date <= $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)

            # CASE: user email
            if user_email:
                q = 'EU.user_email = $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q); optional_q_args.append(user_email)

            # CASE: section id
            if sec_id:
                q = 'EQQCT.sec_id=$%s' % (len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append(sec_id)
            
            # CASE: question id
            if q_id:
                q = 'EQQCT.q_id=$%s' % (len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append(q_id)

            if not show_qa_review_fail:
                optional_q.append('EQQCT.status = TRUE')

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            
            async with self.settings['pool'].acquire() as connection:
                # Get history. The query is written such that data can be obtained only if the test is owned by the client.
                q = '''
                    SELECT EU.user_name, EQQCT.qc_date::TEXT, EQQCT.q_id, EQQCT.sec_id, EQQCT.qc_review_date::TEXT, EQQCT.lang_code, COUNT(1) OVER() AS total_count, EQQCT.status, EU.user_email
                    FROM eg_%s_question_quality_check_tracking AS EQQCT
                    INNER JOIN eg_%s_users AS EU ON EU.ID = EQQCT.qc_review_user_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = EQQCT.test_id
                    WHERE EQQCT.test_id = $1 AND ETM.origin_wl_id = $2
                    %s
                    ORDER BY EQQCT.qc_date DESC OFFSET $3 LIMIT $4;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q)
                qa_pass_history = await connection.fetch(q, test_id, self.eg_hosttable_prefix, offset, limit, *optional_q_args)
                
                total_count = 0
                qdata = None
                if qa_pass_history:
                    q = "SELECT qdata FROM eg_tests WHERE ID = $1;"
                    qdata = await connection.fetchval(q, test_id)
                    total_count = qa_pass_history[0]['total_count']

            # We are computing the mapping in server itself to prevent leaking "qdata"
            sec_id_name_mapping, qid_number_mapping = dict(), dict()
            if qdata is not None:
                qdata = escape.json_decode(qdata)
                for sec_node in qdata['sec_details']:
                    sec_id, sec_name = sec_node['sec_id'], sorted(sec_node['sec_name'].items(), key=lambda x: x[0])[0][1]
                    sec_id_name_mapping[sec_id] = sec_name
                    for idx, que in enumerate(sec_node['sec_questions']):
                        qid_number_mapping[sec_id + '_' + que['qid']] = idx + 1

            # Prepare history DS
            qa_pass_history_data = list(map(lambda row: [row['user_name'], row['user_email'], row['sec_id'], row['q_id'], row['qc_review_date'], row['lang_code'], row['qc_review_date'] if not row['status'] else None], qa_pass_history))

            # Prepare response
            response_ds = {
                'total_count': total_count,
                'history_data': qa_pass_history_data,
                'sec_id_name_mapping': sec_id_name_mapping,
                'qid_number_mapping': qid_number_mapping
            }
            # Send repsonse
            return self.write_api_response(response_ds)

        if action == 'test_edit_history':
            test_id = int(self.get_argument('test_id'))
            sec_id = self.get_argument('sec_id', None)
            q_id = self.get_argument('q_id', None)
            from_date = self.get_argument('from_date', None)
            to_date = self.get_argument('to_date', None)
            user_email = self.get_argument('user_email', None)
            page_no = int(self.get_argument('page', 1))

            limit = 20
            offset = (page_no - 1) * limit
            optional_q = []; optional_q_args = []
            optional_argument_start_idx = 5

            # CASE: date
            if from_date:
                q = 'QIA.date_created >= $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'QIA.date_created <= $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)

            # CASE: section id
            if sec_id:
                q = 'QIA.sec_id=$%s' % (len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append(sec_id)
            # CASE: question id
            if q_id:
                q = 'QIA.q_id=$%s' % (len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append(q_id)

            # CASE: user email
            if user_email:
                q = 'EU.user_email = $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q); optional_q_args.append(user_email)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            
            async with self.settings['pool'].acquire() as connection:
                # Get test edit history. The query is written such that data can be obtained only if the test is owned by the client.
                q = '''
                    SELECT EU.user_name, QIA.date_created::TEXT, QIA.q_id, QIA.sec_id, COUNT(1) OVER() AS total_count, QIA.lang_code, EU.user_email
                    FROM eg_%s_question_input_analytics AS QIA
                    INNER JOIN eg_%s_users AS EU ON EU.ID = QIA.user_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = QIA.test_id
                    WHERE QIA.test_id = $1 AND ETM.origin_wl_id = $2
                    %s
                    ORDER BY QIA.date_created DESC OFFSET $3 LIMIT $4;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q)
                test_edit_history = await connection.fetch(q, test_id, self.eg_hosttable_prefix, offset, limit, *optional_q_args)

                total_count = 0
                qdata = None
                if test_edit_history:
                    q = "SELECT qdata FROM eg_tests WHERE ID = $1;"
                    qdata = await connection.fetchval(q, test_id)
                    total_count = test_edit_history[0]['total_count']

            # We are computing the mapping in server itself to prevent leaking "qdata"
            sec_id_name_mapping, qid_number_mapping = dict(), dict()
            if qdata is not None:
                qdata = escape.json_decode(qdata)
                for sec_node in qdata['sec_details']:
                    sec_id, sec_name = sec_node['sec_id'], sorted(sec_node['sec_name'].items(), key=lambda x: x[0])[0][1]
                    sec_id_name_mapping[sec_id] = sec_name
                    for idx, que in enumerate(sec_node['sec_questions']):
                        qid_number_mapping[sec_id + '_' + que['qid']] = idx + 1

            # Prepare edit history DS
            edit_history = list(map(lambda row: [row['user_name'], row['user_email'], row['sec_id'], row['q_id'], row['date_created'], row['lang_code']], test_edit_history))

            # Prepare response
            response_ds = {
                'total_count': total_count,
                'history_data': edit_history,
                'sec_id_name_mapping': sec_id_name_mapping,
                'qid_number_mapping': qid_number_mapping
            }
            # Send repsonse 
            return self.write_api_response(response_ds)

        elif action == 'question_delete_history':
            test_id = int(self.get_argument('test_id'))
            from_date = self.get_argument('from_date', None)
            to_date = self.get_argument('to_date', None)
            user_email = self.get_argument('user_email', None)
            page_no = int(self.get_argument('page', 1))
            
            limit = 20
            offset = (page_no - 1) * limit
            optional_q = []; optional_q_args = []
            optional_argument_start_idx = 4
            
            if user_email:
                q = 'EU.user_email = $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q); optional_q_args.append(user_email)

            if from_date:
                q = 'ETD.date_created >= $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
                
            if to_date:
                q = 'ETD.date_created <= $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)

            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""
            
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COUNT(1) OVER() AS total_count, ETD.que_index, EU.user_name, EU.user_email, ETD.sec_id, ETD.date_created::TEXT
                    FROM eg_tracking_question_deletion as ETD
                    INNER JOIN eg_1_users AS EU ON EU.ID = ETD.user_id
                    WHERE ETD.l5_id = $1 %s
                    OFFSET $2 LIMIT $3
                    '''% (mod_optional_q)
                question_delete_history = await connection.fetch(q, test_id, offset, limit, *optional_q_args)
               
                total_count = 0
                qdata = None
                if question_delete_history:
                        q = "SELECT qdata FROM eg_tests WHERE ID = $1;"
                        qdata = await connection.fetchval(q, test_id)
                        total_count = question_delete_history[0]['total_count']
                      
            sec_id_name_mapping = dict()
            if qdata is not None:
                qdata = escape.json_decode(qdata)
                for sec_node in qdata['sec_details']:
                    sec_id, sec_name = sec_node['sec_id'], sorted(sec_node['sec_name'].items(), key=lambda x: x[0])[0][1]
                    sec_id_name_mapping[sec_id] = sec_name
                        
            db_result_question_delete_history = list(map(lambda row: [row['user_name'], row['user_email'], row['date_created'], row['que_index'] + 1, row['sec_id']], question_delete_history))   
            # Prepare response
            response_ds = {
                'total_count': total_count,
                'delete_history_data': db_result_question_delete_history,
                'sec_id_name_mapping': sec_id_name_mapping,
            }
            # Send repsonse
            return self.write_api_response(response_ds)

class CurrentAffairs(BaseHandler):
    '''
    This handler is to fetch the existing current affairs & add, edit and delete current affairs
    '''
    @userAccessByRole
    async def get(self):
        '''
        The jobs are distingused by 'action' query argument. These are
            1. If there is no action argument present in query string then render the current affairs ui.
            2. If the value of action is 'get_all_current_affairs' then fetch the existing current affairs.
            3. If the value of action is 'get_single_current_affair_by_id' then fetch the details of a single current affair.
        '''
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/customize_website/current_affairs.html", rdata=self.eg_hosttable_meta)

        elif action == 'get_all_current_affairs':
            page = int(self.get_argument('page', 1))
            max_row_per_page = 10
            offset = (page - 1) * max_row_per_page
            response_ds = {
                'total_count': 0,
                'data': []
            }

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) OVER() AS total_count, ID, title, date_created::TEXT FROM eg_current_affairs ORDER BY date_created OFFSET $1 LIMIT $2;"
                res = await connection.fetch(q, offset, max_row_per_page)
            if res:
                response_ds['total_count'] = res[0]['total_count']
                response_ds['data'] = [ [_['id'], _['title'], _['date_created']] for _ in res ]

            return self.write_api_response(response_ds)
        
        elif action == 'get_single_current_affair_by_id':
            current_affair_id = int(self.get_argument('id'))
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT title, content, date_created::TEXT FROM eg_current_affairs WHERE ID=$1;"
                res = await connection.fetchrow(q, current_affair_id)
            if res:
                response_ds = dict(res)
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "Invalid current affair id!")
        
        else:
            return self.write_api_response("", False, "Invalid request!")

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action', None)

        if action == 'add_edit_current_affair':
            '''
            Add or edit current affairs distingushed by current_affair_id
            if current_affair_id is present then update current affair else insert
            '''
            current_affair_id = self.get_body_argument('current_affair_id', None)
            if current_affair_id:
                current_affair_id = int(current_affair_id)
            title = self.get_body_argument('title')
            content = self.get_body_argument('content')
            origin_source = 'manual'

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if current_affair_id:
                        q = "UPDATE eg_current_affairs SET title=$1, content=$2 WHERE ID=$3;"
                        await connection.execute(q, title, content, current_affair_id)
                    else:
                        q = "INSERT INTO eg_current_affairs (title, content, origin_source, origin_wl_id) VALUES ($1, $2, $3, $4);"
                        await connection.execute(q, title, content, origin_source, self.eg_hosttable_prefix)
            return self.write_api_response(1)

        elif action == 'delete_current_affair':
            # Delete a single current affair
            current_affair_id = int(self.get_body_argument('current_affair_id'))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_current_affairs WHERE ID=$1;"
                    await connection.execute(q, current_affair_id)
            
            return self.write_api_response(1)

        else:
            return self.write_api_response("", False, "Invalid request!")

class CurrentNews(BaseHandler):
    @userAccessByRole
    async def get(self):
        '''
        The jobs are distingused by 'action' query argument. These are
            1. If there is no action argument present in query string then render the current news ui.
            2. If the value of action is 'get_all_current_news' then fetch the existing current news.
            3. If the value of action is 'get_all_current_news' then fetch the existing current news.
            4. If the value of action is 'get_single_current_news_by_id' then fetch the details of a single current news.
        '''
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/customize_website/current_news.html", rdata=self.eg_hosttable_meta)
        
        elif action == 'get_all_current_news_categories':
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT ID, category FROM eg_current_news_categories ORDER BY ID;'
                res = await connection.fetch(q)
            response_ds = [[_['id'], _['category']] for _ in res]
            return self.write_api_response(response_ds)
        
        elif action == 'get_all_current_news':
            category_id = self.get_argument('category_id', None)
            page = int(self.get_argument('page', 1))
            max_row_per_page = 10
            offset = (page - 1) * max_row_per_page
            
            optional_q = []; optional_q_args = []
            if category_id:
                category_id = int(category_id)
                q = 'ECNM.category_id=${0}'.format(len(optional_q)+1)
                optional_q.append(q); optional_q_args.append(category_id)
            
            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            response_ds = {
                'total_count': 0,
                'data': []
            }
            
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COUNT(1) OVER() AS total_count, ECN.ID, ECN.title, ECN.content, ECN.image, ECN.date_created::TEXT
                    FROM eg_current_news AS ECN
                    INNER JOIN eg_current_news_meta AS ECNM ON ECNM.ID=ECN.ID
                    INNER JOIN eg_current_news_categories AS ECNC ON ECNC.ID=ECNM.category_id
                    %s
                    ORDER BY ECN.date_created DESC
                    OFFSET %s LIMIT %s
                    ''' % (mod_optional_q, offset, max_row_per_page)
                res = await connection.fetch(q, *optional_q_args)

            if res:
                response_ds['total_count'] = res[0]['total_count']
                response_ds['data'] = [[_['id'], _['title'], _['content'], _['date_created']] for _ in res]

            return self.write_api_response(response_ds)

        elif action == 'get_single_current_news_by_id':
            current_news_id = self.get_argument('id', None)
            if current_news_id:
                current_news_id = int(current_news_id)
            else:
                return self.write_api_response("", False, "Current news id is missing!")
            
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ECN.title, ECN.content, ECN.image, ECN.date_created::TEXT, ECNM.category_id, ARRAY_AGG(ECNLM.l0_id) AS l0_ids, ECNM.full_article_source
                    FROM eg_current_news AS ECN
                    INNER JOIN eg_current_news_meta AS ECNM ON ECNM.ID=ECN.ID
                    INNER JOIN eg_current_news_categories AS ECNC ON ECNC.ID=ECNM.category_id
                    INNER JOIN eg_current_news_l0_id_map AS ECNLM ON ECNLM.current_news_id=ECN.ID
                    WHERE ECN.ID=$1
                    GROUP BY (ECN.ID, ECNM.ID);
                    '''
                res = await connection.fetchrow(q, current_news_id)
            if res:
                response_ds = dict(res)
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "Invalid current news id!")
        
        else:
            return self.write_api_response("", False, "Invalid request!")

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action', None)

        if action == 'add_edit_current_news':
            '''
            Add or edit current news distingushed by current_news_id
            if current_news_id is present then update current news else insert
            '''
            current_news_id = self.get_body_argument('current_news_id', None)
            if current_news_id:
                current_news_id = int(current_news_id)
            title = self.get_body_argument('title')
            content = self.get_body_argument('content')
            category_id = int(self.get_body_argument('category_id'))
            l0_ids = self.get_body_arguments('l0_ids')
            full_article_source_name = self.get_body_argument('full_article_source_name', None)
            full_article_source_link = self.get_body_argument('full_article_source_link', None)
            
            full_article_source = dict()
            if full_article_source_name:
                full_article_source['name'] = full_article_source_name
            if full_article_source_name:
                full_article_source['link'] = full_article_source_link
            full_article_source = escape.json_encode(full_article_source)
            
            origin_source = 'manual'

            # "Save new image" / "Re-use existing image URL"
            if 'current_news_img' in self.request.files:
                # If image was changed / uploaded then save the file
                file_handle = self.request.files['current_news_img'][0]
                img_abs_path = saveImageFileUsingFileHandle("current_news", self.eg_hosttable_prefix, file_handle)
            else:
                # Re-use the old URL if the image wasn't changed
                img_abs_path = self.get_body_argument('old_image_url', None)

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if current_news_id:
                        q = "DELETE FROM eg_current_news_l0_id_map WHERE current_news_id=$1;"
                        await connection.execute(q, current_news_id)
                        q = "UPDATE eg_current_news SET title=$1, content=$2, image=$3 WHERE ID=$4;"
                        await connection.execute(q, title, content, img_abs_path, current_news_id)
                        q = "UPDATE eg_current_news_meta SET category_id=$1, full_article_source=$2;"
                        await connection.execute(q, category_id, full_article_source)
                    
                    else:
                        q = "INSERT INTO eg_current_news (title, content, image) VALUES ($1, $2, $3) RETURNING ID;"
                        current_news_id = await connection.fetchval(q, title, content, img_abs_path)
                        q = "INSERT INTO eg_current_news_meta (ID, category_id, full_article_source, origin_source, origin_wl_id) VALUES ($1, $2, $3, $4, $5);"
                        await connection.execute(q, current_news_id, category_id, full_article_source, origin_source, self.eg_hosttable_prefix)
                    
                    current_news_l0_ids = [[current_news_id, int(x)] for x in l0_ids]
                    q = "INSERT INTO eg_current_news_l0_id_map (current_news_id, l0_id) VALUES ($1, $2);"
                    await connection.executemany(q, current_news_l0_ids)
            
            return self.write_api_response(1)

        elif action == 'delete_current_news':
            # Delete a single current news
            current_news_id = int(self.get_body_argument('current_news_id'))
            
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_current_news_l0_id_map WHERE current_news_id=$1;"
                    await connection.execute(q, current_news_id)
                    q = "DELETE FROM eg_current_news_meta WHERE ID=$1;"
                    await connection.execute(q, current_news_id)
                    q = "DELETE FROM eg_current_news WHERE ID=$1;"
                    await connection.execute(q, current_news_id)
            
            return self.write_api_response(1)

class ExamReordering(BaseHandler):
    @userAccessByRole
    async def get(self):
        if self.eg_hosttable_prefix == 77:
            with open('exampur_log.txt', 'a') as f:
                f.write(str(self.request.headers) + '\n\n')
        self.render("wl_admin/customize_website/exam_reordering.html", rdata=self.eg_hosttable_meta)

    @userAccessByRole
    async def post(self):
        data = escape.json_decode(self.request.body)

        if data['choosen_order_level'] in [0, 1, 2]:
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_%s_exam_subscription SET popularity=$2 WHERE ID=$1;" % self.eg_hosttable_prefix
                    await connection.executemany(q, data['hidden_exam_ids_order'])
                    # Update the default ordering stored in main table as well, if updated by priviledged client
                    # This will make sure that when new clients subscribe to exams, their order will be in sync with the priviledged client
                    if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                        print('Priv exam update')
                        q = "UPDATE eg_exams SET popularity=$2 WHERE ID=$1;"
                        await connection.executemany(q, data['hidden_exam_ids_order'])

                        q = '''
                        INSERT INTO eg_tracking_exams_reordering(user_id, exam_id, level)
                        VALUES ($1, $2, $3);
                        '''
                        await connection.execute(q, self.current_user, data['exam_id'], data['choosen_order_level'])
            await createMenuJson(self.settings['pool'], self.eg_hosttable_prefix)
            return self.write_api_response(1)

        elif data['choosen_order_level'] in [3, 4]:
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_%s_section_subscription SET popularity=$2 WHERE ID=$1;" % self.eg_hosttable_prefix
                    await connection.executemany(q, data['hidden_exam_ids_order'])
                    # Update the default ordering stored in main table as well, if updated by priviledged client
                    # This will make sure that when new clients subscribe to exams, their order will be in sync with the priviledged client
                    if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                        print('Priv section update')
                        q = "UPDATE eg_sections SET popularity=$2 WHERE ID=$1;"
                        await connection.executemany(q, data['hidden_exam_ids_order'])
                           
                        if data['choosen_order_level'] in [3]:
                            q = '''
                            INSERT INTO eg_tracking_exams_reordering(user_id, exam_id, level)
                            VALUES ($1, $2, $3);
                            '''
                            await connection.execute(q, self.current_user, data['exam_id'], data['choosen_order_level'])

                        elif data['choosen_order_level'] in [4]:
                            q = "SELECT exam_id FROM eg_sections WHERE ID = $1;"
                            examid = await connection.fetchval(q, data['exam_id'])  

                            q = '''
                                INSERT INTO eg_tracking_exams_reordering(user_id, exam_id, section_id, level)
                                VALUES ($1, $2, $3,$4);
                                '''
                            await connection.execute(q, self.current_user, examid, data['exam_id'], data['choosen_order_level'])

            return self.write_api_response(1)

        elif data['choosen_order_level'] in [5]:
            async with self.settings['pool'].acquire() as connection:
                for tests_meta_data in data['hidden_exam_ids_order']:
                    tests_meta_data.append(self.eg_hosttable_prefix)
                
                async with connection.transaction():
                    q = "UPDATE eg_test_meta SET popularity = $2 WHERE ID = $1 AND origin_wl_id = $3;"
                    await connection.executemany(q, data['hidden_exam_ids_order'])

                    if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                        q = "SELECT exam_id FROM eg_sections WHERE ID = $1;"
                        examid = await connection.fetchval(q, data['exam_id'])  
                        q = '''
                            INSERT INTO eg_tracking_exams_reordering(user_id, exam_id, section_id, level)
                            VALUES ($1, $2, $3, $4);
                            '''
                        await connection.execute(q, self.current_user, examid, data['exam_id'], data['choosen_order_level'])

            return self.write_api_response(1)


class SEO_L2PageTitleExamname(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            self.render("wl_admin/seo/l2_page_title_exam_name.html", rdata=self.eg_hosttable_meta)

        elif action == 'get_l2_exams':
            page_no = int(self.get_argument('page'))
            l2_exam = self.get_argument('l2_exam', None)

            optional_q = []
            optional_q_args = []
            # CASE: L2_exam
            if l2_exam:
                q = 'L2.exam_name ILIKE $%s' % str(len(optional_q)+1)
                l2_exam = '%'+l2_exam+'%'
                optional_q.append(q); optional_q_args.append(l2_exam)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################
            offset = (page_no - 1) * 50
            async with self.settings['pool'].acquire() as connection:
                # Inner join needs to be done becuase there are abandoned L2s floating around which needs to be cleaned
                # Ones they are cleaned, we can go with direct count using level 2 checks
                q_count = '''
                    SELECT COUNT(1)
                    FROM eg_exams AS L2 
                    INNER JOIN eg_exams AS L1 ON L1.id=L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.id=L1.parent_id
                    WHERE L2.level=2 %s
                    ''' % mod_optional_q
                q_data = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L2.ID AS l2_id, L2.seo_page_title, L2.seo_exam_name, ARRAY_AGG(ET.display_name) AS tags
                    FROM eg_exams AS L2 
                    INNER JOIN eg_exams AS L1 ON L1.id=L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.id=L1.parent_id
                    INNER JOIN eg_%s_exam_subscription AS ESS ON ESS.ID=L2.ID
                    LEFT JOIN eg_exams_tag_name_mapping AS ETM ON ETM.exam_id = L2.ID
                    LEFT JOIN eg_exams_tag_name AS ET ON ET.ID = ETM.tag_id
                    WHERE L2.level=2 %s
                    GROUP BY (L0.ID, L1.ID, L2.ID)
                    ORDER BY L0.popularity, L0.exam_name, L1.exam_name, L2.exam_name LIMIT %s OFFSET %s;
                    ''' % (self.eg_hosttable_prefix, mod_optional_q, 50, offset)
                count = await connection.fetchval(q_count, *optional_q_args)
                res = await connection.fetch(q_data, *optional_q_args)
            DS = dict()
            DS['count'] = count
            DS['paged_results'] = [(_['l0_name'], _['l1_name'], _['l2_name'], _['l2_id'], _['seo_page_title'], _['seo_exam_name'], _['tags']) for _ in res]
            self.write_api_response(DS)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')

        if action == "save_exam_tag":
            # This action is used to cretae / update / delete tags mapping for given exam
            l2_id = int(self.get_body_argument('l2_id'))
            selected_tags = escape.json_decode(self.get_body_argument('tags'))

            # Get names from "selected_tags" that can be directly run against the column "search_name" of table "eg_exams_tag_name"
            # Also because these names are already completed by select2 feature, we don't need wildcard entries.
            selected_tags_searchable_names_ds = dict(map(lambda x: (x.strip().lower(), x.strip()), selected_tags))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Get the tag names that don't exist and need to be created
                    q = "SELECT search_name FROM eg_exams_tag_name WHERE search_name = ANY($1::text[]);"
                    existing_tags_details = await connection.fetch(q , selected_tags_searchable_names_ds.keys())
                    existing_tags_details = {tag['search_name']: tag for tag in existing_tags_details}

                    new_tag_names_ds = [(display_name, search_name) for search_name, display_name in selected_tags_searchable_names_ds.items() \
                                         if search_name not in existing_tags_details]

                    # Create the new tags
                    q = "INSERT INTO eg_exams_tag_name(display_name, search_name) VALUES($1, $2);"
                    await connection.executemany(q, new_tag_names_ds)

                    # Delete all mappings with that "exam_id" in general, so that we don't needs to go into microchecks of removing / updating
                    q = "DELETE FROM eg_exams_tag_name_mapping WHERE exam_id=$1;"
                    await connection.execute(q, l2_id)

                    # Update "eg_exams_tag_name_mapping" with the tag_ids in general
                    q = '''
                        INSERT INTO eg_exams_tag_name_mapping(exam_id, tag_id)
                            SELECT %s AS exam_id, ID AS tag_id
                            FROM eg_exams_tag_name
                            WHERE search_name = ANY($1::text[])
                        ''' % l2_id
                    await connection.execute(q, selected_tags_searchable_names_ds.keys())

            self.write_api_response(1)

        elif action == "search_exam_tag":
            # This action is used to search the tags from table "eg_exams_tag_name"
            keyword = self.get_body_argument('keyword')
            # CHECK 1: Empty keyword check
            if not keyword:
                return self.write_api_response("", False, "No keyword provided")

            # CHECK 2: Keyword length check
            primary_search_keyword = await self.sanitize_input(keyword)
            primary_search_keyword = primary_search_keyword.strip()
            if len(primary_search_keyword) < 3:
                return self.write_api_response("", False, "Keyword should be at-least 3 characters in length")

            # Reshape the "primary_search_keyword": Convert to lower case and add wildcard symbols
            primary_search_keyword = '%{0}%'.format(primary_search_keyword.lower())
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT display_name FROM eg_exams_tag_name WHERE search_name LIKE $1"
                match_tags = await connection.fetch(q, primary_search_keyword)

            # Create and return API response
            response_ds = []
            for tag in match_tags:
                response_ds.append({
                    "id" : tag['display_name'],
                    "tag_name" : tag['display_name']
                })
            self.write_api_response(response_ds)

        elif action == "submit_L2_exam_details":
            # This action is used to save or update the exam details like Exam Name & Page Title.
            seo_page_title = self.get_body_argument('seo_page_title', None)
            seo_exam_name = self.get_body_argument('seo_exam_name', None)
            l2_id = int(self.get_body_argument('l2_id'))

            ###################################################
            if seo_page_title:
                attribute_name = 'seo_page_title'
                attribute_value = seo_page_title
            elif seo_exam_name:
                attribute_name = 'seo_exam_name'
                attribute_value = seo_exam_name
            else:
                return self.write_api_response("", False, "Missing expected argument")

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_exams SET %s=$1 WHERE id=$2" % (attribute_name)
                    await connection.execute(q, attribute_value, l2_id)
            self.write_api_response(1)


class AndroidAnalytics(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/analytics/android.html", rdata=self.eg_hosttable_meta)

        chart_type = self.get_argument('chart_type')
        # Idea of day start/end should follow the 12 am concept by local timezone instead of UTC
        days = int(self.get_argument('days'))
        datetime_start = datetime.now(tz.gettz('Asia/Kolkata')).replace(hour=0, minute=0, second=0, microsecond=0)
        if days == 1:                                   # CASE: Yesterday
            datetime_end = datetime_start               # Today 12 am at local timezone
            datetime_start -= timedelta(days=1)         # Yestartday 12 am at local timezone
        else:
            datetime_end = getCurrentTime()             # Now at UTC timezone
            datetime_start -= timedelta(days=days)      # Any previous date at 12 am

        global_response_ds = {
            'signup_install_graph': None,
            'app_crash_graph': None
        }

        if action in ['signup_install_graph', 'all']:
            response_ds = {
                'user_installs': [],
                'user_signups': [],
                'date_unit': None,
                'earliest_last_update': None
            }

            async with self.settings['pool'].acquire() as connection:
                # Get earliest last update time
                q = "SELECT MAX(date_created) FROM eg_analytics_android_app_installs WHERE date_created BETWEEN $1 AND $2;"
                earliest_last_update = await connection.fetchval(q, datetime_start, datetime_end)

                # Extract install and signup data based on "earliest last update" of all apps in given timeframe
                # We are using "earliest last update" because we have signup information captured automatically but app install is dumped by external agents into database
                # Hence if the external agent doesn't dumps for an app, we might end up with a data having more signups than install.
                # To capture this we are taking the lowest last update data of all apps in the time-frame, otherwise we might need to pass data on a per-app-basis.
                # This design is to make sure that we have the latest data of all apps, and the external agent doesn't miss out on any.

                if chart_type == 'bar_graph' and earliest_last_update:
                    # Extract user install insight of all apps in given timeframe
                    q = '''
                        SELECT APP.package_name, SUM(APPI.daily_user_installs) AS user_installs
                        FROM eg_android_app_packages AS APP
                        INNER JOIN eg_analytics_android_app_installs AS APPI ON APP.ID=APPI.app_package_id
                        WHERE APPI.date_created BETWEEN $1 AND $2
                        GROUP BY APP.ID;
                        '''
                    results_user_installs = await connection.fetch(q, datetime_start, earliest_last_update)
                    response_ds['user_installs'] = [(_['package_name'], _['user_installs']) for _ in results_user_installs]
                    # Extract user signup of all apps in given timeframe
                    q = '''
                        SELECT APP.package_name, COUNT(1) AS user_signups
                        FROM eg_%s_users AS EU
                        INNER JOIN eg_android_app_package_versions AS APV ON APV.ID=EU.android_app_package_version_id
                        INNER JOIN eg_android_app_packages AS APP ON APP.ID=APV.app_package_id
                        WHERE date_created BETWEEN $1 AND $2
                        GROUP BY APP.ID;
                        ''' % (self.eg_hosttable_prefix)
                    results_user_signup = await connection.fetch(q, datetime_start, earliest_last_update)
                    response_ds['user_signups'] = [(_['package_name'], _['user_signups']) for _ in results_user_signup]
                    response_ds['earliest_last_update'] = str(earliest_last_update)

                elif chart_type == 'line_graph' and earliest_last_update:
                    date_unit = getDateUnitUsingDaysgap(None, [datetime_start, earliest_last_update])
                    # Extract user install insight of all apps in given timeframe
                    q = '''
                        SELECT APP.package_name, SUM(APPI.daily_user_installs) AS user_installs, date_trunc('%s', APPI.date_created at time zone '-05:30')::TEXT AS truncated_date
                        FROM eg_android_app_packages AS APP
                        INNER JOIN eg_analytics_android_app_installs AS APPI ON APP.ID=APPI.app_package_id
                        WHERE APPI.date_created BETWEEN $1 AND $2
                        GROUP BY (APP.ID, truncated_date)
                        ORDER BY truncated_date;
                        ''' % date_unit
                    res = await connection.fetch(q, datetime_start, earliest_last_update)
                    response_ds['user_installs'] = [(_['package_name'], _['truncated_date'], _['user_installs']) for _ in res]
                    # Extract user signup of all apps in given timeframe
                    q = '''
                        SELECT APP.package_name, COUNT(1) AS user_signups, date_trunc('%s', EU.date_created at time zone '-05:30')::TEXT AS truncated_date
                        FROM eg_%s_users AS EU
                        INNER JOIN eg_android_app_package_versions AS APV ON APV.ID=EU.android_app_package_version_id
                        INNER JOIN eg_android_app_packages AS APP ON APP.ID=APV.app_package_id
                        WHERE EU.date_created BETWEEN $1 AND $2
                        GROUP BY (APP.ID, truncated_date);
                        ''' % (date_unit, self.eg_hosttable_prefix)
                    results_user_signup = await connection.fetch(q, datetime_start, earliest_last_update)
                    response_ds['user_signups'] = [(_['package_name'], _['truncated_date'], _['user_signups']) for _ in results_user_signup]
                    response_ds['earliest_last_update'] = str(earliest_last_update)
                    response_ds['date_unit'] = date_unit
                global_response_ds['signup_install_graph'] = response_ds

        if action in ['app_crash_graph', 'all']:
            date_unit = getDateUnitUsingDaysgap(days, None)
            async with self.settings['pool'].acquire() as connection:
                response_ds = {
                    'app_crash_data': None,
                    'date_unit': date_unit,
                    'earliest_last_update': None,
                }
                q = '''
                    SELECT APP.package_name, SUM(APPC.daily_crash_count) AS crash_count, date_trunc('%s', APPC.date_created at time zone '-05:30')::TEXT AS truncated_date
                    FROM eg_android_app_packages AS APP
                    INNER JOIN eg_analytics_android_app_crashes AS APPC ON APP.ID=APPC.app_package_id
                    WHERE APPC.date_created BETWEEN $1 AND $2
                    GROUP BY (APP.ID, truncated_date)
                    ORDER BY truncated_date;
                    ''' % date_unit
                results = await connection.fetch(q, datetime_start, datetime_end)

                # Get earliest last update time
                q = "SELECT last_update_date::TEXT FROM eg_analytics_android_app_crashes ORDER BY ID DESC LIMIT 1;"
                earliest_last_update = await connection.fetchval(q)

                response_ds['app_crash_data'] = [[_['package_name'], _['truncated_date'], _['crash_count']] for _ in results]
                response_ds['earliest_last_update'] = earliest_last_update
            global_response_ds['app_crash_graph'] = response_ds

        return self.write_api_response(global_response_ds)


##################################################################################################
##################################################################################################
# AJAX Handlers


class ajaxClassroomGroups(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action')
        if action == 'grp_info':
            g_id = int(self.get_argument('group_id'))
            dt = {
                'scheduled_tests': [], 
                'alloted_students': []
            }
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT TS.id AS sch_id, TS.name as s_name, TS.description as s_desp, TS.sch_start, TS.sch_end
                        FROM eg_%s_user_groups AS UG
                        INNER JOIN eg_%s_test_schedules AS TS ON TS.user_group_id = UG.id
                        WHERE UG.id = $1;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    res1 = await connection.fetch(q, g_id)
                    q = '''
                        SELECT UG.id AS grp_id, UG.name, UG.description as ug_desp,
                        U.id AS user_id, U.user_name, U.user_email, U.user_phone
                        FROM eg_%s_user_groups AS UG
                        INNER JOIN eg_%s_group_user_map AS GUM ON GUM.user_group_id = UG.id
                        INNER JOIN eg_%s_users AS U ON U.id = GUM.user_id
                        WHERE UG.id = $1;
                        '''% (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    res2 = await connection.fetch(q, g_id)
            for data in res1:
                dt['scheduled_tests'].append([ data['sch_id'], data['s_name'], data['s_desp'], str(data['sch_start']), str(data['sch_end']) ])
            for data in res2:
                dt['alloted_students'].append([ data['user_id'], data['user_name'], data['user_email'], data['user_phone'] ])
            self.write_api_response(dt)

        elif action == 'grp_get':
            # Called at page load time
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT id, name, description, date_created FROM eg_%s_user_groups WHERE is_open IS NULL;" % self.eg_hosttable_prefix
                    res = await connection.fetch(q)
                dt = [[data['id'], data['name'], data['description'], str(data['date_created'])] for data in res]
            self.write_api_response(dt)

        elif action == 'grp_del':
            g_id = int(self.get_argument('group_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        DELETE FROM eg_%s_test_schedule_l5_map
                        WHERE sch_id in (SELECT id FROM eg_%s_test_schedules WHERE user_group_id=$1)
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    await connection.execute(q, g_id)
                    q = "DELETE FROM eg_%s_test_schedules WHERE user_group_id=$1" % self.eg_hosttable_prefix
                    await connection.execute(q, g_id)
                    q = "DELETE FROM eg_%s_group_user_map WHERE user_group_id=$1" % self.eg_hosttable_prefix
                    await connection.execute(q, g_id)
                    q = "DELETE FROM eg_%s_user_groups WHERE id=$1" % self.eg_hosttable_prefix
                    await connection.execute(q, g_id)
            return self.write_api_response("1")

    @userAccessByRole
    async def post(self):
        group_name = self.get_body_argument('group_name')
        group_desp = self.get_body_argument('group_desp')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "INSERT INTO eg_%s_user_groups(name, description) VALUES($1, $2);" % self.eg_hosttable_prefix
                await connection.fetchrow(q, group_name, group_desp)
                self.settings['log'].info(" ## DB_CALL: GROUP INSERTED")
        self.redirect("/wl_admin/classroom_assist/groups")


class ClassroomAssistUsers(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/classroom_assist/users.html", rdata=self.eg_hosttable_meta)

        if action == 'get_user_detail_by_user_id':
            user_id = int(self.get_argument('user_id'))
            # Get info for 1 user
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT G.id, G.name, G.description
                    FROM eg_%s_user_groups AS G
                    INNER JOIN eg_%s_group_user_map AS GUP ON GUP.user_group_id = G.id
                    WHERE GUP.user_id = $1
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetch(q, int(user_id))
            data = [ [_['id'], _['name'], _['description'] ] for _ in res ]
            self.write_api_response(data)

        elif action == 'get_user_details':
            user = self.get_argument('user', None)
            page_no = int(self.get_argument('page', 1))
            # Get general info at page load
            DS = {
                'user_count': None,
                'data': OrderedDict(),
                'temp': {}
            }
            optional_q = []
            optional_q_args = []
            # CASE: User
            optional_username_sub_q = []
            if user:
                if user.isdigit():
                    q = 'U.user_phone = $%s' % str(len(optional_q) + 1)
                else:
                    if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                        username_sub_query = 'U.user_name ILIKE $%s' % str(len(optional_q) + len(optional_username_sub_q) + 1)
                        optional_q_args.append('%'+user+'%')
                        optional_username_sub_q.append(username_sub_query)
                    username_sub_query = 'U.user_email = $%s' % str(len(optional_q) + len(optional_username_sub_q) + 1)
                    optional_username_sub_q.append(username_sub_query)
                    q = '(%s)' % ' OR '.join(optional_username_sub_q)  
                optional_q.append(q); optional_q_args.append(user)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################

            async with self.settings['pool'].acquire() as connection:
                offset = (page_no - 1) * 50
                q_count = "SELECT COUNT(1) FROM eg_%s_users AS U %s;" % (self.eg_hosttable_prefix, mod_optional_q)
                q_data = '''
                    SELECT U.id as u_id, U.user_name, U.user_phone, U.user_email, g_name, g_id
                    FROM eg_%s_users AS U
                    LEFT JOIN 
                    (SELECT user_group_id as g_id, user_id FROM eg_%s_group_user_map) AS P ON P.user_id = U.id
                    LEFT JOIN
                    (SELECT name as g_name, id FROM eg_%s_user_groups) AS G ON G.id = g_id
                    %s
                    ORDER BY u_id DESC LIMIT %s OFFSET %s
                    '''% (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q, 50, offset)
                count = await connection.fetchval(q_count, *optional_q_args)
                res = await connection.fetch(q_data, *optional_q_args)
            DS['user_count'] = count
            for data in res:
                if '%s ' % str(data['u_id']) in DS['data']:
                    DS['data']['%s ' % str(data['u_id'])][4].append(data['g_id'])
                    DS['data']['%s ' % str(data['u_id'])][3].append(data['g_name'])
                else:
                    DS['data']['%s ' % str(data['u_id'])] = [data['user_name'], data['user_phone'], data['user_email'], [ str(data['g_name'] if data['g_name'] is not None else '-')], [ data['g_id']]]
            self.write_api_response(DS)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        ################################################################
        group_id = int(self.get_body_argument('group_id'))
        ################################################################
        if action == 'grp_add':
            user_id = int(self.get_body_argument('user_id'))
            # Single Group Addition to user
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Insert if not already added
                    q = '''
                        INSERT INTO eg_%s_group_user_map (user_id, user_group_id)
                            SELECT $1, $2
                            WHERE NOT EXISTS(
                                SELECT ID FROM eg_%s_group_user_map WHERE user_id=$1 AND user_group_id=$2
                            )
                        RETURNING ID;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix )
                    res = await connection.fetchval(q, user_id, group_id)
            if res:
                return self.write_api_response(1)
            else:
                return self.write_api_response("", False, "User already added to this group !")
        elif action == 'bulk_update':
            user_list = list(map(int, self.get_body_arguments('u_id', None)))
            data = [ (u_id, group_id) for u_id in user_list ]
            # Multiple Group Addition to user
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # MAP USER TO GROUP IF NOT EXISTS IN TABLE
                    q = '''
                        INSERT INTO eg_%s_group_user_map (user_id, user_group_id)
                        SELECT $1, $2 WHERE NOT EXISTS
                        ( SELECT ID FROM eg_%s_group_user_map WHERE user_id = $1 AND user_group_id=$2 );
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    await connection.executemany(q, data)
            return self.write_api_response(1)
        elif action == 'grp_del':
            user_id = int(self.get_body_argument('user_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_%s_group_user_map WHERE user_id =$1 and user_group_id = $2"% self.eg_hosttable_prefix
                    await connection.execute(q, user_id, group_id)
            return self.write_api_response(1)
        else:
            raise HTTPError(500)


class ajaxClassroomCreateUser(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action')

        if action == 'get_bulk_import_coupon_availability_data':
            # Get coupons that are active and are only activation code type
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT CG.ID, CG.group_name , CG.group_code, COUNT(coupongroup_id) AS active_count
                    FROM eg_%s_coupons AS EC
                    INNER JOIN eg_coupon_groups AS CG ON CG.ID = EC.coupongroup_id
                    WHERE EC.activation_count < EC.total_issueable AND CG.activation_code_only = true
                    AND EC.expiry_date > now() AT TIME ZONE 'UTC'
                    GROUP BY CG.ID;
                    ''' % self.eg_hosttable_prefix
                db_result_array = await connection.fetch(q)
            response_ds = [[_['group_name'], _['group_code'], _['active_count']] for _ in db_result_array]
            return self.write_api_response(response_ds)


    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        
        if action == 'insert_single_user':
            # Below are compulsory fields
            user_name = await self.sanitize_input(self.get_body_argument('user_name'))
            user_phone = await self.sanitize_input(self.get_body_argument('user_phone'))
            user_email = await self.sanitize_input(self.get_body_argument('user_email'))
            user_pass = await self.sanitize_input(self.get_body_argument('user_password'))
            country_code = await self.sanitize_input(self.get_body_argument('country_code', None))
            # Below are optional fields, and should follow a constant default value convention
            # so that we can later figure out automatically and notify users to update.
            # The convention of the vaues are strictky the same as used in 'createTables.py'. Even 'api.py' should tally with that convention.
            state = await self.sanitize_input(self.get_body_argument('user_state', '_ _ _'))
            city = await self.sanitize_input(self.get_body_argument('user_city', '_ _ _'))
            qualification = await self.sanitize_input(self.get_body_argument('user_qualification', '_ _ _'))
            user_batch = await self.sanitize_input(self.get_body_argument('user_batch', None))
            # Check if coupon was also getting alloted to the user
            coupongroup_id = await self.sanitize_input(self.get_body_argument('coupongroup_id', None))
            if coupongroup_id is not None:
                pack_id = await self.sanitize_input(self.get_body_argument('pack_id'))

            # Below are custom fields requested by a client
            user_branch = self.get_body_argument('user_branch', None)
            user_school_college = self.get_body_argument('user_school_college', None)
            if user_school_college and user_school_college.lower() == 'other':
                user_school_college = await self.sanitize_input(self.get_body_argument('custom_college_name'))
            user_course = self.get_body_argument('user_course', None)
            user_meta_key_value_pair = {
                'city': city,
                'state': state,
                'qualification': qualification,
                'coi': '[]',
                'profile_pic': ''
            }
            
            if user_branch:
                user_meta_key_value_pair['coaching_name'] = await self.sanitize_input(user_branch)
            if user_school_college:
                user_meta_key_value_pair['school_college_name'] = await self.sanitize_input(user_school_college)
            if user_course:
                user_meta_key_value_pair['course_enrolled_for'] = await self.sanitize_input(user_course)
            
            # To support creating new teacher from ERP we have added another optional argument "is_erp_teacher".
            # When its passed exclusively, we create a new user with access value of 6, otherwise the a user with default access value is created
            is_erp_teacher = bool(int(self.get_body_argument('is_erp_teacher', 0)))
            # Currently we need to ensure that all users created from ERP should have minimum 10 digit phone number.
            # As I don't know what side-effect it will have for non-ERP cases, I am conditionally ensuring only for ERP cases.
            is_req_erp = bool(int(self.get_body_argument('is_req_erp', 0)))

            optional_q = []; optional_q_args = []
            for idx, (key, value) in enumerate(user_meta_key_value_pair.items()):
                optional_q.append("({0}, '%s', $%s)" % (key, idx+1))
                optional_q_args.append(value)

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
                international_client = await connection.fetchval(q, 'ft_allow_international_currency', self.eg_hosttable_prefix)

                if international_client is None and is_req_erp and len(user_phone) != 10:
                    return self.write_api_response("", False, 'Phone number should have 10 digits.')

                async with connection.transaction():
                    # Phone Check
                    q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
                    if await connection.fetchval(q, user_phone):
                        self.settings['log'].info(" >> Phone number already registered with user.")
                        return self.write_api_response("", False, 'Phone number already registered with user.')
                    # Email Check
                    q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_email=$1;" % self.eg_hosttable_prefix
                    if await connection.fetchval(q, user_email):
                        self.settings['log'].info(" >> Email already registered with user.")
                        return self.write_api_response("", False, 'Email already registered with user.')
                    ####################################
                    xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
                    # Insert into eg_users
                    if is_erp_teacher:
                        if country_code:
                            q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, access_level, xda_device_id, android_app_package_version_id, phone_country_code) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ID;" % self.eg_hosttable_prefix
                            uid = await connection.fetchval(q, user_name, user_email, self.hash_password(user_pass), user_phone, 7, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], country_code)
                        else:
                            q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, access_level, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ID;" % self.eg_hosttable_prefix
                            uid = await connection.fetchval(q, user_name, user_email, self.hash_password(user_pass), user_phone, 7, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'])
                    else:
                        if country_code:
                            q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, xda_device_id, android_app_package_version_id, phone_country_code) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ID;" % self.eg_hosttable_prefix
                            uid = await connection.fetchval(q, user_name, user_email, self.hash_password(user_pass), user_phone, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], country_code)
                        else:
                            q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING ID;" % self.eg_hosttable_prefix
                            uid = await connection.fetchval(q, user_name, user_email, self.hash_password(user_pass), user_phone, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'])

                    optional_q = ', '.join(optional_q).format(uid)
                    # Insert into eg_usermeta
                    q = "INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value) VALUES %s;" % (self.eg_hosttable_prefix, optional_q)
                    await connection.execute(q, *optional_q_args)
                    # Update user_batch if it was choosen for the user
                    if user_batch is not None:
                        user_batch = int(user_batch)
                        q = "INSERT INTO eg_%s_group_user_map(user_id, user_group_id) VALUES($1, $2);" % self.eg_hosttable_prefix
                        await connection.execute(q, uid, user_batch)

            # Send email to user, updating about the above login credentials
            ds_userdetails = {'user_id': uid, 'user_password': user_pass}
            await sendMailNotification(self.settings['pool'], self.eg_hosttable_prefix, "DASHBOARD_USERCREATION", "USER", ds_userdetails)

            # Allot activation key if it was choosen for the the user. This should happen outside above block, the current
            # user won't be visible to the new connection, if the current connection changes are not committed
            if coupongroup_id is not None:
                post_data = {
                    'coupongroup_id': coupongroup_id,
                    'user_id': uid,
                    'pack_id': pack_id
                }
                coupon_activation_url = "%s/api/v1/wl_admin/ajax_allot_activation_key" % self.eg_hosttable_meta['fqdn']
                user_cookie_name = "eg_user"
                admin_cookie_value = self.get_cookie(user_cookie_name)
                headers = {
                    'cookie': "%s=%s" % (user_cookie_name, admin_cookie_value),
                    'User-Agent': "post_user_creation_coupon_activation_serever_request"
                }
                async with aiohttp.ClientSession() as session:
                    resp = await session.post(coupon_activation_url, data=post_data, headers=headers)
                    if resp.status != 200:
                        # In case if any error happens during coupon allotment, update the user accordingly
                        return self.write_api_response("", False, "User successfully created, but an error occured during package allotment")
            return self.write_api_response(1)

        elif action == 'import_bulk_users':
            data = escape.json_decode(self.get_body_argument('users_data'))
            if len(data) == 0:
                return self.write_api_response("", False, "Empty file!")
            
            error_data = []
            aggregate_all_user_emails, aggregate_all_user_phones, aggregate_all_coupon_group_ids, index, country_code = [], [], {}, 0, ''
            data_length = len(data[0])
            for single_user in data:
                # sanitize all inputs
                user_name = await self.sanitize_input(single_user[index + 0])
                user_email = await self.sanitize_input(single_user[index + 1].lower())
                
                if data_length == 10:
                    index += 1
                    country_code = await self.sanitize_input(single_user[index + 1])
                
                user_phone = await sanitizePhoneNo(single_user[index + 2])
                user_pass = await self.sanitize_input(single_user[index + 3])
                coaching_name = await self.sanitize_input(single_user[index + 4])
                school_college_name = await self.sanitize_input(single_user[index + 5])
                course_enrolled_for = await self.sanitize_input(single_user[index + 6])
                qualification = await self.sanitize_input(single_user[index + 7])
                coupon_group_code = await self.sanitize_input(single_user[index + 8])

                # Validating email & phone no & coupon group code
                if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', user_email):
                    msg = "Invalid email"
                    error_data.append([*single_user, msg])
                    continue
                if user_phone is None:
                    msg = "Invalid phone"
                    error_data.append([*single_user, msg])
                    continue
                if coupon_group_code and not coupon_group_code.isnumeric():
                    msg = "Invalid coupon group code"
                    error_data.append([*single_user, msg])
                    continue

                # Save the validated data
                index = 0
                single_user[0], single_user[1] = user_name, user_email
                
                if country_code:
                    index += 1
                    single_user[index + 1] = country_code

                single_user[index + 2], single_user[index + 3], single_user[index + 4], single_user[index + 5], single_user[index + 6], single_user[index + 7], single_user[index + 8] = user_phone, user_pass, coaching_name, school_college_name, course_enrolled_for, qualification, coupon_group_code
                # Aggregating the valid email & phone no to check if that email or phone no already is in database or not
                aggregate_all_user_emails.append(user_email)
                aggregate_all_user_phones.append(user_phone)
                # Aggregating the valid coupon group ids with the count to check if the available coupons count is not less than the count of mentailed in the user's file
                if coupon_group_code in aggregate_all_coupon_group_ids:
                    aggregate_all_coupon_group_ids[coupon_group_code] += 1
                else:
                    aggregate_all_coupon_group_ids[coupon_group_code] = 1

            # Check if the email or phone no already in database
            msg = "Duplicate Data"
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT user_email, user_phone FROM eg_%s_users WHERE user_email=ANY($1::TEXT[]) OR user_phone=ANY($2::TEXT[])" % self.eg_hosttable_prefix
                result = await connection.fetch(q, aggregate_all_user_emails, aggregate_all_user_phones)
            # Get those rows which email or phone no already in database
            for res in result:
                filtered_data = list(filter(lambda x: x[1].lower() == res['user_email'] or x[2] == res['user_phone'], data))
                if len(filtered_data) > 0:
                    duplicate_data = [[*x, msg] for x in filtered_data]
                    error_data.extend(duplicate_data)
            
            if coupon_group_code and coupon_group_code.isnumeric():
                # Check the available coupons count is not less than the count of mentailed in the user's file
                msg = "Coupon not available"
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT CG.group_code, COUNT(coupongroup_id) AS active_count
                        FROM eg_%s_coupons AS EC
                        INNER JOIN eg_coupon_groups AS CG ON CG.ID = EC.coupongroup_id
                        WHERE EC.activation_count < EC.total_issueable AND CG.activation_code_only = true
                        AND EC.expiry_date > now() AT TIME ZONE 'UTC' AND CG.group_code = ANY($1::TEXT[])
                        GROUP BY CG.ID;
                        ''' % self.eg_hosttable_prefix
                    coupon_groups = await connection.fetch(q, aggregate_all_coupon_group_ids.keys())
                if coupon_groups:
                    # Append the error message for those remain user's data where the coupon group code was mentioned.
                    for coupon_group in coupon_groups:
                        if aggregate_all_coupon_group_ids[coupon_group['group_code']] > coupon_group['active_count']:
                            filtered_data = list(filter(lambda x: x[8] == coupon_group['group_code'], data))
                            duplicate_data = [[*x, msg] for x in filtered_data[coupon_group['active_count']:]]
                            error_data.extend(duplicate_data)
                else:
                    for single_coupon_group_id in aggregate_all_coupon_group_ids.keys():
                        filtered_data = list(filter(lambda x: x[8] == single_coupon_group_id, data))
                        duplicate_data = [[*x, msg] for x in filtered_data]
                        error_data.extend(duplicate_data)
            
            # If any type of error found in the data then return the request
            if len(error_data) > 0:
                custom_error_msg = {
                    'data': error_data,
                    'msg': 'Import failed due to some bad data in file!'
                }
                return self.write_api_response("", False, escape.json_encode(custom_error_msg))

            # Statically defining these user_meta due to dependency
            city, state, coi, profile_pic = '___', '___', '[]', ''
            data_for_package_activation = []
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
                    index = 0
                    for single_user in data:
                        user_name = single_user[0]
                        user_email = single_user[1]
                        if data_length == 10:
                            index += 1
                            country_code = single_user[index + 1]
                        user_phone = single_user[index + 2]
                        user_pass = single_user[index + 3]
                        hpassword = self.hash_password(user_pass)
                        coaching_name = single_user[index + 4]
                        school_college_name = single_user[index + 5]
                        course_enrolled_for = single_user[index + 6]
                        qualification = single_user[index + 7]
                        coupon_group_code = single_user[index + 8]
                        
                        # Insert into eg_users
                        if country_code:
                            q = '''
                                INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, xda_device_id, android_app_package_version_id, phone_country_code)
                                VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ID;
                                ''' % self.eg_hosttable_prefix
                            uid = await connection.fetchval(q, user_name, user_email, hpassword, user_phone, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], country_code)
                        else:
                            q = '''
                                INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, xda_device_id, android_app_package_version_id)
                                VALUES ($1, $2, $3, $4, $5, $6) RETURNING ID;
                                ''' % self.eg_hosttable_prefix
                            uid = await connection.fetchval(q, user_name, user_email, hpassword, user_phone, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'])
                        # Insert into eg_usermeta
                        q = '''
                            INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value)
                            VALUES 
                                ($1, 'city', $2),
                                ($1, 'state', $3),
                                ($1, 'coi', $4),
                                ($1, 'profile_pic', $5),
                                ($1, 'coaching_name', $6),
                                ($1, 'school_college_name', $7),
                                ($1, 'course_enrolled_for', $8),
                                ($1, 'qualification', $9);
                            ''' % self.eg_hosttable_prefix
                        await connection.execute(q, uid, city, state, coi, profile_pic, coaching_name, school_college_name, course_enrolled_for, qualification)

                        if coupon_group_code and coupon_group_code.isnumeric():
                            # Get package id using the coupon group code
                            q = '''
                                SELECT CPM.package_id, CG.ID AS coupon_group_id
                                FROM eg_coupongroup_package_map AS CPM
                                INNER JOIN eg_%s_exam_package_wl_client AS EPWC ON EPWC.ID=CPM.package_id
                                INNER JOIN eg_coupon_groups AS CG ON CG.ID = CPM.coupongroup_id
                                WHERE CG.group_code=$1
                                LIMIT 1;
                                ''' % self.eg_hosttable_prefix
                            package_with_coupon = await connection.fetchrow(q, coupon_group_code)
                            data_for_package_activation.append([uid, package_with_coupon['coupon_group_id'], package_with_coupon['package_id']])
            
            # Allot package for all users one by one
            for single_data in data_for_package_activation:
                await allotActivationKeyWithoutNetworkCall(self, single_data[0], single_data[1], single_data[2])

            return self.write_api_response(1)


class ClassroomAssistSchedules(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/classroom_assist/schedules.html", rdata=self.eg_hosttable_meta)

        if action == 'get_l5':
            L4_id = self.get_argument('L4_id')
            allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
            
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L5.ID, COALESCE(LL5.test_name, L5.test_name) AS test_name
                    FROM eg_tests AS L5
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=L5.ID
                    WHERE L5.section_id=$1 AND ETM.origin_wl_id=ANY($2::INT[]) AND ETM.visibility = 9
                    ORDER BY ETM.popularity, L5.ID;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetch(q, int(L4_id), allowed_origin_wl_ids)
            data = [(x['id'], x['test_name']) for x in res]
            return self.write_api_response(data)
        
        elif action == 'get_l5_from_L2':
            async with self.settings['pool'].acquire() as connection:
                L2_id = self.get_argument('L2_id')
                q = '''
                    SELECT L5.id, L5.test_name 
                    FROM eg_exams AS L2
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    INNER JOIN eg_sections AS L4 ON L4.exam_id= L2.id
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.id
                    INNER JOIN eg_test_meta AS ETM ON ETM.id = L5.id
                    WHERE L2.id = $1 AND ETM.visibility = 9;
                    ''' % self.eg_hosttable_prefix
                db_result_l5 = await connection.fetch(q, int(L2_id))
            data = [(x['id'], x['test_name']) for x in db_result_l5]
            return self.write_api_response(data)

        elif action == 'get_all_schedules':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT TS.id AS sch_id, TS.name AS sch_name, TS.description AS sch_descr, TS.sch_start::TEXT, TS.sch_end::TEXT, UG.id AS grp_id, UG.name AS grp_name, UG.description AS grp_descr
                    FROM eg_%s_test_schedules AS TS
                    INNER JOIN eg_%s_user_groups AS UG ON UG.id = TS.user_group_id
                    ORDER BY TS.sch_start DESC, TS.sch_end;
                    '''% (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetch(q)
            data = [[_['grp_id'], _['grp_name'], _['grp_descr'], _['sch_id'], _['sch_name'], _['sch_descr'], _['sch_start'], _['sch_end']] for _ in res]
            return self.write_api_response(data)

        if action == 'get_schedule_by_sch_id':
            sch_id = int(self.get_argument('sch_id'))
            # Get specific schedule details to be edited
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT TS.name as sch_name, TS.description, TS.sch_start::TEXT, TS.sch_end::TEXT, TS.user_group_id, UG.name AS group_name, TSL5M.l5_id, COALESCE(LL5.test_name, L5.test_name) AS test_name
                    FROM eg_%s_test_schedules AS TS
                    INNER JOIN eg_%s_test_schedule_l5_map AS TSL5M ON TSL5M.sch_id = TS.id
                    INNER JOIN eg_%s_user_groups AS UG ON UG.id = TS.user_group_id
                    INNER JOIN eg_tests AS L5 ON L5.id = TSL5M.l5_id
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    WHERE TS.id = $1
                    ORDER BY TS.sch_start, TS.sch_end;
                    '''% (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetch(q, sch_id)
            DS = [
                res[0]['sch_name'],
                res[0]['description'],
                res[0]['sch_start'],
                res[0]['sch_end'],
                res[0]['user_group_id'],
                res[0]['group_name'],
                [],                         # L5_ids
                []                          # L5 names
            ]
            for data in res:
                DS[6].append(data['l5_id'])
                DS[7].append(data['test_name'])
            return self.write_api_response(DS)

        if action == 'sch_tests_get':
            # Useful to get a general list of all tests linked to specific schedule
            sch_id = int(self.get_argument('sch_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L5.id, COALESCE(LL5.test_name, L5.test_name) AS l5_name, L4.section_name AS l4_name, L3.section_name AS l3_name, L2.exam_name AS l2_name, L1.exam_name AS l1_name, L0.exam_name AS l0_name
                    FROM eg_tests AS L5
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    INNER JOIN eg_%s_test_schedule_l5_map AS ETSLM ON ETSLM.l5_id = L5.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE ETSLM.sch_id = $1;
                    '''% (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetch(q, sch_id)
            data = [[_['id'], _['l5_name'], _['l4_name'], _['l3_name'], _['l2_name'], _['l1_name'], _['l0_name']] for _ in res ]
            return self.write_api_response(data)

        if action == 'sch_report_data':
            # Useful to get report data of test for specific schedule
            sch_id = int(self.get_argument('sch_id'))
            test_id = int(self.get_argument('test_id'))

            optional_inner_join_for_college_name = ""
            optional_column_college_name = ""
            optional_q = []
            if self.eg_hosttable_prefix == 558:
                optional_column_college_name = ", EUM.meta_value AS college_name"
                optional_inner_join_for_college_name = "INNER JOIN eg_%s_usermeta AS EUM ON EUM.user_id = EU.id" % self.eg_hosttable_prefix
               
                q = "EUM.meta_key = 'school_college_name'"
                optional_q.append(q); 

            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""

            async with self.settings['pool'].acquire() as connection:
                # Pick Only the latest test given by student in the schedule interval
                q = '''
                    SELECT DISTINCT ON (EGUM.user_id) EGUM.user_id, COALESCE(LL5.test_name, L5.test_name)  AS test_name, ETS.name AS sch_name, ETS.id AS sch_id, ETS.sch_start::TEXT, ETS.sch_end::TEXT, ETS.user_group_id,
                    EUR.marks_scored::FLOAT, EUR.time_taken::INTEGER, EUR.test_id, EUR.date_submitted::TEXT, EUR.report_insight, UG.name AS grp_name, EU.user_name, EU.user_email %s
                    FROM eg_%s_test_schedules AS ETS
                    INNER JOIN eg_%s_group_user_map AS EGUM ON EGUM.user_group_id = ETS.user_group_id
                    INNER JOIN eg_%s_user_report AS EUR ON EUR.user_id = EGUM.user_id
                    INNER JOIN eg_%s_users AS EU ON EU.id = EGUM.user_id
                    INNER JOIN eg_%s_test_schedule_l5_map AS ETSLM ON ETSLM.sch_id = ETS.id
                    INNER JOIN eg_tests AS L5 ON L5.id = ETSLM.l5_id
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    INNER JOIN eg_%s_user_groups AS UG ON UG.id = ETS.user_group_id
                    %s
                    WHERE ETS.id = $1 AND EUR.test_id=$2 AND EUR.date_submitted BETWEEN ETS.sch_start AND ETS.sch_end %s
                    ORDER BY EGUM.user_id, EUR.date_submitted DESC;
                    ''' % (optional_column_college_name, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, optional_inner_join_for_college_name, mod_optional_q)
                res = await connection.fetch(q, sch_id, test_id)
            data = {'details': dict(), 'users': dict()}
            for dt in res:
                data['details'] = {
                    'sch_name': dt['sch_name'],
                    'test_name': dt['test_name'],
                    'start_time': dt['sch_start'],
                    'end_time': dt['sch_end'],
                    'batch_name': dt['grp_name']
                }
                data['users'][dt['user_id']] = [ dt['user_name'], dt['marks_scored'], dt['time_taken'], dt['date_submitted'], dt['report_insight'] , dt['user_email']]

                if self.eg_hosttable_prefix == 558:
                    data['users'][dt['user_id']].append(dt['college_name'])
                   
            return self.write_api_response(data)

        if action == 'sch_del':
            sch_id = int(self.get_argument('sch_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_%s_test_schedule_l5_map WHERE sch_id = $1;" % self.eg_hosttable_prefix
                    await connection.execute(q, sch_id)
                    q = "DELETE FROM eg_%s_test_schedules WHERE id = $1;" % self.eg_hosttable_prefix
                    await connection.execute(q, sch_id)
                    self.settings['log'].info(" ## DB_CALL: SCHEDULE DELETED WITH SCHEDULE_ID : " + str(sch_id) )
            return self.write_api_response("1")

        raise HTTPError(500)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        ##############################################################
        # Aggregate basic form details common to Add / Edit
        data_body = escape.json_decode(self.request.body)
        test_name = data_body.get('test_name')
        test_descr = data_body.get('test_descr')
        start_test_time = data_body.get('test_start_time')
        end_test_time = data_body.get('test_end_time')
        user_group = data_body.get('user_group', 0)
        btn_ids = data_body.get('btn_ids')
        open_tests = data_body.get('open_tests')
        ##############################################################
        # Conversions
        start_test_time = datetime.strptime(start_test_time, "%Y-%m-%dT%H:%M").replace(tzinfo=tz.gettz('Asia/Kolkata'))
        end_test_time   = datetime.strptime(end_test_time, "%Y-%m-%dT%H:%M").replace(tzinfo=tz.gettz('Asia/Kolkata'))
        user_group = int(user_group)
        ##############################################################

        if not len(btn_ids):
            raise HTTPError(500)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                if action == 'sch_add':
                    if user_group == -1:
                        q = '''
                            SELECT ID
                            FROM eg_%s_user_groups
                            WHERE name = $1 AND is_open IS False;
                            '''% self.eg_hosttable_prefix
                        user_group = await connection.fetchval(q, "Schedule to all")
                        if not user_group:
                            q = '''
                                INSERT INTO eg_%s_user_groups(name, description, is_open)
                                VALUES($1, $2, $3)
                                RETURNING ID;
                                ''' % self.eg_hosttable_prefix
                            user_group = await connection.fetchval(q, "Schedule to all", "This group contains all users", False)
                    # If classroom is open to all, Fetch group id of open classroom if it exist, Insert otherwise.
                    if open_tests:
                        q = '''
                            SELECT ID
                            FROM eg_%s_user_groups
                            WHERE name = $1 AND is_open = $2;
                            '''% self.eg_hosttable_prefix
                        open_user_group = await connection.fetchval(q, "Open to All", True)
                        if not open_user_group:
                            q = '''
                                INSERT INTO eg_%s_user_groups(name, description, is_open) 
                                VALUES($1, $2, $3)
                                RETURNING ID;
                                ''' % self.eg_hosttable_prefix
                            open_user_group = await connection.fetchval(q, "Open to All", "This group contains all signed up users", True)
                        q = "INSERT INTO eg_%s_test_schedules(name, description, sch_start, sch_end, user_group_id) VALUES($1, $2, $3, $4, $5) RETURNING id;" % self.eg_hosttable_prefix
                        open_test_sch_id = await connection.fetchval(q, test_name, test_descr, start_test_time, end_test_time, open_user_group)
                        L5_map_data = [(open_test_sch_id, int(L5_id)) for L5_id in open_tests]
                    # Insert in test schedule
                    q = "INSERT INTO eg_%s_test_schedules(name, description, sch_start, sch_end, user_group_id) VALUES($1, $2, $3, $4, $5) RETURNING id;" % self.eg_hosttable_prefix
                    sch_id = await connection.fetchval(q, test_name, test_descr, start_test_time, end_test_time, user_group)
                    # Insert in "test-schedule : L5 maps"
                    q = "INSERT INTO eg_%s_test_schedule_l5_map(sch_id, l5_id) VALUES ($1, $2);" % self.eg_hosttable_prefix
                    data = [(sch_id, int(l5_id))  for l5_id in btn_ids]
                    if open_tests:
                        data.extend(L5_map_data)
                    await connection.executemany(q, data)
                    return self.write_api_response(1)

                elif action == 'sch_edit':
                    sch_id = int(self.get_body_argument('update_sch_id'))
                    # Update test schedule
                    q = "UPDATE eg_%s_test_schedules SET name=$1, description=$2, sch_start=$3, sch_end=$4, user_group_id=$5 WHERE ID=$6;" % self.eg_hosttable_prefix
                    await connection.execute(q, test_name, test_descr, start_test_time, end_test_time, user_group, sch_id)
                    # Delete old tests mapped to this schedule
                    q = "DELETE FROM eg_%s_test_schedule_l5_map WHERE sch_id=$1;" % self.eg_hosttable_prefix
                    await connection.execute(q, sch_id)
                    # Update in "test-schedule : L5 maps"
                    q = "INSERT INTO eg_%s_test_schedule_l5_map(sch_id, l5_id) VALUES ($1, $2);" % self.eg_hosttable_prefix
                    data = [(sch_id, int(l5_id))  for l5_id in btn_ids]
                    await connection.executemany(q, data)

                else:
                    raise HTTPError(500)

        self.redirect("/wl_admin/classroom_assist/schedules")

class ClassroomAssistAddOpenTests(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/classroom_assist/add_open_tests.html", rdata=self.eg_hosttable_meta)

        elif action == 'get_l5':
            L3_id = int(self.get_argument('L3_id'))
            allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L4.section_name AS l4_name, L5.ID AS test_id, COALESCE(LL5.test_name, L5.test_name) AS test_name, CAOT.ID IS NOT NULL AS open_test
                    FROM eg_tests AS L5
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    INNER JOIN eg_sections AS L4 ON L5.section_id = L4.ID
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    LEFT JOIN eg_%s_classroom_assistance_open_tests AS CAOT ON CAOT.ID = L5.ID
                    WHERE L4.parent_id = $1 AND ETM.origin_wl_id = ANY($2::INT[]) AND NOT ETM.test_free
                    ORDER BY LL4.popularity;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetch(q, L3_id, allowed_origin_wl_ids)
            response_ds = [[_['test_id'], _['test_name'], _['open_test'], _['l4_name']] for _ in res]
            return self.write_api_response(response_ds)
        
        else:
            return self.write_api_response("", False, "Invalid request!")

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')

        if action == 'update_l5_ids':
            data = escape.json_decode(self.request.body)
            add_l5_ids = data['add_l5_ids']
            remove_l5_ids = data['remove_l5_ids']
            if len(add_l5_ids) == 0 and len(remove_l5_ids) == 0:
                return self.write_api_response("", False, "Blank request!")
            add_l5_ids = [[int(x)] for x in add_l5_ids]
            remove_l5_ids = [int(x) for x in remove_l5_ids]
        
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if len(add_l5_ids) > 0:
                        q = "INSERT INTO eg_%s_classroom_assistance_open_tests(ID) VALUES ($1) ON CONFLICT (ID) DO NOTHING;;" % self.eg_hosttable_prefix
                        await connection.executemany(q, add_l5_ids)
                    if len(remove_l5_ids) > 0:
                        q = "DELETE FROM eg_%s_classroom_assistance_open_tests  WHERE ID = ANY($1::INT[]);" % self.eg_hosttable_prefix
                        await connection.execute(q, remove_l5_ids)
            return self.write_api_response(1)
        
        else:
            return self.write_api_response("", False, "Invalid request!")

        
class ajaxOffers(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action')

        if action == 'get_existing_offers':
            async with self.settings['pool'].acquire() as connection:
                # Currently "offer_type" 3 belongs to the old offers, and we don't allow the editing of it
                q = '''
                    SELECT ID, offer_type::INTEGER, offer_name, offer_info, date_created::TEXT, package_id, book_package_id, mi_package_id 
                    FROM eg_%s_offers
                    WHERE offer_type != 3
                    ORDER BY popularity;
                    ''' % self.eg_hosttable_prefix
                results = await connection.fetch(q)
            response_ds = [[offer['id'], offer['offer_type'], offer['offer_name'], offer['offer_info'], offer['package_id'], offer['book_package_id'], offer['mi_package_id']] for offer in results]
            self.write_api_response(response_ds)

        elif action == 'get_available_pack_types':
            # Order of below listing is important. Hence we haven't choosed dict.
            # Neither OrderedDict because anyway we have to iterate on all, as the order is based on meaning.
            PACK_TYPE_DEFINITIONS = [
                ['PT_1', 'At Level 0: Unlock 1 Tier-1 Packages'],
                ['PT_2', 'At Level 0: Unlock 1 Tier-2 Packages'],
                ['PT_6', 'At Level 0: Unlock all Tier-1 & Tier-2 Package'],
                ['PT_3', 'At Level 0: Unlock all Tier-2 Packages'],
                ['PT_4', 'At Level 2: Unlock 1 Package'],
                ['PT_5', 'At Level 3: Unlock 1 Package'],
                ['PT_7', 'At Level 3: All the Prelims exam in Banking & Insurance'],
                ['PT_8', 'At Level 0: Unlock Bank-Insurance-SSC-Railway (Type 2)'],
                ['PT_9', 'At Level 0: Unlock Bank-Insurance-SSC-Railway (Type 2)'],
                ['PT_10', 'At Level 3: Unlock SBI Mains']
            ]
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EP.pack_type
                    FROM eg_%s_exam_package_wl_client AS EPWC
                    INNER JOIN eg_exam_packages AS EP ON EP.ID = EPWC.ID
                    GROUP BY EP.pack_type
                    ''' % self.eg_hosttable_prefix
                results = await connection.fetch(q)
            available_pack_types = {_['pack_type'] for _ in results}
            response_ds = [pt for pt in PACK_TYPE_DEFINITIONS if pt[0] in available_pack_types]
            self.write_api_response(response_ds)
        
        elif action == 'get_available_l3_book_packages' :
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT DISTINCT ON (L2.EXAM_NAME)
                    L3.ID, L2.EXAM_NAME
                    FROM eg_exams AS L2
                    INNER JOIN eg_sections AS L3 ON L2.ID = L3.exam_id 
                    INNER JOIN eg_book_details AS BD ON BD.l2_id = L2.ID
                    WHERE BD.flipkart_pod_status
                    '''
                results = await connection.fetch(q)
            response_ds = [[_['id'], _['exam_name']] for _ in results] 
            self.write_api_response(response_ds)
        
        elif action == 'get_available_l3_mi_packages' :
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT DISTINCT  on (L2.EXAM_NAME)
                    L3.ID, L2.EXAM_NAME
                    FROM eg_exams AS L2
                    INNER JOIN eg_sections AS L3  ON L2.ID = L3.exam_id 
                    INNER JOIN eg_personal_interview_packages AS PIP ON PIP.l2_id = L2.ID
                    WHERE  PIP.active
                    '''
                results = await connection.fetch(q)
            response_ds = [[_['id'], _['exam_name']] for _ in results] 
            self.write_api_response(response_ds)

        elif action == 'get_bundles_in_pack_type':
            pack_type = self.get_argument('pack_type')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT DISTINCT ON (EEP.bundle_id)
                        EEPWC.pack_name, EEP.bundle_id
                    FROM eg_exam_packages AS EEP
                    INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.id = EEP.id
                    WHERE EEP.pack_type=$1 AND EEP.visibility=9;
                    ''' % self.eg_hosttable_prefix
                results = await connection.fetch(q, pack_type)
            response_ds = [[ _['pack_name'], _['bundle_id']] for _ in results]
            self.write_api_response(response_ds)

        elif action == 'get_packs_in_bundle':
            bundle_id = self.get_argument('bundle_id')
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT level_applicable FROM eg_exam_packages WHERE bundle_id = $1 GROUP BY level_applicable"
                la = await connection.fetch(q, int(bundle_id))
                if la[0]['level_applicable'] == 3:
                    q = '''
                        SELECT EEP.id, EEP.validity::INTEGER, EEPWC.pack_curr_price::FLOAT, EEPWC.pack_orig_price::FLOAT
                        FROM eg_exam_packages AS EEP
                        INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.id = EEP.id
                        WHERE EEP.bundle_id=$1 AND EEP.visibility=9
                        GROUP BY EEP.id, EEPWC.pack_name, EEP.validity, EEPWC.pack_curr_price, EEPWC.pack_orig_price;
                        ''' % self.eg_hosttable_prefix
                else:
                    q = '''
                        SELECT EEP.id, EEP.validity::INTEGER, EEPWC.pack_curr_price::FLOAT, EEPWC.pack_orig_price::FLOAT
                        FROM eg_exam_packages AS EEP
                        INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.id = EEP.id
                        WHERE EEP.bundle_id=$1 AND EEP.visibility=9
                        GROUP BY EEP.id, EEPWC.pack_name, EEP.validity, EEPWC.pack_curr_price, EEPWC.pack_orig_price;
                        ''' % self.eg_hosttable_prefix
                results = await connection.fetch(q, int(bundle_id) )
            response_ds = [[_['id'], _['validity'], _['pack_curr_price'], _['pack_orig_price']] for _ in results]
            self.write_api_response(response_ds)

        elif action == 'get_available_book_packages' :
            l3_id = int(self.get_argument('l3_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT BD.ID, BD.book_title AS book_title, BD.book_subtitle AS book_subtitle, BD.curr_price::FLOAT, BD.orig_price::FLOAT
                    FROM eg_book_details AS BD
                    INNER JOIN eg_exams AS L2 ON L2.ID = BD.l2_id
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    WHERE L3.ID = $1 AND BD.flipkart_pod_status
                    ORDER BY BD.curr_price;
                    '''
                db_result_book_packages = await connection.fetch(q, l3_id)
            response_ds = [[_['id'], '%s %s' % (_['book_title'], _['book_subtitle']), float(_['curr_price']), float(_['orig_price'])] for _ in db_result_book_packages]
            self.write_api_response(response_ds)
        
        elif action == 'get_available_mi_packages' :
            l3_id = int(self.get_argument('l3_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT PIP.ID, PIP.pi_sessions_count, PIP.curr_price::FLOAT
                    FROM eg_personal_interview_packages AS PIP
                    INNER JOIN eg_exams AS L2 ON L2.ID = PIP.l2_id
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    WHERE L3.ID = $1 AND active
                    ORDER BY PIP.curr_price;
                    '''
                db_result_mi_packages = await connection.fetch(q, l3_id)
            response_ds = [[_['id'], _['pi_sessions_count'], float(_['curr_price'])] for _ in db_result_mi_packages]
            self.write_api_response(response_ds)

        elif action == 'get_packs_using_exam_ids':
            exam_ids = self.get_argument('exam_ids')
            exam_ids = escape.json_decode(exam_ids)
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EP.ID AS pack_id, EP.pack_name AS pack_name, EP.price::INTEGER AS pack_price, EP.orig_price::INTEGER AS pack_orig_price, EP.validity::INTEGER AS pack_validity
                    FROM eg_exam_packages AS EP
                    INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id=EP.ID
                    WHERE (EP.pack_type='PT_1' OR EP.pack_type='PT_2') AND EP.visibility=9 AND EP.validity=365 AND EPMT.exam_id=ANY($1::INT[]);
                    '''
                results = await connection.fetch(q, exam_ids)
            response_ds = [[_['pack_id'], _['pack_name'], _['pack_price'], _['pack_orig_price'], _['pack_validity']] for _ in results]
            self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        media_category = 'offers'

        if action == 'offer_add':
            '''
            Offers can be of following types:
                A. Type 1: Branding offers
                        These are branding offers meant to display a branding image and a target URL associated with that image.
                        When a user clicks on this image, target URL will be opened. Image has to be uploaded in 2 dimensions: mobile & desktop
                        Hence while creating them, we need to choose the following:
                            1. Image Onclick target URL
                            2. Image (mobile and desktop)

                B. Type 2: Package Promotional Offers
                        These offers are used to promote existing packages offerred on testseries website and any coupon that
                        can be applied on it.
                        Hence while creating them, we need to choose the following:
                            1. Target Package
                            2. Auto apply coupon (optional)
                            3. Image (mobile and desktop)
            '''
            offer_name = await self.sanitize_input(self.get_body_argument('offer_name'))
            android_only = self.get_body_argument('android_only', None)
            offer_type = int(self.get_body_argument('offer_type'))
            image_mobile_file_handle = self.request.files['offer_image_mobile'][0]
            target_url = self.get_body_argument('target_url', None)
            package_id = self.get_body_argument('packages', None)
            book_package_id = self.get_body_argument('book_packages', None)
            mi_package_id = self.get_body_argument('mi_packages', None)

            coupon_code = self.get_body_argument('offer_coupon_code', None)

            android_only_offer = True if android_only else False

            if not android_only:
                image_desktop_file_handle = self.request.files['offer_image_desktop'][0]

            # Argument sanitization and consistency assurance
            if package_id:
                package_id = int(package_id)
            if book_package_id:
                book_package_id = int(book_package_id)
            if mi_package_id:
                mi_package_id = int(mi_package_id)            
            if coupon_code:
                coupon_code = await self.sanitize_input(coupon_code)

            image_desktop_abs_path = saveImageFileUsingFileHandle(media_category, self.eg_hosttable_prefix, image_desktop_file_handle) if not android_only else None
            image_mobile_abs_path = saveImageFileUsingFileHandle(media_category, self.eg_hosttable_prefix, image_mobile_file_handle)

            offer_info_ds = {
                'image_urls': [image_desktop_abs_path, image_mobile_abs_path]
            }
            if offer_type == 1:
                if target_url is not None:
                    offer_info_ds['target_url'] = target_url

            elif offer_type == 2:
                if coupon_code is not None:
                    offer_info_ds['coupon_code'] = coupon_code

            # Convert the DS into JSON
            offer_info_ds = escape.json_encode(offer_info_ds)

            # Insert newly created offer
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Fetch maximum popularity of the offers
                    q = "SELECT COALESCE(MAX(popularity), 0)+1 FROM eg_%s_offers" % self.eg_hosttable_prefix
                    popularity = await connection.fetchval(q)
                    q = "INSERT INTO eg_%s_offers(offer_name, offer_info, offer_type, package_id, popularity, android_only, book_package_id, mi_package_id) VALUES($1, $2, $3, $4, $5, $6, $7, $8);" % self.eg_hosttable_prefix
                    await connection.fetchval(q, offer_name, offer_info_ds, offer_type, package_id, popularity, android_only_offer, book_package_id, mi_package_id)
            self.redirect('/wl_admin/customize_website/offers')

        elif action == 'offer_delete':
            offer_id = int(self.get_argument('offer_id'))
            # Delete offer from database
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_%s_offers WHERE ID=$1 RETURNING offer_info;" % self.eg_hosttable_prefix
                    offer_info = await connection.fetchval(q, offer_id)
            # Delete the images associated with this offer
            if offer_info:
                offer_info = escape.json_decode(offer_info)
                base_path = getWhitelabelClientMediaLocation(media_category, self.eg_hosttable_prefix)
                for image_url in offer_info['image_urls']:
                    # Checking if image is stored in client's folder as we will only delete image when it is in client's folder
                    # It is done for avoiding default android offer image which available in "static\images\offer_images"
                    if base_path in image_url:
                        image_name = os.path.basename(image_url)
                        deleteImageFileUsingIdFilename(media_category, self.eg_hosttable_prefix, image_name)

            self.redirect('/wl_admin/customize_website/offers')
        
        elif action == 'offer_reorder':
            data = escape.json_decode(self.request.body)
            if 'hidden_offer_ids' in data:
                # Update offer ordering
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = 'UPDATE eg_%s_offers SET popularity=$1 WHERE ID=$2;' % self.eg_hosttable_prefix
                        await connection.executemany(q, data['hidden_offer_ids'])
                self.write_api_response(1)
            else:
                return self.write_api_response("", False, "Insufficient data!")

        else:
            raise HTTPError(500, "Invalid action")


class ajaxCurrentAffairs(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/customize_website/create_current_affairs.html", rdata = self.eg_hosttable_meta)

        if action == 'get_current_affairs':
            from_date = self.get_argument('from_date', None)
            to_date = self.get_argument('to_date', None)
            page = int(self.get_argument('page'))
            optional_q, optional_q_args = [], []
            # CASE: Date
            if from_date:
                q = 'target_date >= $%s' % str(len(optional_q)+2)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'target_date <= $%s' % str(len(optional_q)+2)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)
            
            max_rows = 20
            offset = (page - 1) * max_rows
            optional_q = 'AND %s' % ' AND '.join(optional_q) if optional_q else ''
            async with self.settings['pool'].acquire() as connection:
                q = """
                    SELECT id, title_1, title_2, content_1, content_2, target_date::TEXT, date_created::TEXT, COUNT(1) OVER() AS total_count
                    FROM eg_current_affairs WHERE origin_wl_id = $1 
                    %s
                    ORDER BY target_date DESC
                    LIMIT %s OFFSET %s;
                    """ % (optional_q, max_rows, offset)
                res = await connection.fetch(q, self.eg_hosttable_prefix, *optional_q_args)
                current_affair_preference = None
                if page == 1:
                    q = '''
                        SELECT meta_value 
                        FROM eg_whitelabel_client_features  
                        WHERE client_id = $1 AND meta_key = $2;
                    '''
                    current_affair_preference = await connection.fetchval(q, self.eg_hosttable_prefix, 'current_affair_preference')
            response_ds = {}
            response_ds["info"] = [[{'1': _['title_1'], '2': _['title_2']}, {'1': _['content_1'], '2': _['content_2']}, _['id'], _['target_date']] for _ in res]
            response_ds['count'] = res[0]['total_count'] if res else 0
            response_ds['current_affair_preference'] = current_affair_preference
            return self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action', None)
        if action == 'set_current_affair_preference':
            preference = self.get_body_argument('preference')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if preference == '0':
                        q = '''
                            DELETE FROM eg_whitelabel_client_features
                            WHERE meta_key = $1 AND client_id = $2;
                            '''
                        await connection.execute(q, 'current_affair_preference', self.eg_hosttable_prefix)
                    else:
                        q = '''
                            INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                            VALUES($1, $2, $3)
                            ON CONFLICT(client_id, meta_key) DO UPDATE
                            SET meta_value = $3;
                            '''
                        await connection.execute(q, self.eg_hosttable_prefix, "current_affair_preference", preference)
            self.write_api_response(1)

        elif action == 'delete_current_affair':
            current_affair_id = int(self.get_body_argument('current_affair_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_current_affairs WHERE ID = $1 AND origin_wl_id = $2;"
                    await connection.execute(q, current_affair_id, self.eg_hosttable_prefix)
            return self.write_api_response(1)
        
        else:
            content = escape.json_decode(self.get_body_argument('content'))
            # Check content data
            if not content:
                return self.write_api_response("", False, "content not found")
            target_date = datetime.strptime(self.get_body_argument('target_date'), "%Y-%m-%d")
            # Insert current affairs data and if editing is preformed then update the data
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_current_affairs(title_1, title_2, content_1, content_2, target_date, origin_wl_id)
                        VALUES($1, $2, $3, $4, $5, $6)
                        ON CONFLICT(origin_wl_id, target_date) DO UPDATE
                        SET title_1 = $1, title_2 = $2, content_1 = $3, content_2 = $4;
                        '''
                    await connection.execute(q, content["1"]['title'], content["2"]['title'], escape.json_encode(content["1"]['desc']), escape.json_encode(content["2"]['desc']), target_date, self.eg_hosttable_prefix)

            self.write_api_response(1)


class ajaxDailyNews(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/customize_website/create_daily_news.html", rdata = self.eg_hosttable_meta)

        if action == 'get_daily_news':
            from_date = self.get_argument('from_date', None)
            to_date = self.get_argument('to_date', None)
            page = int(self.get_argument('page'))
            optional_q, optional_q_args = [], []
            # CASE: Date
            if from_date:
                q = 'date_created >= $%s' % str(len(optional_q)+2)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'date_created <= $%s' % str(len(optional_q)+2)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)
            max_rows = 20
            offset = (page - 1) * max_rows
            optional_q = 'AND %s' % ' AND '.join(optional_q) if optional_q else ''
            response_ds = {}
            async with self.settings['pool'].acquire() as connection:
                q = """
                    SELECT id, title, content, image, date_created::TEXT, COUNT(1) OVER() AS total_count
                    FROM eg_current_news WHERE origin_wl_id = $1 
                    %s
                    ORDER BY date_created DESC, id DESC
                    LIMIT %s OFFSET %s;
                    """ % (optional_q, max_rows, offset)
                res = await connection.fetch(q, self.eg_hosttable_prefix, *optional_q_args)
                if page == 1:
                    q = '''
                        SELECT meta_value 
                        FROM eg_whitelabel_client_features 
                        WHERE client_id = $1 AND meta_key = $2;
                        '''
                    daily_news_preference = await connection.fetchval(q, self.eg_hosttable_prefix, 'daily_news_preference')
                    response_ds['preference'] = daily_news_preference
            response_ds["info"] = [[ _['id'],  _['title'], _['content'], _['image'], _['date_created']] for _ in res]
            response_ds['count'] = res[0]['total_count'] if res else 0
            return self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action', None)
        if action is None:
            news_title = self.get_body_argument('news_title')
            news_desc = self.get_body_argument('news_desc')
            news_id = self.get_body_argument('news_id')
            news_thumbnail_url = None
            if news_id:
                news_id = int(news_id)
                news_thumbnail_url = self.get_body_argument('news_thumbnail_url')
            news_thumbnail = self.request.files.get("news_thumbnail")
            if news_thumbnail is not None:
                news_thumbnail_url = saveImageFileUsingFileHandle('current_news', self.eg_hosttable_prefix, news_thumbnail[0])

            # Insert Daily news data and if editing is preformed then update the data
            current_time = getCurrentTime().strftime("%Y/%m/%d %H:%M:%S%z")
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if news_id:
                        q = '''
                            UPDATE eg_current_news
                            SET title = $1, content = $2, image = $3
                            WHERE origin_wl_id = $4 AND ID = $5;
                            '''
                        await connection.execute(q, news_title, news_desc, news_thumbnail_url, self.eg_hosttable_prefix, news_id)
                    else:
                        q = '''
                            INSERT INTO eg_current_news(title, content, image, origin_wl_id, date_created)
                            VALUES($1, $2, $3, $4, $5);
                            '''
                        await connection.execute(q, news_title, news_desc, news_thumbnail_url, self.eg_hosttable_prefix, datetime.strptime(current_time, "%Y/%m/%d %H:%M:%S%z"))
            return self.write_api_response(1)
            
        elif action == 'set_daily_news_preference':
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                        VALUES($1, $2, $3)
                        ON CONFLICT(client_id, meta_key) 
                        DO UPDATE SET meta_value = $3;
                        '''
                    await connection.execute(q, self.eg_hosttable_prefix, "daily_news_preference", self.get_body_argument('preference'))
            return self.write_api_response(1)
        
        elif action == 'delete_news':
            news_id = int(self.get_body_argument('news_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_current_news WHERE ID = $1 AND origin_wl_id = $2;"
                    await connection.execute(q, news_id, self.eg_hosttable_prefix)
            return self.write_api_response(1)


class ajaxUpdateSiteInfo(BaseHandler):
    @userAccessByRole
    async def get(self):
        res = None
        target_table = 'eg_whitelabel_client_meta'
        if self.get_argument('company_details', None) is not None:
            allowed_non_file_keys = SETTINGS_META_KEYS['site_info']['card_1']
            if self.eg_hosttable_meta['payu_exclusive']:
                allowed_non_file_keys += SETTINGS_META_KEYS['site_info']['payu_exclusive']
        elif self.get_argument('url_details', None) is not None:
            allowed_non_file_keys = SETTINGS_META_KEYS['site_info']['card_2']
        elif self.get_argument('payment_info', None) is not None:
            allowed_non_file_keys = SETTINGS_META_KEYS['site_info']['card_3']
        elif self.get_argument('seo_meta_info', None) is not None:
            allowed_non_file_keys = SETTINGS_META_KEYS['site_info']['card_4']
        elif self.get_argument('social_login_info', None) is not None:
            allowed_non_file_keys = SETTINGS_META_KEYS['site_info']['card_5']
        elif self.get_argument('email_service_info', None) is not None:
            allowed_non_file_keys = SETTINGS_META_KEYS['site_info']['card_6']
        elif self.get_argument('sms_service_info', None) is not None:
            target_table = 'eg_whitelabel_client_features'
            allowed_non_file_keys = SETTINGS_META_KEYS['site_info']['card_7']
        elif self.get_argument('get_allowed_msg_templates', None) is not None:
            template_ds = getSmsTemplates(self.eg_hosttable_prefix==self.settings['whitelabel_priviledge_client_id'])
            for temp_id in template_ds:
                if temp_id == 1:
                    template_ds[temp_id] = template_ds[temp_id] % ('name_brand_for_otp_template', "{'#var#'}")
                elif temp_id == 2:
                    template_ds[temp_id] = template_ds[temp_id] % ('name_brand_for_otp_template', "{'#var#'}", self.eg_hosttable_meta['fqdn'])
                elif temp_id == 3:
                    template_ds[temp_id] = template_ds[temp_id] % ('name_brand_for_otp_template', "{'#var#'}")

            return self.write(template_ds)
        elif self.get_argument('allowed_sms_provider', None) is not None:
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                enabled_sms_provider = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_sms_provider')
                data = {'enabled_sms_provider' : enabled_sms_provider}
                return self.write(data)
        else:
            return
            
        # Get the values for the keys
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT meta_key, meta_value FROM %s WHERE client_id=$1 AND meta_key = ANY($2::text[]);" % target_table
                res = await connection.fetch(q, self.eg_hosttable_prefix, allowed_non_file_keys)
        # Aggregate data and send response
        data = {x['meta_key']:x['meta_value'] for x in res}
        key = []
        if 'ios_main_app_url' in allowed_non_file_keys:
            key.append('ft_ios_app_created')
        if 'url_telegram' in allowed_non_file_keys: 
            key.append('url_telegram')
        if key:
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);"
                db_result_key_data = await connection.fetch(q, self.eg_hosttable_prefix, key)
        
            for db_result in db_result_key_data:
                if db_result['meta_key'] == 'ft_ios_app_created':
                    ft_ios_app_created_json = escape.json_decode(db_result['meta_value'])
                    data['ios_main_app_url'] = ft_ios_app_created_json.get('ios_main_app_url')
                if db_result['meta_key'] == 'url_telegram':
                        data['url_telegram'] = db_result['meta_value']
        return self.write(data)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action', None)
        if action is None:
            data = []
            otp_verification_status = await self.sanitize_input(self.get_body_argument('otp_verification_status', None))
            allowed_non_file_keys = SETTINGS_META_KEYS['site_info']['card_1'] + SETTINGS_META_KEYS['site_info']['card_2'] + \
                                    SETTINGS_META_KEYS['site_info']['card_3'] + SETTINGS_META_KEYS['site_info']['card_4'] + SETTINGS_META_KEYS['site_info']['card_6'] + SETTINGS_META_KEYS['site_info']['card_7']
            if self.eg_hosttable_meta['payu_exclusive']:
                allowed_non_file_keys += SETTINGS_META_KEYS['site_info']['payu_exclusive']
            for key in self.request.body_arguments.keys():
                # If no files are uploaded, then file name comes in body_arguments.
                # In such cases it should explicitly be rejected, as it can overwrite known value with empty string
                if key in SETTINGS_META_KEYS['site_info']['file_meta_keys']:
                    continue
                # Also don't accept the non-standard keys
                if key not in allowed_non_file_keys:
                    continue
                value = await self.sanitize_input(self.get_body_argument(key))
                if not key == 'ios_main_app_url' and not key == 'url_telegram':
                    data.append([value, key, self.eg_hosttable_prefix])
                feature_keys = ['sms_cred_and_templates']
                target_table = 'eg_whitelabel_client_features' if key in feature_keys else 'eg_whitelabel_client_meta'

                # condition is used to check if client is adding the android app url
                if key == "android_main_app_url" and len(value) > 0:
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                            SELECT meta_value
                            FROM eg_whitelabel_client_meta
                            WHERE client_id = $1 AND meta_key = $2
                            '''
                        android_app_url = await connection.fetchval(q, self.eg_hosttable_prefix, "android_main_app_url")
                        # Condition is used to check if android app url is added first time by the user then we will insert a default offer in client offer table
                        if not android_app_url:
                            q = "SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id=$1 AND meta_key = ANY($2::TEXT[]);"
                            meta_keys = ['ft_show_news_and_current_affairs', 'ft_show_quizes']
                            db_result_rows_client_features = await connection.fetchval(q, self.eg_hosttable_prefix, meta_keys)

                            # Condition is added to check both show quiz and show daily news and articles are not allowed to client.
                            if not db_result_rows_client_features:
                                offer_type = 1   # Branding offers
                                is_offer_available = False
                                q = "SELECT offer_info FROM  eg_%s_offers WHERE offer_type = $1" % self.eg_hosttable_prefix
                                db_result_available_offer = await connection.fetch(q, offer_type)

                                # Checking if client is not already added any branding offer
                                if db_result_available_offer:
                                    for offer in db_result_available_offer:
                                        offer_info = escape.json_decode(offer['offer_info'])
                                        if offer_info["image_urls"][1]:
                                            is_offer_available = True
                                            break
                                if not is_offer_available:
                                    offer_info_ds = {
                                        "target_url": "",
                                        "image_urls": [None, "/static/images/offer_images/default_android_banner.jpg"]
                                    }
                                    async with connection.transaction():
                                        q = "INSERT INTO eg_%s_offers(offer_name, offer_info, offer_type, package_id, popularity, android_only, book_package_id, mi_package_id) VALUES($1, $2, $3, $4, $5, $6, $7, $8);" % self.eg_hosttable_prefix
                                        await connection.execute(q, "Default Android Offer", escape.json_encode(offer_info_ds), 1, None, 0, True, None, None)
                
                elif key == 'ios_main_app_url':
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                            SELECT meta_value
                            FROM eg_whitelabel_client_features
                            WHERE client_id = $1 AND meta_key = $2;
                            '''
                        ft_ios_app_created_data = await connection.fetchval(q, self.eg_hosttable_prefix, "ft_ios_app_created")
                    
                    ft_ios_app_created_json = escape.json_decode(ft_ios_app_created_data) if ft_ios_app_created_data else dict()
                 
                    if not value and 'ios_main_app_url' in ft_ios_app_created_json:
                        ft_ios_app_created_json.pop('ios_main_app_url')
                    else:
                        ft_ios_app_created_json["ios_main_app_url"] = value
                    async with self.settings['pool'].acquire() as connection:
                        async with connection.transaction():
                            if not ft_ios_app_created_json:
                                q = '''
                                    DELETE FROM eg_whitelabel_client_features
                                    WHERE meta_key = $1 AND client_id = $2;
                                    '''
                                await connection.execute(q, 'ft_ios_app_created', self.eg_hosttable_prefix)
                            else:
                                q = '''
                                    INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                                    VALUES($1, $2, $3)
                                    ON CONFLICT(client_id, meta_key) 
                                    DO UPDATE SET meta_value = $3;
                                    '''
                                await connection.execute(q, self.eg_hosttable_prefix, 'ft_ios_app_created', escape.json_encode(ft_ios_app_created_json))
                                
                elif key == 'url_telegram':
                    async with self.settings['pool'].acquire() as connection:
                        async with connection.transaction():
                            if not value:
                                q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                                await connection.execute(q, self.eg_hosttable_prefix, 'url_telegram')
                            else:
                                q = '''
                                    INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                                    VALUES($1, $2, $3)
                                    ON CONFLICT(client_id, meta_key) 
                                    DO UPDATE SET meta_value = $3;
                                    '''
                                await connection.execute(q, self.eg_hosttable_prefix, 'url_telegram', value)

            # Pick file keys if present
            for fmt in SETTINGS_META_KEYS['site_info']['file_meta_keys']:
                if self.request.files.get(fmt):
                    file_abspath = saveFileUsingFileHandle(self.request.files[fmt][0])
                    data.append([file_abspath, fmt, self.eg_hosttable_prefix])
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = """
                        INSERT INTO %s(meta_value, meta_key, client_id)
                        VALUES($1, $2, $3)
                        ON CONFLICT(meta_key, client_id) DO UPDATE
                        SET meta_value=$1;
                        """ % target_table
                    await connection.executemany(q, data)
                    if otp_verification_status:
                        q = '''
                            UPDATE eg_whitelabel_client_features
                            SET meta_value = $1
                            WHERE meta_key = $2 AND client_id = $3;
                            '''
                        await connection.execute(q, otp_verification_status, 'ft_allow_sms_provider', self.eg_hosttable_prefix)
                    # Here adding auto_load value "true" to some given inserted meta values, so that these keys can render easily.
                    # In future more keys can be added to this list.
                    renderable_keys_to_update = [_[1] for _ in data if _[1] in ['seo_gtm_code', 'seo_facebook_pixel_id']]
                    if renderable_keys_to_update:
                        q = '''
                            UPDATE eg_whitelabel_client_meta
                            SET auto_load = TRUE
                            WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                            '''
                        await connection.execute(q, self.eg_hosttable_prefix, renderable_keys_to_update)
            await broadcastUpdate(self.settings['log'], self.eg_hosttable_prefix)
            self.clear_cookie(name="client_meta", domain=self.eg_hosttable_meta['cookie_domain'], path="/")
            return self.write("1")

        elif action == 'test_email_service':
            event_name = 'DASHBOARD_USERCREATION'
            audience_name = 'USER'
            # Get msg_id as they are necessary to instantiate "Mail_Notification" class for test mail.
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT ENM.ID
                        FROM eg_notification_messages AS ENM
                        INNER JOIN eg_notifications AS EN ON EN.ID = ENM.notification_id
                        WHERE EN.event_name = $1 AND EN.audience_name = $2;
                        '''
                    msg_id = await connection.fetchval(q, event_name, audience_name)

                    q = "SELECT user_email FROM eg_%s_users WHERE ID = $1;" % self.eg_hosttable_prefix
                    user_email = await connection.fetchval(q, self.current_user)

            # test mail DS strictly follows the ones as described in "Mail_Notification"
            test_mail = {
                'test_msg_id': msg_id,
                'send_to_name': self.current_user_name,
                'send_to_email': user_email
            }
            await sendMailNotification(self.settings['pool'], self.eg_hosttable_prefix, event_name, audience_name, "", test_mail)
            return self.write_api_response(1)


class HomePage(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None or action == 'initial_call':
            return self.render("wl_admin/homepage.html", rdata=self.eg_hosttable_meta)

        days = int(self.get_argument('days'))
        allowed_courses = escape.json_decode(self.get_argument('allowed_courses'))
        response_ds = {
            'user_count': 0,
            'exam_count': 0,
            'total_earnings': 0,
            'video_courses_count': 0,
            'live_class_courses_count': 0,
            'ebook_courses_count': 0,
            'total_books_count' : 0,
            'total_pi_count' : 0,
            'exam_distribution': None,
            'user_test_attempted': None,
            'signup_distribution': None,
            'payment_distribution': None,                       # Store payment amount/payment transaction data which will used by payment pie chart.
            'payment_distribution_transaction': None,           # Store payment transaction data which will be used by payment_vs_signup_graph bar chart
            'free_tests_attempted_distribution': None,
            'user_passed_qc': None
        }
        # Idea of day start/end should follow the 12 am concept by local timezone instead of UTC
        datetime_start = datetime.now(tz.gettz('Asia/Kolkata')).replace(hour=0, minute=0, second=0, microsecond=0)
        if days == 1:                                 # CASE: Yesterday
            datetime_end = datetime_start               # Today 12 am at local timezone
            datetime_start -= timedelta(days=1)         # Yestartday 12 am at local timezone
        else:
            datetime_end = getCurrentTime()             # Now at UTC timezone
            datetime_start -= timedelta(days=days)      # Any previous date at 12 am

        if action == 'exam_distribution' or action == 'all':
            exam_count, user_count = 0, 0
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_tests WHERE section_id IN (SELECT ID FROM eg_%s_section_subscription WHERE level=4);" % self.eg_hosttable_prefix
                exam_count = await connection.fetchval(q)
                q = "SELECT reltuples::bigint AS total_users FROM pg_class where relname='eg_%s_users'" % self.eg_hosttable_prefix
                user_count = await connection.fetchval(q)
                q = '''
                    SELECT L0.exam_name, COUNT(1) AS total
                    FROM eg_tests AS L5
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=L5.ID
                    INNER JOIN eg_sections AS L4 ON L5.section_id=L4.ID
                    INNER JOIN eg_exams AS L2 ON L4.exam_id=L2.ID
                    INNER JOIN eg_exams AS L1 ON L2.parent_id=L1.ID
                    INNER JOIN eg_exams AS L0 ON L1.parent_id=L0.ID
                    INNER JOIN eg_%s_section_subscription AS ESS ON L4.ID=ESS.ID
                    WHERE ETM.origin_wl_id = ANY($1::int[])
                    GROUP BY L0.ID;
                    ''' % self.eg_hosttable_prefix
                resp = await connection.fetch(q, [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix])
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_features
                    WHERE meta_key = $1 and client_id = $2;
                    '''
                allowed_sub_admin_count = await connection.fetchval(q, 'ft_allow_sub_admin_access', self.eg_hosttable_prefix)
                if allowed_sub_admin_count:
                    q = '''
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = $1;
                        '''
                    additional_users_data = await connection.fetchval(q, 'additional_users')
                    additional_users = [_['user_email'] for _ in escape.json_decode(additional_users_data)]
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_%s_users
                        WHERE access_level != 9 AND NOT user_email = ANY($1::TEXT[]);
                        ''' % self.eg_hosttable_prefix
                    sub_admin_count = await connection.fetchval(q, additional_users)
                    response_ds['sub_admin_count'] = int(allowed_sub_admin_count)
                    response_ds['remaining_sub_admin_count'] = int(allowed_sub_admin_count) + 1 - sub_admin_count
            response_ds['user_count'] = user_count
            response_ds['exam_count'] = exam_count
            response_ds['exam_distribution'] = [(_['exam_name'], _['total']) for _ in resp]

        if action in ['signup_distribution', 'payment_vs_signup_graph', 'all']:
            async with self.settings['pool'].acquire() as connection:
                # extract data for signup_distribution
                q = '''
                    SELECT XDA.device_name, APP.package_name, L2.exam_name AS l2_name, COUNT(EU.user_name)
                    FROM eg_%s_users AS EU
                    INNER JOIN eg_xda_devices AS XDA ON XDA.ID=EU.xda_device_id
                    LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID=EU.android_app_package_version_id
                    LEFT JOIN eg_android_app_packages AS APP ON APP.ID=APV.app_package_id
                    LEFT JOIN eg_exams AS L2 ON L2.ID = APP.l2_id
                    WHERE EU.date_created BETWEEN $1 AND $2
                    GROUP BY XDA.ID, APP.ID, L2.ID;
                    ''' % (self.eg_hosttable_prefix)
                resp = await connection.fetch(q, datetime_start, datetime_end)
            response_ds['signup_distribution'] = [(_['device_name'], _['package_name'], _['l2_name'], _['count']) for _ in resp]

        if (action in ['user_passed_qc', 'all']) and (self.eg_hosttable_prefix in [self.settings['whitelabel_priviledge_client_id'], 2]):
            async with self.settings['pool'].acquire() as connection:
                # extract data for QC
                q = '''
                    SELECT SUM(ETM.qc_completed) AS total_completed_qc, COUNT(1) AS qc_count, L2.exam_name AS l2_name, L1.exam_name AS l1_name
                    FROM eg_test_meta AS ETM
                    INNER JOIN eg_tests AS ET ON ET.ID = ETM.ID
                    INNER JOIN eg_sections AS ES ON ES.ID = ET.section_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = ES.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    GROUP BY L2.ID, L1.ID;
                    '''
                resp = await connection.fetch(q)
            response_ds['user_passed_qc'] = [(_['l1_name'], _['l2_name'], int(_['total_completed_qc']), _['qc_count']*100) for _ in resp]

        if action in ['payment_distribution', 'payment_vs_signup_graph', 'all']:
            payment_graph_type = self.get_argument('payment_graph_type', None)
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COALESCE(SUM(amount), 0)::FLOAT FROM eg_%s_payment_transactions;" % self.eg_hosttable_prefix
                total_earnings = await connection.fetchval(q)

                if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                    q = '''
                        SELECT total_books.total_books_count, total_pi.total_pi_count
                        FROM (SELECT COUNT(1) AS total_books_count FROM eg_book_details WHERE flipkart_pod_status = TRUE) AS total_books,
                             (SELECT COUNT(1) AS total_pi_count FROM eg_personal_interview_packages WHERE active = TRUE) AS total_pi;
                        '''
                    db_result_pi_and_books_count = await connection.fetchrow(q)
                    response_ds['total_books_count'] = db_result_pi_and_books_count['total_books_count']
                    response_ds['total_pi_count'] = db_result_pi_and_books_count['total_pi_count']

                optional_q, optional_course_count_key, courses_count= "", [], dict()
                if allowed_courses['ft_allow_e_library']:
                    optional_course_count_key.append("COUNT(DISTINCT(EBC.ID)) AS total_ebook_courses")
                    optional_q += "\nLEFT JOIN eg_ebook_courses AS EBC ON EBC.l2_id = L2.ID AND EBC.origin_wl_id = $1 AND EBC.active = TRUE"
                if allowed_courses['ft_allow_video_course']:
                    optional_course_count_key.append("COUNT(DISTINCT(VC.ID)) AS total_video_courses")
                    optional_q += "\nLEFT JOIN eg_video_courses AS VC ON VC.l2_id = L2.ID AND VC.origin_wl_id = $1 AND VC.active = TRUE"
                if allowed_courses['ft_allow_live_classes']:
                    optional_course_count_key.append("COUNT(DISTINCT(LCC.ID)) AS total_live_class_courses")
                    optional_q += "\nLEFT JOIN eg_live_class_courses AS LCC ON LCC.l2_id = L2.ID AND LCC.origin_wl_id = $1 AND LCC.active = TRUE"
                optional_course_count_key = ", ".join(optional_course_count_key)
                if optional_course_count_key:
                    q = '''
                        SELECT %s
                        FROM eg_exams AS L2
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID %s;
                        ''' % (optional_course_count_key, self.eg_hosttable_prefix, optional_q)
                    db_result_courses_count = await connection.fetchrow(q, self.eg_hosttable_prefix)
                    courses_count = dict(db_result_courses_count)
                response_ds['ebook_courses_count'] = courses_count.get('total_ebook_courses')
                response_ds['live_class_courses_count'] = courses_count.get('total_live_class_courses')
                response_ds['video_courses_count'] = courses_count.get('total_video_courses')
                # extract data for payment_distribution
                if payment_graph_type == 'transaction' or action in ['all', 'payment_vs_signup_graph']:
                    q = '''
                        SELECT XDA.device_name, APP.package_name, L2.exam_name AS l2_name, COUNT(PT.user_id)
                        FROM eg_%s_payment_transactions AS PT
                        INNER JOIN eg_xda_devices AS XDA ON XDA.ID=PT.xda_device_id
                        LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID=PT.android_app_package_version_id
                        LEFT JOIN eg_android_app_packages AS APP ON APP.ID=APV.app_package_id
                        LEFT JOIN eg_exams AS L2 ON L2.ID = APP.l2_id
                        WHERE PT.coupon_id IS NULL AND PT.date_created BETWEEN $1 AND $2
                        GROUP BY XDA.ID, APP.ID, L2.ID;
                        ''' % (self.eg_hosttable_prefix)
                    resp = await connection.fetch(q, datetime_start, datetime_end)
                    response_ds['payment_distribution'] = [(_['device_name'], _['package_name'], _['l2_name'], _['count']) for _ in resp]

                if payment_graph_type == 'amount':
                    q = '''
                        SELECT XDA.device_name, APP.package_name, L2.exam_name AS l2_name, SUM(amount)::FLOAT AS amount, COUNT(PT.user_id) AS user_count
                        FROM eg_%s_payment_transactions AS PT
                        INNER JOIN eg_xda_devices AS XDA ON XDA.ID=PT.xda_device_id
                        LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID=PT.android_app_package_version_id
                        LEFT JOIN eg_android_app_packages AS APP ON APP.ID=APV.app_package_id
                        LEFT JOIN eg_exams AS L2 ON L2.ID = APP.l2_id
                        WHERE PT.coupon_id IS NULL AND PT.date_created BETWEEN $1 AND $2
                        GROUP BY XDA.ID, APP.ID, L2.ID;
                        ''' % (self.eg_hosttable_prefix)
                    resp = await connection.fetch(q, datetime_start, datetime_end)  
                    response_ds['payment_distribution'] = [(_['device_name'], _['package_name'], _['l2_name'], _['amount'], _['user_count']) for _ in resp]
            response_ds['total_earnings'] = total_earnings

        if action in ['free_tests_attempted_distribution', 'all']:
            async with self.settings['pool'].acquire() as connection:
                key_name = 'analytics_free_test_attempted_%s_days' % days
                # Idea of this query is to get all the users who give test without purchasing package
                q = "SELECT key_value, last_update_date::TEXT FROM eg_cached_data_per_portal WHERE origin_wl_id=$1 AND key_name=$2"
                res = await connection.fetchrow(q, self.eg_hosttable_prefix, key_name)
            if res:
                response_ds['free_tests_attempted_distribution'] = {
                    'data': escape.json_decode(res['key_value']),
                    'last_update_date': res['last_update_date']
                }

        if action in ['user_test_attempted', 'all']:
            async with self.settings['pool'].acquire() as connection:
                key_name = 'analytics_user_test_attempted_%s_days' % days
                # Idea of this query is to get all the users who give test without purchasing package
                q = "SELECT key_value, last_update_date::TEXT FROM eg_cached_data_per_portal WHERE origin_wl_id=$1 AND key_name=$2"
                res = await connection.fetchrow(q, self.eg_hosttable_prefix, key_name)
            if res:    
                response_ds['user_test_attempted'] = {
                    'data': escape.json_decode(res['key_value']),
                    'last_update_date': res['last_update_date']
                } 

        self.write_api_response(response_ds)


async def chain_subscribe(pool, whitelabel_priviledge_client_id, eg_hosttable_prefix, data):
    '''
    1. Subscribe exam / section : backtrack <--> current_insert <--> forwardtrack
    2. Import packges to local tables and update its description
    3. Create / Update coupon pop-up JSON
    '''
    print('Input Data:', data)

    start_level, start_id = data['check_stat'][0], data['check_stat'][1]
    allowed_origin_wl_ids = [whitelabel_priviledge_client_id, eg_hosttable_prefix]
    currency_exchange_rate = 1

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT meta_value
                FROM eg_whitelabel_client_features
                WHERE client_id = $1 AND meta_key = $2;
                '''
            currency_id = await connection.fetchval(q, eg_hosttable_prefix, 'ft_allow_international_currency')
            if currency_id:
                currency_detail = await getCurrencyDetailsByCurrencyId(connection, currency_id)
                currency_exchange_rate = currency_detail['exchange_rate']

            if start_level == -1:
                # All subscription
                q = '''
                    INSERT INTO eg_%s_exam_subscription (ID, level, popularity)
                        SELECT ID, level, popularity
                        FROM eg_exams
                        WHERE ID NOT IN (
                            SELECT ID
                            FROM eg_%s_exam_subscription
                        );
                    ''' % (eg_hosttable_prefix, eg_hosttable_prefix)
                await connection.execute(q)
                q = '''
                    INSERT INTO eg_%s_section_subscription (ID, level, popularity)
                        SELECT ID, level, popularity
                        FROM eg_sections
                        WHERE ID NOT IN (
                            SELECT ID
                            FROM eg_%s_section_subscription
                        ) AND origin_wl_id = ANY($1::int[]);
                    ''' % (eg_hosttable_prefix, eg_hosttable_prefix)
                await connection.execute(q, allowed_origin_wl_ids)
                # Copy all the packages existing at L0, L2, L3 that are visible
                q = '''
                    INSERT INTO eg_%s_exam_package_wl_client (ID, pack_name, pack_descr, pack_orig_price, pack_curr_price, l5_test_count)
                        SELECT ID, pack_name, '__', orig_price/$1, price/$1, 0
                        FROM eg_exam_packages
                        WHERE ID NOT IN (
                            SELECT ID
                            FROM eg_%s_exam_package_wl_client
                        )
                        AND level_applicable = ANY(array[0, 2, 3]) AND visibility=9;
                    ''' % (eg_hosttable_prefix, eg_hosttable_prefix)
                await connection.execute(q, currency_exchange_rate)
            else:
                '''
                To make the things easier, the algorithm comprises of 3 steps
                    1. Insert current selection & check for backtracking: This inserts current selection if non-existent
                    2. Backtracking: This ensures that all the ancestors for current selection exist in subscription
                    3. Insert descendents: This inserts all the children of current selection if non-existent
                    4. Copy all the packages for L0
                '''

                '''
                # STEP 1
                --------
                Insert start_id if non-existent
                '''
                start_id_added = False
                if 0 <= start_level <= 2:
                    q = '''
                        INSERT INTO eg_%s_exam_subscription (ID, level, popularity)
                            SELECT ID, level, popularity
                            FROM eg_exams
                            WHERE ID=$1 AND NOT EXISTS (
                                SELECT ID
                                FROM eg_%s_exam_subscription
                                WHERE ID=$1
                            )
                        RETURNING ID;''' % (eg_hosttable_prefix, eg_hosttable_prefix)
                    start_id_added = await connection.fetchval(q, start_id)
                elif 3 <= start_level <= 4:
                    q = '''
                        INSERT INTO eg_%s_section_subscription (ID, level, popularity)
                            SELECT ID, level, popularity
                            FROM eg_sections
                            WHERE ID=$1 AND NOT EXISTS (
                                SELECT ID
                                FROM eg_%s_section_subscription
                                WHERE ID=$1
                            ) AND origin_wl_id = ANY($2::int[])
                        RETURNING ID;''' % (eg_hosttable_prefix, eg_hosttable_prefix)
                    start_id_added = await connection.fetchval(q, start_id, allowed_origin_wl_ids)

                '''
                # STEP 2
                --------
                Backtracking and inserting if necessary :(
                If current was non-existent, then parent's existence cannot be guaranteed always.
                Also it should be backtracked because because a user can choose a descendent before an ancestor
                '''
                if not start_id_added:
                    # No backtracking required, as parent is guaranteed to exist because of child
                    print('>> Current exam id %s already exists at level %s. No backtracking required.' % (start_id, start_level))
                else:
                    print('>> Added current exam id %s at level %s. Backtracking might be required.' % (start_id, start_level))
                    # Check if backtracking is required as current was missing, so could be ancestors if no other child is there.
                    curr_level, backtrack_id = start_level, start_id
                    while curr_level > 0:
                        inner_join_condition = None
                        if 1 <= curr_level <= 3:
                            if curr_level == 3:
                                # From "eg_sections" to  "eg_exams"
                                inner_join_condition = "eg_sections AS curr_table ON curr_table.exam_id = prev_table.ID"
                            else:
                                # Between "eg_exams" and "eg_exams"
                                inner_join_condition = "eg_exams AS curr_table ON curr_table.parent_id = prev_table.ID"

                            q = '''
                                INSERT INTO eg_%s_exam_subscription(ID, level, popularity)
                                    SELECT prev_table.ID, prev_table.level, prev_table.popularity
                                    FROM eg_exams AS prev_table
                                    INNER JOIN %s
                                    WHERE curr_table.ID=$2 AND prev_table.ID NOT IN (
                                        SELECT ID
                                        FROM eg_%s_exam_subscription
                                        WHERE level=$1
                                    )
                                RETURNING ID;''' % (eg_hosttable_prefix, inner_join_condition, eg_hosttable_prefix)
                            backtrack_id = await connection.fetchval(q, curr_level-1, backtrack_id)
                        else:
                            q = '''
                                INSERT INTO eg_%s_section_subscription(ID, level, popularity)
                                    SELECT prev_table.ID, prev_table.level, prev_table.popularity
                                    FROM eg_sections AS prev_table
                                    INNER JOIN eg_sections AS curr_table ON curr_table.parent_id = prev_table.ID
                                    WHERE curr_table.ID=$2 AND prev_table.ID NOT IN (
                                        SELECT ID
                                        FROM eg_%s_section_subscription
                                        WHERE level=$1
                                    ) AND curr_table.origin_wl_id = ANY($3::int[]) AND prev_table.origin_wl_id = ANY($3::int[])
                                RETURNING ID;''' % (eg_hosttable_prefix, eg_hosttable_prefix)
                            backtrack_id = await connection.fetchval(q, curr_level-1, backtrack_id, allowed_origin_wl_ids)
                        if not backtrack_id:
                            print('>> Parent exist for curr_level %s. No more backtracking required.' % curr_level)
                            break
                        else:
                            print('>> Backtracked parent inserted at level %s for child at level %s: %s' % (curr_level-1, curr_level, backtrack_id))

                        # Decrease level to goto previous state
                        curr_level -= 1

                # Increment level going downward
                start_level += 1

                '''
                # STEP 3
                --------
                Forward-tracking :)
                At this point its ensured that the current id at selected level & ancestors exists. So our task is to insert all the children ids in
                the below level if they are non-existent.
                '''
                current_parent_ids = [start_id]
                print('>> Started forward tracking at level', start_level)
                for curr_level in range(start_level, 5):
                    if 1 <= curr_level <= 2:
                        q = '''
                            INSERT INTO eg_%s_exam_subscription (ID, level, popularity)
                                SELECT ID, level, popularity
                                FROM eg_exams
                                WHERE level=$1 AND parent_id = ANY($2::int[])
                                AND ID NOT IN (
                                    SELECT ID
                                    FROM eg_%s_exam_subscription
                                    WHERE level=$1
                                )
                            RETURNING ID;''' % (eg_hosttable_prefix, eg_hosttable_prefix)
                        res = await connection.fetch(q, curr_level, current_parent_ids)
                        print('>> Inserted L%ss:' % curr_level, [x['id'] for x in res])
                        # Get all child (we need all because it can happen that its sub-child is not subscribed and user selected parent so that all its children are subscribed)
                        # Update 'current_parent_ids' from previous level to current level ids
                        q = "SELECT ID FROM eg_exams WHERE level=$1 AND parent_id = ANY($2::int[]);"
                        current_parent_ids = [x['id'] for x in await connection.fetch(q, curr_level, current_parent_ids)]
                    else:
                        q = '''
                            INSERT INTO eg_%s_section_subscription (ID, level, popularity)
                                SELECT ID, level, popularity
                                FROM eg_sections
                                WHERE level=$1 AND %s = ANY($2::int[])
                                AND ID NOT IN (
                                    SELECT ID
                                    FROM eg_%s_section_subscription
                                    WHERE level=$1
                                ) AND origin_wl_id = ANY($3::int[])
                            RETURNING ID;''' % (eg_hosttable_prefix, 'exam_id' if curr_level == 3 else 'parent_id', eg_hosttable_prefix)
                        res = await connection.fetch(q, curr_level, current_parent_ids, allowed_origin_wl_ids)
                        print('>> Inserted L%ss:' % curr_level, [x['id'] for x in res])
                        # Get all child (we need all because it can happen that its sub-child is not subscribed and user selected parent so that all its children are subscribed)
                        # Update 'current_parent_ids' from previous level to current level ids
                        q = "SELECT ID FROM eg_sections WHERE level=$1 AND %s = ANY($2::int[]) AND origin_wl_id = ANY($3::int[]);" % ('exam_id' if curr_level == 3 else 'parent_id')
                        current_parent_ids = [x['id'] for x in await connection.fetch(q, curr_level, current_parent_ids, allowed_origin_wl_ids)]

                '''
                # STEP 4: Add the packages from L0, L2, L3
                '''
                # Create a map of exam, section ids (L0, L2, L3) and the various packages they are covered in (one to many)
                examid_package_map_theoretical_reformed, sectionid_package_map_theoretical_reformed = dict(), dict()
                for row in await connection.fetch("SELECT * FROM eg_examid_package_map_theoretical;"):
                    if row['exam_id']:
                        if row['exam_id'] not in examid_package_map_theoretical_reformed:
                            examid_package_map_theoretical_reformed[row['exam_id']] = []
                        examid_package_map_theoretical_reformed[row['exam_id']].append(row['package_id'])
                    elif row['section_id']:
                        if row['section_id'] not in sectionid_package_map_theoretical_reformed:
                            sectionid_package_map_theoretical_reformed[row['section_id']] = []
                        sectionid_package_map_theoretical_reformed[row['section_id']].append(row['package_id'])
                    else:
                        print('@@ ERROR: IMPOSSIBLE EVENT HAS OCCURED. WORLD WILL GET DESTROYED NOW @@')

                # Get all the exam, section ids subscribed by the WL client
                q = "SELECT ID FROM eg_%s_exam_subscription;" % eg_hosttable_prefix
                sub_exams = [_['id'] for _ in await connection.fetch(q)]
                q = "SELECT ID FROM eg_%s_section_subscription;" % eg_hosttable_prefix
                sub_sections = [_['id'] for _ in await connection.fetch(q)]

                # Accumulate packages which cover these exam, section IDs
                packages_required_for_sub_exams, packages_required_for_sub_sections = [], []
                for examid in sub_exams:
                    # Using a check below, because there can be situations when an exam exists, and its corresponding package doesn't exist now (this can be intentional in some cases)
                    pack_id = examid_package_map_theoretical_reformed.get(examid)
                    if pack_id:
                        packages_required_for_sub_exams.extend(pack_id)
                for sectionid in sub_sections:
                    # Using a check below, because there can be situations when an exam exists, and its corresponding package doesn't exist now (this can be intentional in some cases)
                    pack_id = sectionid_package_map_theoretical_reformed.get(sectionid)
                    if pack_id:
                        packages_required_for_sub_sections.extend(pack_id)

                # Using set conversion to prevent duplicates, as 1 pack can cover multiple exams
                packages_required_joint = set(packages_required_for_sub_exams + packages_required_for_sub_sections)

                # Insert references into WL clients table from above chosen packages if, they don't exist already
                q = '''
                    INSERT INTO eg_%s_exam_package_wl_client(ID, pack_name, pack_descr, pack_orig_price, pack_curr_price, l5_test_count)
                        SELECT ID, pack_name, '__', orig_price/$1, price/$1, 0
                        FROM eg_exam_packages
                        WHERE level_applicable = ANY(array[0, 2, 3])
                        AND ID NOT IN (
                            SELECT ID
                            FROM eg_%s_exam_package_wl_client
                        ) AND ID = ANY($2::int[]) AND visibility=9
                    RETURNING ID;''' % (eg_hosttable_prefix, eg_hosttable_prefix)
                res = await connection.fetch(q, currency_exchange_rate, packages_required_joint)
                if res:
                    print('>> Inherited following packages')
                    for r in res:
                        print('   |', r)

    # Update the JSON and Package info in the background as it can take a long time
    await lazyUpdateClientJSONFiles(pool, eg_hosttable_prefix)
    await createMenuJson(pool, eg_hosttable_prefix)


class ImportFromEduGorilla(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/content/import_from_edugorilla.html", rdata=self.eg_hosttable_meta)

        if action == 'get_exam_names':
            async with self.settings['pool'].acquire() as connection:
                if self.get_argument('L0_id', None) is not None:
                    L0_id = self.get_argument('L0_id')
                    q = '''
                        SELECT L1.ID, COALESCE(LL1.exam_name, L1.exam_name) AS name
                        FROM eg_exams AS L1
                        LEFT JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                        WHERE parent_id=$1 AND L1.level=1
                        ORDER BY L1.popularity, L1.exam_name;
                        ''' % self.eg_hosttable_prefix
                    db_result = await connection.fetch(q, int(L0_id))
                    self.settings['log'].info(" ## DB_CALL: WL Admin Page get content L1 ajax.")
                elif self.get_argument('L1_id', None) is not None:
                    L1_id = self.get_argument('L1_id')
                    # Below l2 ids only for those client ids which are mentioned in skip_origin_wl_ids.
                    excluded_l2_ids = [1911, 1912, 1913, 1914, 1915, 1916, 1917, 1919, 1920, 1921, 1922, 1923, 1924, 1925, 1926, 1927]
                    '''
                    Skip below domains as of now:
                        1. chowdhuryacademy.in  : 370
                    '''
                    skip_origin_wl_ids = [370]

                    optional_q, optional_q_args = '', []
                    if self.eg_hosttable_prefix not in skip_origin_wl_ids:
                        optional_q = 'AND L2.ID != ANY($2::INT[])'
                        optional_q_args.append(excluded_l2_ids)
                    q = '''
                        SELECT L2.ID, COALESCE(LL2.exam_name, L2.exam_name) AS name
                        FROM eg_exams AS L2
                        LEFT JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        WHERE parent_id=$1 AND L2.level=2 %s
                        ORDER BY L2.popularity, L2.exam_name;
                        ''' % (self.eg_hosttable_prefix, optional_q)
                    db_result = await connection.fetch(q, int(L1_id), *optional_q_args)
                    self.settings['log'].info(" ## DB_CALL: WL Admin Page get content L2 ajax.")
                elif self.get_argument('L2_id', None) is not None:
                    L2_id = self.get_argument('L2_id')
                    # Below 2 l3 ids corresponds to Sectional tests data that were no organized properly.
                    # At the moment we cannot delete it because some students have bought it at client portals.
                    # Hence we are continuously making sure that no-one can buy it any more by removing it.
                    excluded_l3_ids = [33803, 14680]
                    # Below l3_id needs to be deleted but has tests that got used in book's project. Hence it needs to be notified to them and then can be deleted
                    excluded_l3_ids.extend([14556, 3311, 3299, 3316, 19332, 19332, 44295, 44251, 44203, 44183, 44329])
                    '''
                    Skip below domains as of now:
                        1. onlinetest.bscacademy.com
                    They specifically got packages made for the exam
                    '''
                    skip_origin_wl_ids = [69]

                    optional_q, optional_q_args = '', []
                    if self.eg_hosttable_prefix not in skip_origin_wl_ids:
                        optional_q = 'AND L3.ID != ANY($3::INT[])'
                        optional_q_args.append(excluded_l3_ids)
                    q = '''
                        SELECT L3.ID, COALESCE(LL3.section_name, L3.section_name) AS name
                        FROM eg_sections AS L3
                        LEFT JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                        WHERE L3.exam_id = $1 AND origin_wl_id = ANY($2::int[])  AND L3.level=3 %s
                        ORDER BY L3.popularity, L3.section_name;
                        ''' % (self.eg_hosttable_prefix, optional_q)
                    db_result = await connection.fetch(q, int(L2_id), [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix], *optional_q_args)
                    self.settings['log'].info(" ## DB_CALL: WL Admin Page get content L3 ajax.")
                elif self.get_argument('L3_id', None) is not None:
                    L3_id = self.get_argument('L3_id')
                    q = '''
                        SELECT L4.ID, COALESCE(LL4.section_name, L4.section_name) AS name
                        FROM eg_sections AS L4
                        LEFT JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                        WHERE L4.exam_id = $1 AND origin_wl_id = ANY($2::int[])  AND L4.level=4
                        ORDER BY L4.popularity, L4.section_name;
                        ''' % self.eg_hosttable_prefix
                    db_result = await connection.fetch(q, int(L3_id), [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix])
                    self.settings['log'].info(" ## DB_CALL: WL Admin Page get content L4 ajax.")
                else:
                    q = 'SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key=$1 AND client_id=$2;'
                    allow_online_tests = await connection.fetchval(q, 'ft_allow_online_tests', self.eg_hosttable_prefix)
                    optional_q = ''
                    optional_q_args = []
                    excluded_l0_id = 574    # L0 id for online exam
                    # Online exam is only shown when it is allowed from toggle feature
                    if not allow_online_tests:
                        optional_q = 'L0.ID != $%s AND' % str(len(optional_q_args) + 1)
                        optional_q_args.append(excluded_l0_id)
                    q = '''
                        SELECT L0.ID, COALESCE(LL0.exam_name, L0.exam_name) AS name
                        FROM eg_exams AS L0
                        LEFT JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                        WHERE %s L0.level=0
                        ORDER BY L0.popularity;
                        ''' % (self.eg_hosttable_prefix, optional_q)
                    db_result = await connection.fetch(q, *optional_q_args)
                    self.settings['log'].info(" ## DB_CALL: WL Admin Page get content L0 ajax.")
            data = [(_['id'], _['name']) for _ in db_result]
            self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.write(escape.json_encode(data))

    @userAccessByRole
    async def post(self):
        data = escape.json_decode(await self.sanitize_input(self.request.body.decode('utf-8')))
        '''
        The three possibilities of data is mentioned below:
            > Possibilities: {'all_active_count': 1, 'check_stat': [0, 524], 'single_active_check_passed': True}
            > Possibilities: {'all_active_count': 0, 'check_stat': [4, 8665], 'single_active_check_passed': True}
            > Possibilities: {'all_active_count': 1, 'check_stat': [-1, None], 'single_active_check_passed': True}
        '''
        if (data['all_active_count'] > 1 or not data['single_active_check_passed']  or not data['check_stat']):
            print('>> ERROR: Impossible event occured')
            raise HTTPError(500)
        else:
            await chain_subscribe(self.settings['pool'], self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix, data)
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                        VALUES ($1, $2, $3)
                        ON CONFLICT DO NOTHING;
                        '''
                    await connection.execute(q, self.eg_hosttable_prefix, 'ft_update_sitemap', '1')
                    event_id = data['check_stat'][1] if data['check_stat'][1] != None else 0            # In the case of importing all packages event id will be 0.
                    data['event_type'] =  'Importing packages' 
                    q = '''
                        INSERT INTO eg_generic_event_tracking (origin_wl_id, user_id, event_code, event_id, event_meta)
                        VALUES ($1, $2, $3, $4, $5)
                        ON CONFLICT DO NOTHING;
                        '''
                    await connection.execute(q, self.eg_hosttable_prefix, self.current_user, 2, event_id, escape.json_encode(data))
            return self.write("1")


async def chain_delete(pool, eg_hosttable_prefix, data):
    '''
    Its algorithm is as below:
        1. Delete current
        2. Delete parent if no siblings exist
        3. Delete all descendents of current node
        4. Delete any L0, L2, L3 package for a non-existent L0, L2, L3
        5. Update package descriptions
        6. Update coupon pop-up menu
    '''
    print('>> Chain delete:', data)
    # Based on this varible, the page will either reload, or choose to optionally hide a button
    parent_recursive_delete_happened = False
    async with pool.acquire() as connection:
        async with connection.transaction():
            start_level, start_id = data[0], data[1]
            # STEP 1: Delete current
            if 0 <= start_level <= 2:
                q = "DELETE FROM eg_%s_exam_subscription WHERE level=$1 AND ID=$2 RETURNING ID;" % eg_hosttable_prefix
                res = await connection.fetch(q, start_level, start_id)
            else:
                q = "DELETE FROM eg_%s_section_subscription WHERE level=$1 AND ID=$2 RETURNING ID;" % eg_hosttable_prefix
                res = await connection.fetch(q, start_level, start_id)
            if len(res) == 1:
                print('>> Deleted at current level %s the id: %s' % (start_level, start_id))
            else:
                print('>> ERROR: Impossible event occured (298)')
                raise HTTPError(500)

            # STEP 2: Recursively delete parent until siblings exist
            curr_level, curr_id  = start_level, start_id
            while True:
                # Delete parent entry if no other sibling of current node exist
                if 1 <= curr_level <= 2:
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_exams AS X1
                        INNER JOIN eg_%s_exam_subscription AS X2 ON X2.ID = X1.ID
                        WHERE X1.parent_id IN (
                            SELECT parent_id
                            FROM eg_exams
                            WHERE level=$1 AND ID=$2
                        );''' % eg_hosttable_prefix
                    siblings_count = await connection.fetchval(q, curr_level, curr_id)
                    print('>> Sibling count at level %s:' % curr_level, siblings_count)
                    if siblings_count == 0:
                        q = "DELETE FROM eg_%s_exam_subscription WHERE level=$1 AND ID = (SELECT parent_id FROM eg_exams WHERE level=$2 AND ID=$3) RETURNING ID;" % eg_hosttable_prefix
                        res = await connection.fetch(q, curr_level-1, curr_level, curr_id)
                        if len(res) == 1:
                            # Update curr_id to that of deleted parent
                            curr_id = res[0]['id']
                            parent_recursive_delete_happened = True
                            print('>> Deleted parent id (%s) at level %s as no sibling existed at level: %s' % (res[0]['id'], curr_level-1, curr_level))
                        else:
                            print('>> ERROR: Impossible event occured (311):', res)
                            raise HTTPError(500)
                    else:
                        print('>> Sibling exist at level %s, no need to delete parent at level: %s' % (curr_level, curr_level-1))
                        break
                elif 3 <= curr_level <= 4:
                    parent_col_name = 'exam_id' if curr_level == 3 else 'parent_id'
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_sections AS X1
                        INNER JOIN eg_%s_section_subscription AS X2 ON X2.ID = X1.ID
                        WHERE X1.%s = (
                            SELECT %s
                            FROM eg_sections
                            WHERE level=$1 AND ID=$2
                        );''' % (eg_hosttable_prefix, parent_col_name, parent_col_name)
                    siblings_count = await connection.fetchval(q, curr_level, curr_id)
                    print('>> Sibling count at level %s:' % curr_level, siblings_count)
                    if siblings_count == 0:
                        parent_table_name = 'exam' if curr_level == 3 else 'section'
                        q = "DELETE FROM eg_%s_%s_subscription WHERE level=$1 AND ID = (SELECT %s FROM eg_sections WHERE level=$2 AND ID=$3)  RETURNING ID;" % (eg_hosttable_prefix, parent_table_name, parent_col_name)
                        res = await connection.fetch(q, curr_level-1, curr_level, curr_id)
                        print('>> Sibling count at level %s:', siblings_count)
                        if len(res) == 1:
                            # Update curr_id to that of deleted parent
                            curr_id = res[0]['id']
                            parent_recursive_delete_happened = True
                            print('>> Deleted parent id (%s) at level %s as no sibling existed at level: %s' % (res[0]['id'], curr_level-1, curr_level))
                        else:
                            print('>> ERROR: Impossible event occured (3247):', res)
                            raise HTTPError(500)
                    else:
                        print('>> Sibling exist at level %s, no need to delete parent at level: %s' % (curr_level, curr_level-1))
                        break
                else:
                    # Invalid level
                    break
                curr_level -= 1

            # Increment level going downward
            start_level += 1

            # STEP 3: Delete descendents
            current_parent_ids = [start_id]
            for curr_level in range(start_level, 5):
                if 1 <= curr_level <= 2:
                    q = "DELETE FROM eg_%s_exam_subscription WHERE ID IN (SELECT ID FROM eg_exams WHERE level=$1 AND parent_id = ANY($2::int[])) RETURNING ID;" % eg_hosttable_prefix
                    current_parent_ids = [x['id'] for x in await connection.fetch(q, curr_level, current_parent_ids)]
                else:
                    q = "DELETE FROM eg_%s_section_subscription WHERE ID IN (SELECT ID FROM eg_sections WHERE level=$1 AND %s = ANY($2::int[])) RETURNING ID;" % (eg_hosttable_prefix, ('exam_id' if curr_level == 3 else 'parent_id'))
                    current_parent_ids = [x['id'] for x in await connection.fetch(q, curr_level, current_parent_ids)]
                print('>> Deleted descendents at L%ss:' % curr_level, current_parent_ids)

            # BEFORE STEP 4 :Delete the offer slider of L0  during unsubscribing.
            q = '''
                DELETE FROM eg_%s_offers
                WHERE package_id NOT IN (
                    SELECT EEP.ID FROM eg_exam_packages AS EEP
                    INNER JOIN eg_examid_package_map_theoretical AS EPLM ON EPLM.package_id = EEP.ID
                    LEFT JOIN eg_%s_exam_subscription AS EES ON EES.ID = EPLM.exam_id
                    LEFT JOIN eg_%s_section_subscription AS ESS ON ESS.ID = EPLM.section_id
                    WHERE EES.level = 0 
                ) RETURNING package_id;
                ''' % (eg_hosttable_prefix ,eg_hosttable_prefix, eg_hosttable_prefix)
            res = await connection.fetch(q)
            print('>> Deleted from eg_offers:', res)

            # STEP 4: Deleting non-required L0, L2, L3 packages
            q = '''
                DELETE FROM eg_%s_exam_package_wl_client
                WHERE ID NOT IN (
                    SELECT EEP.ID FROM eg_exam_packages AS EEP
                    INNER JOIN eg_examid_package_map_theoretical AS EPLM ON EPLM.package_id = EEP.ID
                    LEFT JOIN eg_%s_exam_subscription AS EES ON EES.ID = EPLM.exam_id
                    LEFT JOIN eg_%s_section_subscription AS ESS ON ESS.ID = EPLM.section_id
                    WHERE EES.level = ANY(array[0, 2]) OR ESS.level = 3
                ) RETURNING ID;''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix)
            res = await connection.fetch(q)
            print('>> Deleted L0, L2, L3 local packages:', res)
            # Update the package details JSON and coupon pop-up JSON as well, because package name gets hard-coded inside it
            # This is done on lazeUpdate basis, because disk IO is a slow process
            await lazyUpdateClientJSONFiles(pool, eg_hosttable_prefix)

    return parent_recursive_delete_happened


class ContentUnsubscribe(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/content/content_unsubscribe.html", rdata=self.eg_hosttable_meta)

        if action == 'get_exam_names':
            async with self.settings['pool'].acquire() as connection:
                if self.get_argument('L0_id', None) is not None:
                    L0_id = self.get_argument('L0_id')
                    q = '''
                        SELECT L1.ID, COALESCE(LL1.exam_name, L1.exam_name) AS name
                        FROM eg_exams AS L1
                        INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                        WHERE L1.parent_id=$1 AND L1.level=1
                        ORDER BY L1.popularity, L1.exam_name;
                        ''' % self.eg_hosttable_prefix
                    res = await connection.fetch(q, int(L0_id))
                    self.settings['log'].info(" ## DB_CALL: WL Admin Page get content L1 ajax.")
                elif self.get_argument('L1_id', None) is not None:
                    L1_id = self.get_argument('L1_id')
                    q = '''
                        SELECT L2.ID, COALESCE(LL2.exam_name, L2.exam_name) AS name
                        FROM eg_exams AS L2
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        WHERE L2.parent_id=$1 AND L2.level=2
                        ORDER BY L2.popularity, L2.exam_name;
                        ''' % self.eg_hosttable_prefix
                    res = await connection.fetch(q, int(L1_id))
                    self.settings['log'].info(" ## DB_CALL: WL Admin Page get content L2 ajax.")
                elif self.get_argument('L2_id', None) is not None:
                    L2_id = self.get_argument('L2_id')
                    q = '''
                        SELECT L3.ID, COALESCE(LL3.section_name, L3.section_name) AS name
                        FROM eg_sections AS L3
                        INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                        WHERE L3.exam_id=$1 AND L3.level=3
                        ORDER BY L3.popularity, L3.section_name;
                        ''' % self.eg_hosttable_prefix
                    res = await connection.fetch(q, int(L2_id))
                    self.settings['log'].info(" ## DB_CALL: WL Admin Page get content L3 ajax.")
                elif self.get_argument('L3_id', None) is not None:
                    L3_id = self.get_argument('L3_id')
                    q = '''
                        SELECT L4.ID, COALESCE(LL4.section_name, L4.section_name) AS name
                        FROM eg_sections AS L4
                        INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                        WHERE L4.parent_id=$1 AND L4.level=4
                        ORDER BY L4.popularity, L4.section_name;
                        ''' % self.eg_hosttable_prefix
                    res = await connection.fetch(q, int(L3_id))
                    self.settings['log'].info(" ## DB_CALL: WL Admin Page get content L4 ajax.")
                else:
                    q = '''
                        SELECT L0.ID, COALESCE(LL0.exam_name, L0.exam_name) AS name
                        FROM eg_exams AS L0
                        INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                        WHERE L0.level=0
                        ORDER BY L0.popularity;
                        ''' % self.eg_hosttable_prefix
                    res = await connection.fetch(q)
                    self.settings['log'].info(" ## DB_CALL: WL Admin Page get content L0 ajax.")
        data = [(x['id'], x['name']) for x in res]
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.write(escape.json_encode(data))

    @userAccessByRole
    async def post(self):
        data = escape.json_decode(await self.sanitize_input(self.request.body.decode('utf-8')))
        resp = {'status': 0, 'action': None}
        if data:
            parent_recursive_delete_happened = await chain_delete(self.settings['pool'], self.eg_hosttable_prefix, data)
            resp['status'] = 1
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                        VALUES ($1, $2, $3)
                        ON CONFLICT DO NOTHING;
                        '''
                    await connection.execute(q, self.eg_hosttable_prefix, 'ft_update_sitemap', '1')
                    q = '''
                        INSERT INTO eg_generic_event_tracking (origin_wl_id, user_id, event_code, event_id)
                        VALUES ($1, $2, $3, $4)
                        ON CONFLICT DO NOTHING;
                        '''
                    await connection.execute(q, self.eg_hosttable_prefix, self.current_user, 3, data[1])
            await createMenuJson(self.settings['pool'], self.eg_hosttable_prefix)
            if parent_recursive_delete_happened:
                # In general page is not reloaded when a delete button is triggered, so that user can delete in continuity.
                # However, in some cases when parents also start getting deleted, then page reload gets triggered.
                resp['action'] = 'reload'
                return self.write(resp)
            else:
                resp['action'] = 'no_reload'
        return self.write(resp)

class ContentAllTest(BaseHandler):
    def initialize(self):
        # Below dictionary does the task of converting incoming values of of visibility from the front-end
        # to the internally used DB values. This kind of mapping makes sure that no incoming integer directly gets updated
        # into the database. Primarily its done from security stand-point, and also to keep a single source of truth. Its used by both GET & POST.
        self.test_visibility_name_value_mapping = {
            'published': 9,
            'in_review': 7,
            'question_drafting': 6,
            'archived': 5,
            'all': None             # This key has no counterpart for DB. Its just kept for convenience when a keyword has to come from front-end thats represents all cases
        }

    async def deleteTestCreatedByClient(self, connection, L5_test_id):
        if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
            return False
        # Delete the test traces for all whitelabel clients
        q = "DELETE FROM eg_%s_ranker WHERE test_id = $1;" % self.eg_hosttable_prefix
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_%s_test_session WHERE test_id = $1;" % self.eg_hosttable_prefix
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_%s_user_report WHERE test_id = $1;" % self.eg_hosttable_prefix
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_%s_report_question WHERE test_id = $1;" % self.eg_hosttable_prefix
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_%s_classroom_assistance_open_tests WHERE ID = $1;" % self.eg_hosttable_prefix
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_%s_question_input_analytics WHERE test_id = $1;" % self.eg_hosttable_prefix
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_%s_test_schedule_l5_map WHERE l5_id = $1;" % self.eg_hosttable_prefix
        await connection.execute(q, L5_test_id)
        # Delete from "eg_user_tracking_for_update_solution" (The creator of the table hasn't documented why was this created)
        q = "DELETE FROM eg_user_tracking_for_update_solution WHERE test_id = $1;"
        await connection.execute(q, L5_test_id)
        # Delete entry from quiz table that might have been created
        q = "DELETE FROM eg_generated_quiz_ids_data WHERE test_id = $1;"
        await connection.execute(q, L5_test_id)
        # Delete test
        q = "DELETE FROM eg_test_meta WHERE ID = $1 AND origin_wl_id= $2;"
        await connection.execute(q, L5_test_id, self.eg_hosttable_prefix)
        q = "DELETE FROM eg_global_question_tag_mapping WHERE l5_id = $1;"
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_tracking_question_deletion WHERE l5_id = $1;"
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_temp_test_to_solve_passage_conflict WHERE ID = $1;"
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_all_imports WHERE l5_id = $1;"
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_dtc_question_origin_source WHERE dest_l5_id = $1;"
        await connection.execute(q, L5_test_id)
        q = '''
            DELETE FROM eg_analytics_freshdesk_ticket_status AS AFTS
            USING eg_freshdesk_ticket_insight AS FTI
            WHERE AFTS.freshdesk_ticket_id = FTI.freshdesk_ticket_id
            AND FTI.l5_id = $1;
            '''
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_freshdesk_ticket_insight WHERE l5_id = $1;"
        await connection.execute(q, L5_test_id)
        q = "DELETE FROM eg_tests WHERE ID = $1;"
        await connection.execute(q, L5_test_id)
        event_code = 1      # Here event code = 1 is for deleting tests.
        q = '''
            INSERT INTO eg_generic_event_tracking
            (origin_wl_id, user_id, event_code, event_id)
            VALUES ($1, $2, $3, $4);
            '''
        await connection.execute(q, self.eg_hosttable_prefix, self.current_user, event_code, L5_test_id)
        return True

    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None or action == 'auto_redirect':
            return self.render("wl_admin/content/all_test.html", rdata=self.eg_hosttable_meta)
        
        if action == 'get_table_data_l5_tests':
            # Exam/Test filters
            L0_id = self.get_argument('L0', None)
            L1_id = self.get_argument('L1', None)
            L2_id = self.get_argument('L2', None)
            test_visibility = self.get_argument('test_visibility', None)
            exam_name = self.get_argument('exam_name', None)
            # Date filter
            from_date = self.get_argument('from_date', None)
            to_date = self.get_argument('to_date', None)
            # Question activity filters
            extra_question_activity_filter_type = self.get_argument('extra_filter_option', None)
            extra_question_activity_filter_user_email = self.get_argument('extra_filter_user_email', None)
            checkbox_que_pass_percent = self.get_argument('que_pass_percent', None)
            checkbox_qc_pass_percent = self.get_argument('qc_pass_percent', None)
            checkbox_qc_review_pass_percent = self.get_argument('qa_pass_percent', None)
            checkbox_qc_review_fail_count = self.get_argument('qa_fail', None)
            # Pagination filter
            page_no = int(self.get_argument('page', 1))
            offset = (page_no - 1) * 50

            '''
            "extra_question_activity_filter_affected_question_column" variable is used to mention the name of the column name
            in the query which will have the count of affected questions for the situation mentioned by filter "extra_question_activity_filter_type"
            However when the filter "extra_question_activity_filter_type" is not passed from frontend, it remains empty and doesn't affects the standard query.
            '''
            extra_question_activity_filter_affected_question_column = ''  

            # Validate and convert "test_visibility" for internal use, when its not "None"
            if test_visibility is not None:
                if test_visibility not in self.test_visibility_name_value_mapping.keys():
                    return self.write_api_response("", False, "Invalid test visbility value")
                else:
                    test_visibility = self.test_visibility_name_value_mapping[test_visibility]

            # Minimum 3 characters are needed for search
            if exam_name:
                exam_name = exam_name.strip()
                if len(exam_name) < 3:
                    return self.write_api_response("", False, "Please enter minimum 3 characters for searching")

            ###################################################

            # Pre-process date argument if passed
            if from_date:
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
            if to_date:
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")

            optional_q = []
            optional_q_args = []
            start_idx_optional_arguments = 2

            # CASE: Filter on date columns of "eg_test_meta". It should only be used when no question level activity filter is being passed
            if not extra_question_activity_filter_type:
                if checkbox_que_pass_percent:
                    test_meta_date_filter_date_col_name = "ETM.last_date_qp_activity"
                elif checkbox_qc_pass_percent:
                    test_meta_date_filter_date_col_name = "ETM.last_date_qc_pass_activity"
                elif checkbox_qc_review_pass_percent:
                    test_meta_date_filter_date_col_name = "ETM.last_date_qc_review_pass_activity"
                elif checkbox_qc_review_fail_count:
                    test_meta_date_filter_date_col_name = "ETM.last_date_qc_review_fail_activity"
                else:
                    # This is the default test creation date column. When no question level and checkbox filters are passed, then we fall back to test creation date
                    test_meta_date_filter_date_col_name = "ETM.date_created"
                if from_date:
                    q = '%s >= $%s' % (test_meta_date_filter_date_col_name, str(len(optional_q_args) + start_idx_optional_arguments))
                    optional_q.append(q); optional_q_args.append(from_date)
                if to_date:
                    q = '%s <= $%s' % (test_meta_date_filter_date_col_name, str(len(optional_q_args) + start_idx_optional_arguments))
                    optional_q.append(q); optional_q_args.append(to_date)
            # CASE: L0_Id
            if L0_id:
                q = "L0.id=$%s" % str(len(optional_q_args) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(int(L0_id))
            # CASE: L1_ID
            if L1_id:
                q = "L1.id=$%s" % str(len(optional_q_args) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(int(L1_id))
            # CASE: L2_ID
            if L2_id:
                q = "L2.id=$%s" % str(len(optional_q_args) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(int(L2_id))
            # CASE: test_visibility
            if test_visibility is not None:
                q = 'ETM.visibility=$%s' % str(len(optional_q_args) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(test_visibility)
            # CASE: exam_name
            if exam_name:
                q = "(L0.exam_name ILIKE ${0} OR LL0.exam_name ILIKE ${0} OR L1.exam_name ILIKE ${0} OR LL1.exam_name ILIKE ${0} OR L2.exam_name ILIKE ${0} OR LL2.exam_name ILIKE ${0} OR L3.section_name ILIKE ${0} OR LL3.section_name ILIKE ${0} OR L4.section_name ILIKE ${0} OR LL4.section_name ILIKE ${0} OR L5.test_name ILIKE ${0})".format(len(optional_q_args) + start_idx_optional_arguments)
                exam_name = '%'+exam_name+'%'
                optional_q.append(q); optional_q_args.append(exam_name)
            # CASE: checkbox_que_pass_percent
            if checkbox_que_pass_percent:
                q = "ETM.qp_percent = $%s" % str(len(optional_q) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(checkbox_que_pass_percent)
            # CASE: checkbox_qc_pass_percent
            if checkbox_qc_pass_percent:
                q = "ETM.qc_completed = $%s" % str(len(optional_q) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(checkbox_qc_pass_percent)
            # CASE: checkbox_qc_review_pass_percent
            if checkbox_qc_review_pass_percent:
                q = "ETM.qc_review_completed >= $%s" % str(len(optional_q) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(checkbox_qc_review_pass_percent)
            # CASE: checkbox_qc_review_fail_count
            if checkbox_qc_review_fail_count:
                q = "ETM.qc_review_fail_count >= $%s" % str(len(optional_q) + start_idx_optional_arguments)
                optional_q.append(q); optional_q_args.append(os.getenv('MINIMUN_QA_FAILED_QUESTION_COUNT'))

            # CASE: extra_question_activity_filter_type
            extra_question_activity_filter_query_inner_join = ""

            if extra_question_activity_filter_type:
                extra_question_activity_filter_query_optional_conditions = []

                def getFilerStringFromOptionalArguments():
                    conditional_string = " AND ".join(extra_question_activity_filter_query_optional_conditions)
                    if conditional_string:
                        return "WHERE %s" % conditional_string
                    else:
                        return ""

                # Below keys are as per the "query" arguments sent from the front-end.
                # Therefore any change in the query argument should be reflecetd in both the places
                date_table_mapping_as_per_filter_type = {
                    'insert_edit': 'AT.date_created',
                    'qp_pass_perform': 'AT.qp_date',
                    'qp_fail_perform': 'AT.qp_review_fail_date',
                    'qc_pass_perform': 'AT.qc_date',
                    'qa_pass_perform': 'AT.qc_review_date',
                    'qa_fail_perform': 'AT.qc_review_date',
                }
                if extra_question_activity_filter_type not in date_table_mapping_as_per_filter_type:
                    return self.write_api_response("", False, "Invalid 'extra_question_activity_filter_type'")

                if extra_question_activity_filter_user_email:
                    q = 'EU.user_email = $%s' % str(len(optional_q_args) + start_idx_optional_arguments)
                    extra_question_activity_filter_query_optional_conditions.append(q)          # Append to local query conditional array for immediate string preparation in filter sub-query
                    optional_q_args.append(extra_question_activity_filter_user_email)           # Append to parent query arguments array for getting passed in final query

                if from_date:
                    q = '%s >= $%s' % (date_table_mapping_as_per_filter_type[extra_question_activity_filter_type], str(len(optional_q_args) + start_idx_optional_arguments))
                    extra_question_activity_filter_query_optional_conditions.append(q)          # Append to local query conditional array for immediate string preparation in filter sub-query
                    optional_q_args.append(from_date)                                           # Append to parent query arguments array for getting passed in final query

                if to_date:
                    q = '%s <= $%s' % (date_table_mapping_as_per_filter_type[extra_question_activity_filter_type], str(len(optional_q_args) + start_idx_optional_arguments))
                    extra_question_activity_filter_query_optional_conditions.append(q)          # Append to local query conditional array for immediate string preparation in filter sub-query
                    optional_q_args.append(to_date)                                             # Append to parent query arguments array for getting passed in final query

                # Insert or Edit Question
                if extra_question_activity_filter_type == 'insert_edit':
                    # Update for user-table inner-join
                    optional_user_table_inner_join = ""
                    if extra_question_activity_filter_user_email:
                        optional_user_table_inner_join = "INNER JOIN eg_%s_users AS EU ON EU.ID = AT.user_id" % self.eg_hosttable_prefix
                    # Prepare overall filter-type query
                    extra_question_activity_filter_query = '''
                        SELECT test_id, COUNT(1) AS total_affected_question
                        FROM eg_%s_question_input_analytics AS AT
                        %s
                        %s
                        GROUP BY test_id
                        ''' % (self.eg_hosttable_prefix, optional_user_table_inner_join, getFilerStringFromOptionalArguments())

                # Question Pass
                elif extra_question_activity_filter_type == 'qp_pass_perform':
                    # Update for user-table inner-join
                    optional_user_table_inner_join = ""
                    if extra_question_activity_filter_user_email:
                        optional_user_table_inner_join = "INNER JOIN eg_%s_users AS EU ON EU.ID = AT.qp_user_id" % self.eg_hosttable_prefix
                    # Prepare overall filter-type query
                    q = "AT.status IS TRUE"
                    extra_question_activity_filter_query_optional_conditions.append(q)
                    # Append query to check that it is performed by user
                    extra_question_activity_filter_query_optional_conditions.append('auto IS NULL')
                    extra_question_activity_filter_query = '''
                        SELECT test_id, COUNT(1) AS total_affected_question
                        FROM eg_%s_question_question_pass_tracking AS AT
                        %s
                        %s
                        GROUP BY test_id
                        ''' % (self.eg_hosttable_prefix, optional_user_table_inner_join, getFilerStringFromOptionalArguments())

                # Question Fail
                elif extra_question_activity_filter_type == 'qp_fail_perform':
                    # Update for user-table inner-join
                    optional_user_table_inner_join = ""
                    if extra_question_activity_filter_user_email:
                        optional_user_table_inner_join = "INNER JOIN eg_%s_users AS EU ON EU.ID = AT.qp_user_id" % self.eg_hosttable_prefix
                    # Prepare overall filter-type query
                    q = "AT.status IS NULL AND AT.qp_review_fail_user_id IS NOT NULL"
                    extra_question_activity_filter_query_optional_conditions.append(q)
                    # Append query to check that it is performed by user
                    extra_question_activity_filter_query_optional_conditions.append('auto IS NULL')
                    extra_question_activity_filter_query = '''
                        SELECT test_id, COUNT(1) AS total_affected_question
                        FROM eg_%s_question_question_pass_tracking AS AT
                        %s
                        %s
                        GROUP BY test_id
                        ''' % (self.eg_hosttable_prefix, optional_user_table_inner_join, getFilerStringFromOptionalArguments())

                # QC Pass
                elif extra_question_activity_filter_type == 'qc_pass_perform':
                    # Update for user-table inner-join
                    optional_user_table_inner_join = ""
                    if extra_question_activity_filter_user_email:
                        optional_user_table_inner_join = "INNER JOIN eg_%s_users AS EU ON EU.ID = AT.qc_user_id" % self.eg_hosttable_prefix
                    # Prepare overall filter-type query
                    q = "AT.status IS TRUE"
                    extra_question_activity_filter_query_optional_conditions.append(q)
                    # Append query to check that it is performed by user
                    extra_question_activity_filter_query_optional_conditions.append('auto IS NULL')
                    extra_question_activity_filter_query = '''
                        SELECT test_id, COUNT(1) AS total_affected_question
                        FROM eg_%s_question_quality_check_tracking AS AT
                        %s
                        %s 
                        GROUP BY test_id
                        ''' % (self.eg_hosttable_prefix, optional_user_table_inner_join, getFilerStringFromOptionalArguments())

                # QA Pass
                elif extra_question_activity_filter_type == 'qa_pass_perform':
                    # Update for user-table inner-join
                    optional_user_table_inner_join = ""
                    if extra_question_activity_filter_user_email:
                        optional_user_table_inner_join = "INNER JOIN eg_%s_users AS EU ON EU.ID = AT.qc_review_user_id" % self.eg_hosttable_prefix
                    # Prepare overall filter-type query
                    q = "AT.status IS TRUE AND AT.qc_review_user_id IS NOT NULL"
                    extra_question_activity_filter_query_optional_conditions.append(q)
                    # Append query to check that it is performed by user
                    extra_question_activity_filter_query_optional_conditions.append('auto IS NULL')
                    extra_question_activity_filter_query = '''
                        SELECT test_id, COUNT(1) AS total_affected_question
                        FROM eg_%s_question_quality_check_tracking AS AT
                        %s
                        %s
                        GROUP BY test_id
                        ''' % (self.eg_hosttable_prefix, optional_user_table_inner_join, getFilerStringFromOptionalArguments())

                # QA Fail
                elif extra_question_activity_filter_type == 'qa_fail_perform':
                    # Update for user-table inner-join
                    optional_user_table_inner_join = ""
                    if extra_question_activity_filter_user_email:
                        optional_user_table_inner_join = "INNER JOIN eg_%s_users AS EU ON EU.ID = AT.qc_review_user_id" % self.eg_hosttable_prefix
                    # Prepare overall filter-type query
                    q = "AT.status IS NULL AND AT.qc_review_user_id IS NOT NULL"
                    extra_question_activity_filter_query_optional_conditions.append(q)
                    # Append query to check that it is performed by user
                    extra_question_activity_filter_query_optional_conditions.append('auto IS NULL')
                    extra_question_activity_filter_query = '''
                        SELECT test_id, COUNT(1) AS total_affected_question
                        FROM eg_%s_question_quality_check_tracking AS AT
                        %s
                        %s
                        GROUP BY test_id
                        ''' % (self.eg_hosttable_prefix, optional_user_table_inner_join, getFilerStringFromOptionalArguments())

                extra_question_activity_filter_affected_question_column = ", QIAA.total_affected_question"
                extra_question_activity_filter_query_inner_join = "INNER JOIN (%s) AS QIAA ON QIAA.test_id = L5.ID" % extra_question_activity_filter_query

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################

            response_ds = {
                'count': 0,
                'minimun_qc_review_pass_percentage': os.getenv('MINIMUN_QC_REVIEW_PASS_PERCENTAGE'),
                'minimun_qa_failed_question_count': os.getenv('MINIMUN_QA_FAILED_QUESTION_COUNT'),
                'qc_last_update': None,
                'paged_results': [],
            }
            async with self.settings['pool'].acquire() as connection:
                q_qc_last_update = 'SELECT MAX(date_created)::TEXT FROM eg_cron_services_log WHERE cron_id=$1;'
                qc_last_update = await connection.fetchval(q_qc_last_update, 1)

                # q_condition is using with q_count and q_data
                q_condition = '''
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID =  L1.ID
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                    INNER JOIN eg_%s_section_subscription LL3 ON LL3.ID = L3.ID
                    INNER JOIN eg_%s_section_subscription LL4 ON LL4.ID = L4.ID
                    %s
                    WHERE ETM.origin_wl_id=$1 %s
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, extra_question_activity_filter_query_inner_join, mod_optional_q)
                
                q_count = '''
                    SELECT COUNT(1)
                    FROM eg_tests AS L5
                    %s
                    ''' % q_condition
                total_l5_count = await connection.fetchval(q_count, self.eg_hosttable_prefix, *optional_q_args)

                q_data = '''
                    SELECT COALESCE(LL0.exam_name, L0.exam_name) AS l0_name, COALESCE(LL1.exam_name, L1.exam_name) AS l1_name, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name, COALESCE(LL3.section_name, L3.section_name) AS l3_name, COALESCE(LL4.section_name, L4.section_name) AS l4_name,
                           COALESCE(LL5.test_name, L5.test_name) AS l5_name, L0.id AS l0_id, L1.id AS l1_id, L2.id AS l2_id, L3.id AS l3_id, L4.id AS l4_id, L5.ID AS l5_id,
                           ETM.visibility::INTEGER, ETM.date_created::text,L5.duration, L5.sect_data, ETM.lang_supported, ETM.test_free::INTEGER,
                           ETM.qc_completed::FLOAT, ETM.test_qc_pass, ETM.qc_review_completed::FLOAT, SUM(ETM.total_question_count) OVER() as total_question_count %s
                    FROM eg_tests AS L5
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    %s
                    ORDER BY l0_name, l1_name, l2_name, LL3.popularity, LL4.popularity, ETM.popularity LIMIT %s OFFSET %s;
                    ''' % (extra_question_activity_filter_affected_question_column, self.eg_hosttable_prefix, q_condition, 50, offset)
                q_data_res = await connection.fetch(q_data, self.eg_hosttable_prefix, *optional_q_args)

            response_ds['count'] = total_l5_count
            response_ds['total_affected_question'] = 0
            response_ds['qc_last_update'] = qc_last_update
            response_ds['total_question_count'] = q_data_res[0]['total_question_count'] if q_data_res else 0

            for db_row in q_data_res:
                latest_test_report_id = None
                if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                            SELECT MAX(ID)
                            FROM eg_%s_user_report
                            WHERE test_id = $1;
                            ''' % self.eg_hosttable_prefix
                        latest_test_report_id = await connection.fetchval(q, db_row['l5_id'])
                sect_data = escape.json_decode(db_row['sect_data'])
                marks = 0
                total_questions = 0
                response_ds['total_affected_question'] += db_row['total_affected_question'] if 'total_affected_question' in db_row else 0
                for val in sect_data.values():
                    marks += val['max_marks']
                    total_questions += val['q_count']

                response_ds['paged_results'].append([
                    db_row['l0_id'], db_row['l1_id'], db_row['l2_id'], db_row['l3_id'], db_row['l4_id'], db_row['l5_id'],
                    db_row['l0_name'], db_row['l1_name'], db_row['l2_name'], db_row['l3_name'], db_row['l4_name'], db_row['l5_name'],
                    db_row['visibility'], db_row['date_created'], db_row['duration'], marks, db_row['lang_supported'], db_row['test_free'],
                    int(db_row['qc_completed']), db_row['test_qc_pass'], int(db_row['qc_review_completed']), total_questions,
                    latest_test_report_id
                ])

            self.write_api_response(response_ds)

        elif action == 'check_question_duplicacy_for_l5':
            def runInCmd(row_ids, level):
                # Generate token for json file
                token = uuid4().hex
                # Run this services in seperate process to prevent resources
                cmd = ['python', 'handlers/services/detect_duplictes.py', str(row_ids), str(level), str(self.eg_hosttable_prefix), str(token)]
                subprocess.Popen(cmd).communicate()
                return token

            process_count_key = 'check_duplicate_que_proc_count'
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = $1 AND origin_wl_id = $2"
                check_duplicate_que_proc_count = await connection.fetchval(q, process_count_key, self.eg_hosttable_prefix)

            check_duplicate_que_proc_count = int(check_duplicate_que_proc_count) if check_duplicate_que_proc_count else 0
            if check_duplicate_que_proc_count > 2:                      # Maximun 2 process can run at a time
                return self.write_api_response('', False, "Server busy, Please try after few second")
 
            l3_id = int(self.get_argument('l3_id'))
            l5_id = self.get_argument('l5_id')
            level = int(self.get_argument('level'))
            check_duplicate_que_proc_count += 1

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_cached_data_per_portal(key_name, key_value, origin_wl_id, last_update_date)
                        VALUES($1, $2, $3, NOW())
                        ON CONFLICT(origin_wl_id, key_name)
                        DO UPDATE  SET last_update_date=NOW(), key_value = $2;
                        '''
                    await connection.execute(q, process_count_key, str(check_duplicate_que_proc_count), self.eg_hosttable_prefix)

            output = await IOLoop.current().run_in_executor(None, runInCmd, [l3_id], level)
            check_duplicate_que_proc_count -= 1

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_cached_data_per_portal SET last_update_date=NOW(), key_value = $1 WHERE key_name = $2"
                    await connection.execute(q, str(check_duplicate_que_proc_count), process_count_key)

            json_file_path = "%s/%s.json" % (os.getenv('TEMP_DUMP_FOLDER'), output)
            response_ds = dict()
            # Open save json file to send csv data of duplicate questions
            with open(json_file_path, 'r') as f:
                json_data = escape.json_decode(f.read())
            os.remove(json_file_path)

            question_duplicate_status = False
            response_ds['csv_data'] = ''
            for csv_row in json_data['csv_rows']:
                if csv_row[0]:                                    # Check for filled row
                    if str(l5_id) in csv_row[6]:
                        question_duplicate_status = True            # If l5 id is found in csv row then true
                        response_ds['csv_data'] = json_data

            response_ds['question_duplicate_status'] = question_duplicate_status

            # Tracking Duplicate Question report activities
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "INSERT INTO eg_tracking_duplicate_question_report_activities (user_id, level, level_ids, duplicate_count) VALUES ($1, $2, $3, $4)"
                    await connection.execute(q, self.current_user, level, escape.json_encode([l3_id]), json_data['duplicates_count'])

            return self.write_api_response(response_ds)


    @userAccessByRole
    async def post(self):
        action = self.get_argument('action', None)

        if action == 'update_L5_visibility_and_pricing':
            l5_id = self.get_body_argument('l5_id')
            test_visibility = self.get_body_argument('test_visibility')
            test_pricing = self.get_body_argument('test_pricing')
            # There will be only two values for 'test_pricing' "free" and "paid" so if the 'test_pricing' value is not "free" then it will definitely be "paid".
            test_free = True if test_pricing == 'free' else False

            # Validate L5 id for integer
            if not l5_id.isdigit():
                return self.write_api_response("", False, "Invalid L5 id")
            else:
                l5_id = int(l5_id)

            # Validate and convert "test_visibility" for internal use
            if test_visibility not in self.test_visibility_name_value_mapping.keys():
                return self.write_api_response("", False, "Invalid test visbility value")
            else:
                test_visibility = self.test_visibility_name_value_mapping[test_visibility]

            tracking_info_list = list()
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT visibility, test_free FROM eg_test_meta WHERE ID = $1 AND origin_wl_id = $2;"
                    prev_visibility_and_pricing = await connection.fetch(q, l5_id, self.eg_hosttable_prefix)

                for _ in prev_visibility_and_pricing:
                    if _['visibility'] != test_visibility:
                        if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                            if _['visibility'] == 9:
                                async with self.settings['pool'].acquire() as connection:
                                    q = '''
                                        SELECT EGBD.book_title, EGBD.book_subtitle 
                                        FROM eg_book_details AS EGBD
                                        INNER JOIN eg_book_data AS EGB ON EGB.book_id = EGBD.ID 
                                        WHERE EGB.test_id = $1;
                                        '''
                                    db_result_book_data = await connection.fetch(q, l5_id)
                                if db_result_book_data:
                                    book_list = ['"%s %s"' % (_['book_title'], _['book_subtitle']) for _ in db_result_book_data]
                                    book_name_list = ', '.join(book_list)
                                    return self.write_api_response("", False, msg="Status can't be changed because this test is using in %s book" % book_name_list)
                        activity_type = 1
                        activity_change_description = "Previous: %s\nChanged to: %s" % (_['visibility'], test_visibility)
                        tracking_info_list.append([l5_id, self.current_user, activity_type, activity_change_description])

                    if _['test_free'] != test_free:
                        activity_type = 2
                        activity_change_description = "Previous: %s\nChanged to: %s" % (_['test_free'], test_free)
                        tracking_info_list.append([l5_id, self.current_user, activity_type, activity_change_description])

                if not len(tracking_info_list):
                    return self.write_api_response("", False, msg="Status is already upto date")

            # Update visibility in database
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_test_meta SET visibility = $1, test_free = $2 WHERE ID = $3 AND origin_wl_id = $4 RETURNING ID;"
                    updated_test_id = await connection.fetchval(q, test_visibility, test_free, l5_id, self.eg_hosttable_prefix)

                    if updated_test_id is not None:
                        if len(tracking_info_list):
                            q = '''
                                INSERT INTO eg_tracking_test_visibility_and_pricing_update (l5_id, user_id, activity_type, activity_change_description)
                                VALUES ($1, $2, $3, $4);
                                '''
                            await connection.executemany(q, tracking_info_list)
                        return self.write_api_response("", msg="Status updated")
                    else:
                        return self.write_api_response("", False, "Status not updated. You don't have ownership of the test !")

        elif action == 'delete_l5_test':
            l5_id = self.get_body_argument('l5_id')
            # Validate L5 id for integer
            if not l5_id.isdigit():
                return self.write_api_response("", False, "Invalid L5 id")
            else:
                l5_id = int(l5_id)

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    test_delete_status = await self.deleteTestCreatedByClient(connection, l5_id)
                if test_delete_status:
                    return self.write_api_response("", True, "Test Deleted Successfully!")
            return self.write_api_response("", False, "Access not allowed!")

        elif action == 'pass_test_qc':
            l5_id = self.get_body_argument('l5_id')
            # Update test_qc_pass in database
            if not l5_id.isdigit():
                return self.write_api_response("", False, "Invalid L5 id")
            else:
                l5_id = int(l5_id)
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = 'UPDATE eg_test_meta SET test_qc_pass = TRUE WHERE ID = $1'
                    await connection.execute(q, l5_id)
            return self.write_api_response("", True, "QC Passed Successfully")


class EditCategories(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            return self.render("wl_admin/content/edit_categories.html", rdata=self.eg_hosttable_meta)

        elif action == 'populate_l3_l4':
            level = self.get_argument('level')
            level_id = int(self.get_argument('level_id'))
            conditional_where_q, conditional_q_args = "", list()
            conditional_arguments_start_idx = 2
            allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]

            if level == 'L3':
                # While getting data for level 3, mentioning level = 3 is important
                conditional_where_q = "AND ES.exam_id = $%s AND ES.level = 3" % (len(conditional_q_args) + conditional_arguments_start_idx)
            elif level == 'L4':
                conditional_where_q = "AND ES.parent_id = $%s" % (len(conditional_q_args) + conditional_arguments_start_idx)
            conditional_q_args.append(level_id)

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ES.ID, COALESCE(ESS.section_name, ES.section_name) AS section_name
                    FROM eg_sections AS ES
                    INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID = ES.ID
                    WHERE ES.origin_wl_id = ANY($1::int[]) %s
                    ORDER BY ESS.popularity;
                    ''' % (self.eg_hosttable_prefix, conditional_where_q)
                db_data = await connection.fetch(q, allowed_origin_wl_ids, *conditional_q_args)
            response_ds = [(_['id'], _['section_name']) for _ in db_data]
            return self.write_api_response(response_ds)

        elif action == 'populate_l5_test':
            level_id = int(self.get_argument('level_id'))
            allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L5.ID, COALESCE(LL5.test_name, L5.test_name) AS test_name
                    FROM eg_tests AS L5
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE ETM.origin_wl_id = ANY($1::int[]) AND L5.section_id = $2;
                    ''' % (self.eg_hosttable_prefix)
                db_data = await connection.fetch(q, allowed_origin_wl_ids, level_id)
            response_ds = [(_['id'], _['test_name']) for _ in db_data]
            return self.write_api_response(response_ds)

        else:
            return self.write_api_response("", False, "Invalid action")

    @userAccessByRole
    async def post(self):
        rename_level_id = int(self.get_argument('rename_level_id'))
        new_name = self.get_argument('new_name')
        selected_level = self.get_argument('selected_level')
        if selected_level in ('L3', 'L4'):
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                table_requirements = ("eg_sections", "section_name")
            else:
                table_requirements = ("eg_%s_section_subscription" % self.eg_hosttable_prefix, "section_name")
        elif selected_level in ('L5'):
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                table_requirements = ("eg_tests", "test_name")
            else:
                table_requirements = ("eg_%s_test_subscription" % self.eg_hosttable_prefix, "test_name")
        else:
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                table_requirements = ("eg_exams", "exam_name")
            else:
                table_requirements = ("eg_%s_exam_subscription" % self.eg_hosttable_prefix, "exam_name")

        level_thumbnail = self.request.files.get("level_thumbnail")
        new_level_thumbnail_url = None
        if level_thumbnail is not None:
            new_level_thumbnail_url = saveImageFileUsingFileHandle('l2_exam_images', self.eg_hosttable_prefix, level_thumbnail[0])

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                if new_level_thumbnail_url is not None:
                    if selected_level in ['L0', 'L1', 'L2']:
                        q = '''
                            UPDATE %s
                            SET image_url = $1
                            WHERE ID = $2 RETURNING (
                                SELECT image_url FROM %s WHERE ID = $2
                            );
                            ''' % (table_requirements[0], table_requirements[0])
                        old_image_url = await connection.fetchval(q, new_level_thumbnail_url, rename_level_id)
                        if old_image_url is not None:
                            # This may happen when the user adds image to an existing image
                            old_image_url = old_image_url.lstrip("/")   # Remove the starting slash in image path
                            os.remove(old_image_url)
                # Uniqueness check
                q = "SELECT COUNT(1) FROM %s WHERE %s = $1 AND ID = $2;" % (table_requirements[0], table_requirements[1])
                count = await connection.fetchval(q, new_name, int(rename_level_id))
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for Level name: %s" % new_name)
                if count > 0 and new_level_thumbnail_url is None:
                    return self.write_api_response("", False, msg="Name Already Exists")

                # If unique then update
                if selected_level == 'L5':
                    if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                        q = "UPDATE eg_tests SET test_name = $2 WHERE ID = $1;"
                    else:
                        q = '''
                            INSERT INTO %s (ID, %s)
                            VALUES($1, $2)
                            ON CONFLICT(ID) DO UPDATE SET test_name = $2;
                        ''' % (table_requirements[0], table_requirements[1])
                    await connection.execute(q, int(rename_level_id), new_name)
                else:
                    q = "UPDATE %s SET %s = $1 WHERE ID = $2;"  % (table_requirements[0], table_requirements[1])
                    await connection.execute(q, new_name, rename_level_id)

            await createMenuJson(self.settings['pool'], self.eg_hosttable_prefix)
            await lazyUpdateClientJSONFiles(self.settings['pool'], self.eg_hosttable_prefix)    # Added to update name in packages data
        return self.write_api_response("", True, msg="Updated Successfully")

class DeleteQuestion(BaseHandler):
    @userAccessByRole
    async def get(self):
        # Cookie presence check of last taxonomy Level from where this handler is rendered ;here it is  L5 not L5 section 
        if not self.get_cookie('qs_L5'):
            return self.write("<h1>Missing L5 value</h1>")
        # Cookie Value Checks
        if not self.get_cookie('qs_L5').isnumeric():
            return self.write("<h1>Incorrect L5_id</h1>")
        return self.render("wl_admin/content/delete_question.html", rdata=self.eg_hosttable_meta)
    
    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        if action == 'deleteQuestion':
            L5_id = int(self.get_body_argument('l5_id'))
            L5_Section = self.get_body_argument('L5_Section')
            qid = self.get_body_argument('qid')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ET.qdata, ET.answer, ET.sect_data, ETM.total_question_count, ETM.lang_supported
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                    WHERE ET.ID = $1;
                    '''
                res = await connection.fetchrow(q, L5_id)
            # JSON parse
            qdata = escape.json_decode(res['qdata'])
            answer = escape.json_decode(res['answer'])
            sect_data = escape.json_decode(res['sect_data'])
            lang_supported = escape.json_decode(res['lang_supported'])
            que_details = dict()
            
            # Delete in 'qdata' & update in sect_data if adjustment required
            del_idx = None
            for section in qdata['sec_details']:
                sec_id = section['sec_id']
                if sec_id == L5_Section:
                    for idx, que in enumerate(section['sec_questions']):
                        if que['qid'] == qid:
                            del_idx = idx
                            break
                    if del_idx is not None:
                        # Pop the question
                        que_details['que'] = section['sec_questions'][del_idx]
                        que_details['answer'] = answer[sec_id][qid]
                        if section['sec_questions'][del_idx].get('pid'):
                            que_details['que']['passage'] = section['sec_questions'][del_idx]['pid']

                        pq = section['sec_questions'].pop(del_idx)
                        # Update 'q_count' & 'max_marks' in sect_data
                        sect_data[L5_Section]['q_count'] -= 1
                        mx_que_attempt = section.get('mx_que_attempt')
                        if (mx_que_attempt is None) or (mx_que_attempt and (len(section['sec_questions']) + 1) <= mx_que_attempt):
                            '''
                            We update the max_marks of the section in the following cases
                                 I. Feature "Optional Questions in Section" is not enabled for current section
                                II. If feature "Optional Questions in Section" is enabled, then we update the "max_marks" and "mx_que_attempt" only that time when total questions in current section is equal to mx_que_attempt (Max question allowed to attempt in section) 
                            Note: Here we add 1 in len(section['sec_questions']) because before checking this condition we delete the question node.
                            '''
                            sect_data[L5_Section]['max_marks'] -= pq['max_marks']
                            if 'mx_que_attempt' in sect_data[sec_id]:
                                sect_data[sec_id]['mx_que_attempt'] -= 1
                        # Update total_question_count
                        total_question_count = res['total_question_count'] - (1 * len(lang_supported))
                        break
            # Delete in 'answer'
            answer[L5_Section].pop(qid, None)
            # Update database
            qdata = escape.json_encode(qdata)
            answer = escape.json_encode(answer)
            sect_data = escape.json_encode(sect_data)

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_tests SET qdata = $1, answer = $2, sect_data = $3 WHERE ID = $4;"
                    await connection.execute(q, qdata, answer, sect_data, L5_id)
                    q = "UPDATE eg_test_meta SET total_question_count = $1 WHERE ID = $2"
                    await connection.execute(q, total_question_count, L5_id)
                    q = "DELETE FROM eg_dtc_question_origin_source WHERE dest_l5_id = $1 AND dest_sec_id = $2 AND dest_q_id = $3;"
                    await connection.execute(q, L5_id, L5_Section, qid)
                    q = "DELETE FROM eg_%s_question_question_pass_tracking WHERE test_id = $1 AND sec_id = $2 AND q_id = $3;" % (self.eg_hosttable_prefix)
                    await connection.execute(q, L5_id, L5_Section, qid)
                    q = "DELETE FROM eg_%s_question_quality_check_tracking WHERE test_id = $1 AND sec_id = $2 AND q_id = $3;" % (self.eg_hosttable_prefix)
                    await connection.execute(q, L5_id, L5_Section, qid)
                    q = "DELETE FROM eg_global_question_tag_mapping WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 RETURNING que_topic_id ;"
                    que_topic_id = await connection.fetchval(q, L5_id, L5_Section, qid)
                    if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                        q = "INSERT INTO eg_tracking_question_deletion (l5_id, sec_id, q_id, que_index, que_details, user_id, que_topic_id) VALUES ($1, $2, $3, $4, $5, $6, $7);"
                        await connection.execute(q, L5_id, L5_Section, qid, del_idx, escape.json_encode(que_details), self.current_user, que_topic_id)
        return self.write_api_response(1)

class ajaxPackages(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action')
        if action == 'view':
            page = int(self.get_argument('page', 1))
            search_pack_name = self.get_argument('search_pack_name', None)
            optional_q_args = []
            mod_optional_q =  ""
            max_items_per_page = 50
            offset = (page - 1) * max_items_per_page

            response_ds = {
                'total_no_of_packages': 0,
                'paged_results': [],
                'ft_allow_package_l5_test_limit': self.eg_hosttable_meta['ft_allow_package_l5_test_limit']
            }

            if search_pack_name:
                # Search for the client's domain
                mod_optional_q = "AND EEPWL.pack_name ILIKE $1"
                keyword = await self.sanitize_input(search_pack_name)
                keyword = '%'+keyword.lower()+'%'
                optional_q_args.append(keyword)

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EEP.ID AS pack_id, EEP.bundle_id, EEPWL.pack_name, EEP.price::FLOAT AS min_curr_price, EEPWL.pack_orig_price::FLOAT, EEPWL.pack_curr_price::FLOAT, EEP.validity::INTEGER, EEPWL.l5_nonfree_tests_allowed, COUNT(1) OVER() AS pack_count
                    FROM eg_%s_exam_package_wl_client AS EEPWL
                    INNER JOIN eg_exam_packages AS EEP ON EEP.ID = EEPWL.ID
                    WHERE EEP.visibility=9 %s
                    ORDER BY EEP.pack_type, EEP.pack_name, EEP.validity LIMIT %s OFFSET %s;
                    ''' % (self.eg_hosttable_prefix, mod_optional_q, 50, offset)
                    
                res = await connection.fetch(q, *optional_q_args)
                q = '''
                    SELECT DISTINCT EEP.pack_type
                    FROM eg_%s_exam_package_wl_client AS EEPWL
                    INNER JOIN eg_exam_packages AS EEP ON EEP.ID = EEPWL.ID AND EEP.visibility = 9;
                    ''' % self.eg_hosttable_prefix
                db_pack_type = await connection.fetch(q)

            response_ds['paged_results'] = [
                    [
                        _['pack_id'],
                        _['bundle_id'],
                        _['pack_name'],
                        _['validity'],
                        _['pack_orig_price'],
                        _['pack_curr_price'],
                        # For some client's having special agreements, we are allowing minimum price to be 10 or 30% higher
                        10 if self.eg_hosttable_prefix in [405, 438, 454, 490, 504, 505, 556, 586, 627, 637, 638, 672, 709, 725, 812, 851, 974, 1027, 1110, 1146, 1316, 1873, 1926, 1951, 2145, 2499, 2551, 3056, 3272, 3273, 3290] else int(_['min_curr_price'] + _['min_curr_price'] * 0.3) if self.eg_hosttable_prefix in [1851] else _['min_curr_price'],
                        _['l5_nonfree_tests_allowed']
                ] for _ in res]
            response_ds['total_no_of_packages'] = res[0]['pack_count'] if res else 0
            response_ds['enabled_pack_type'] = [_['pack_type'] for _ in db_pack_type if _['pack_type'] in ['PT_1', 'PT_2', 'PT_4']]
            self.write_api_response(response_ds)
        else:
            raise HTTPError(404)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        if action == 'update_bundle_name':
            '''
            Dont confuse between "pack_name" and "bundle_name".
            There is no such thing as "bundle_name", because at the column name there is only 1 concept of "pack_name".
            So "bundle_name" is my attempt to use it as an alias to refer to all the "pack_name" having same "bundle_id"
            '''
            bundle_id = int(self.get_body_argument('bundle_id'))
            new_bundle_name = self.get_body_argument('new_bundle_name')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Get all the package ids that belong to that bundle
                    q = '''
                        UPDATE eg_%s_exam_package_wl_client
                        SET pack_name=$1
                        WHERE ID IN (
                            SELECT ID FROM eg_exam_packages WHERE bundle_id=$2
                        );''' % self.eg_hosttable_prefix
                    await connection.execute(q, new_bundle_name, bundle_id)
            # Update the package details JSON and coupon pop-up JSON as well, because package name gets hard-coded inside it
            # This is done on lazeUpdate basis, because disk IO is a slow process
            await lazyUpdateClientJSONFiles(self.settings['pool'], self.eg_hosttable_prefix)
            # Return response
            self.write_api_response(1)

        elif action == 'update_price_testlimit':
            # For updating package price & test limit allowed
            pack_id = int(self.get_body_argument('pack_id'))
            pack_orig_price = float(self.get_body_argument('pack_orig_price'))
            pack_curr_price = float(self.get_body_argument('pack_curr_price'))
            l5_nonfree_tests_allowed = int(self.get_body_argument('l5_nonfree_tests_allowed'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_%s_exam_package_wl_client SET pack_orig_price=$1, pack_curr_price=$2, l5_nonfree_tests_allowed=$3 WHERE ID=$4;" % self.eg_hosttable_prefix
                    await connection.execute(q, pack_orig_price, pack_curr_price, l5_nonfree_tests_allowed, pack_id)
            self.write_api_response(1)

        elif action == 'bulk_update_package_price':
            # For updating package price
            pack_orig_price = float(self.get_body_argument('pack_original_price'))
            pack_curr_price = float(self.get_body_argument('pack_current_price'))
            validity = int(self.get_body_argument('pack_validity'))
            pack_type = self.get_body_argument('pack_type')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT MAX(price)
                    FROM eg_exam_packages AS EEP
                    INNER JOIN eg_%s_exam_package_wl_client AS EEPWL ON EEPWL.ID = EEP.ID
                    WHERE pack_type = $1 AND validity = $2;
                    ''' % self.eg_hosttable_prefix
                minimum_price = await connection.fetchval(q, pack_type, validity)
                if pack_curr_price < minimum_price:
                    return self.write_api_response("", False, "Price can not be less than %s" % int(minimum_price))
                async with connection.transaction():
                    q = '''
                        UPDATE eg_%s_exam_package_wl_client AS EEPWL
                        SET pack_orig_price = $1, pack_curr_price = $2
                        WHERE EEPWL.ID IN (
                            SELECT EEP.ID
                            FROM eg_exam_packages AS EEP
                            WHERE EEP.validity = $3 AND EEP.pack_type = $4
                        );
                        ''' % self.eg_hosttable_prefix
                    await connection.execute(q, pack_orig_price, pack_curr_price, validity, pack_type)
            self.write_api_response(1)

class CouponsStatus(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/coupons/status.html", rdata=self.eg_hosttable_meta)

        if action == 'get_coupon_usage_graph_data':
            response_ds = {
                'data': [],
                'date_unit': None,
            }
            async with self.settings['pool'].acquire() as connection:
                # Get from_date and to_date from the server and aggregate data according to date_unit
                # which is calculated from days_gap between from_date and to_date
                q = '''
                    SELECT MIN(PT.date_created) as from_date, MAX(PT.date_created) AS to_date
                    FROM eg_%s_payment_transactions AS PT
                    WHERE PT.coupon_id IS NOT NULL
                    ''' % self.eg_hosttable_prefix
                results = await connection.fetchrow(q)

                if results['from_date'] and results['to_date']:
                    # Get coupon usage data according to date_unit
                    date_unit = getDateUnitUsingDaysgap(None, [results['from_date'], results['to_date']])
                    q = '''
                        SELECT DATE_TRUNC('%s', PT.date_created at time zone '-05:30') AS truncated_date, COUNT(1) AS coupon_count
                        FROM eg_%s_payment_transactions AS PT
                        WHERE PT.coupon_id IS NOT NULL
                        GROUP BY truncated_date
                        ORDER BY truncated_date DESC;
                        ''' % (date_unit, self.eg_hosttable_prefix)
                    res = await connection.fetch(q)

                    # Get available coupon data according to coupon_usage data
                    q = '''
                        SELECT COUNT(coupon.id)
                        FROM eg_%s_coupons AS coupon
                        WHERE coupon.date_created <= $1 AND coupon.expiry_date > $1 AND
                        coupon.id NOT IN (
                            SELECT coupon_id
                            FROM eg_%s_payment_transactions AS payment
                            WHERE coupon_id IS NOT NULL and DATE_TRUNC('%s', payment.date_created at time zone '-05:30') <= $1
                        );
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, date_unit)

                    for x in res:
                        available_coupon = await connection.fetchval(q, x['truncated_date'])
                        response_ds['data'].append((str(x['truncated_date']), x['coupon_count'], available_coupon))

                    response_ds['date_unit'] = date_unit
            self.write_api_response(response_ds)

        elif action == "get_coupon_status_data":
            # This is used to get the "Total Coupons Purchased (TC)" and "Currently Available Coupons (AC)"
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT CG.ID, CG.group_name, CG.validity::INTEGER, CG.level_applicable::INTEGER,
                           COALESCE(AC.active_count, 0) AS active_count, TC.total_issued, CG.activation_code_only
                    FROM eg_coupon_groups AS CG
                    INNER JOIN (
                        SELECT coupongroup_id , COUNT(coupongroup_id) AS total_issued
                        FROM eg_%s_coupons
                        GROUP BY coupongroup_id
                    ) AS TC ON TC.coupongroup_id = CG.ID
                    LEFT JOIN (
                        SELECT coupongroup_id , COUNT(coupongroup_id) AS active_count
                        FROM eg_%s_coupons
                        WHERE activation_count < total_issueable
                        AND expiry_date > now() AT TIME ZONE 'UTC'
                        GROUP BY coupongroup_id
                    ) AS AC ON AC.coupongroup_id = CG.ID
                    ORDER BY CG.group_name, CG.validity;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                insight = await connection.fetch(q)
                q = '''
                    SELECT coupon_type, COUNT(coupongroup_id) AS active_count
                    FROM eg_%s_coupons
                    WHERE activation_count < total_issueable AND expiry_date > now() AT TIME ZONE 'UTC' AND coupon_type = ANY($1::INT[])
                    GROUP BY coupon_type;
                    ''' % self.eg_hosttable_prefix
                db_result_coupon_count = await connection.fetch(q, [7, 8, 9])
                coupon_type_and_active_count_mapping = {_['coupon_type']: _['active_count'] for _ in db_result_coupon_count}
                self.settings['log'].info(" ## DB_CALL: Gathering coupon insights")
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = $2;
                    '''
                ft_allow_bulk_signup = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_bulk_signup')
            response_ds = {
                'testseries_coupon': [
                    (ins['id'], ins['group_name'], ins['total_issued'], ins['active_count'], ins['activation_code_only'], ins['level_applicable'], ins['validity'])
                    for ins in insight
                ]
            }
            if ft_allow_bulk_signup:
                    response_ds['ft_allow_bulk_signup'] = True
            if coupon_type_and_active_count_mapping.get(7) is not None:
                response_ds['live_class_course_coupons_count'] = coupon_type_and_active_count_mapping[7]
            if coupon_type_and_active_count_mapping.get(8) is not None:
                response_ds['video_course_coupons_count'] = coupon_type_and_active_count_mapping[8]
            if coupon_type_and_active_count_mapping.get(9) is not None:
                response_ds['ebook_course_coupons_count'] = coupon_type_and_active_count_mapping[9]
            self.write_api_response(response_ds)

        elif action == "get_alloted_coupon_data":
            coupon_group_id = int(self.get_argument('coupon_group_id'))
            page_no = int(self.get_argument('page'))
            offset = (page_no - 1) * 10
            async with self.settings['pool'].acquire() as connection:
                q_count = '''
                    SELECT COUNT(1)
                    FROM eg_%s_coupons AS EC
                    INNER JOIN eg_%s_payment_transactions AS PT ON PT.coupon_id=EC.ID
                    INNER JOIN eg_%s_users AS EU ON EU.id=PT.user_id
                    WHERE EC.coupongroup_id=$1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                q_data = '''
                    SELECT EC.coupon_code, PT.date_created::TEXT, EU.user_name, EU.user_phone
                    FROM eg_%s_coupons AS EC
                    INNER JOIN eg_%s_payment_transactions AS PT ON PT.coupon_id=EC.ID
                    INNER JOIN eg_%s_users AS EU ON EU.id=PT.user_id
                    WHERE EC.coupongroup_id=$1
                    ORDER BY PT.date_created DESC LIMIT %s OFFSET %s;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, 10, offset)
                paged_results = await connection.fetch(q_data, coupon_group_id)
                count = await connection.fetchval(q_count, coupon_group_id)
            DS = dict()
            DS['paged_results'] = [(_['coupon_code'], _['date_created'], _['user_name'], _['user_phone']) for _ in paged_results]
            DS['count'] = count
            self.write_api_response(DS)

        elif action == "get_purchasable_coupon_groups_price":
            # This is used to fill all coupon groups available in the dropdown for purchasing.
            # Only the coupons of those groups will be allowed for purchase, which are purchasable and an entry exists for them in meta table json
            async with self.settings['pool'].acquire() as connection:
                # Get the coupons groups whose prices were agreed
                q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='coupon_group_prices';"
                coupon_groups_price_data = escape.json_decode(await connection.fetchval(q, self.eg_hosttable_prefix))
                coupon_groups_price_data = {int(key): value for key, value in coupon_groups_price_data.items()}     # Keys are expected to be integer ids
                # Get the details of these coupon groups
                q = '''
                    SELECT CG.ID, CG.group_name, CG.validity::INTEGER, CG.group_code
                    FROM eg_%s_exam_package_wl_client AS PWC
                    INNER JOIN eg_coupongroup_package_map AS CGPM ON CGPM.package_id = PWC.ID
                    INNER JOIN eg_coupon_groups AS CG ON CG.ID = CGPM.coupongroup_id
                    WHERE CG.ID = ANY($1::INT[]) AND CG.purchasable = true
                    GROUP BY CG.group_name, CG.ID, CG.group_code;
                    ''' % (self.eg_hosttable_prefix)
                result = await connection.fetch(q, coupon_groups_price_data.keys())
            data = [(dt['id'], dt['group_name'], dt['validity'], coupon_groups_price_data[dt['id']]) for dt in result ]
            self.write_api_response(data)

        elif action == "get_purchasable_coupon_groups_details":
            async with self.settings['pool'].acquire() as connection:
                '''
                Get all the details for purchasable coupons groups.
                This query is written to group results by (CG.ID, EPMT.package_id). Don't change this without changing the Javascript logic.
                This fact is utilized in 2 ways:
                    1. To show whether a package selection is required after coupon group selection during Coupon allotment in wl_admin.
                       If multiple packages belong to the same coupon group id, we will ask the user to select the package as well
                       while alloting the coupon. Else we will directly ask to choose the student.

                    2. To change the language which describes the coupon group.
                       If multiple packages belong to the same coupon group id, we will create description like "You will get either ...."
                       If only a single package is in a coupongroup id, we will create description like "You will get all exams in ...."

                Finally it should be noted that the condition "CG.purchasable=true" is not given explicitly and we should only check for "activation_code_only"
                because there can be clients whom we might have sent coupons that are not purchasable but are were specifically issued to them.
                In such situation they won't be able to see the details.
                '''
                q = '''
                    SELECT CG.ID, CG.validity::INTEGER, CG.level_applicable::INTEGER, EPMT.package_id,
                           ARRAY_AGG(COALESCE(EES.exam_name, EE.exam_name)) AS exam_names, ARRAY_AGG(COALESCE(ESS.section_name, ES.section_name)) AS section_names
                    FROM eg_coupon_groups AS CG
                    INNER JOIN eg_coupongroup_package_map AS CGPM ON CGPM.coupongroup_id = CG.ID
                    INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id = CGPM.package_id
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWC ON EPWC.ID = EPMT.package_id
                    LEFT JOIN eg_exams AS EE ON EE.ID = EPMT.exam_id
                    LEFT JOIN eg_%s_exam_subscription AS EES ON EE.ID = EES.ID
                    LEFT JOIN eg_%s_section_subscription AS ESS ON ESS.ID = EPMT.section_id
                    LEFT JOIN eg_sections AS ES ON ES.ID = ESS.ID
                    WHERE CG.activation_code_only=true
                    GROUP BY (CG.ID, EPMT.package_id)
                    ORDER BY CG.ID;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                coupon_groups_insight = await connection.fetch(q)
            data = [dict(cgi) for cgi in coupon_groups_insight]
            self.write_api_response(data)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        if action == 'payment_handler':
            # this function fetch the user details and insert values in eg_coupon_group_payment_temp_session
            quantity = int(self.get_body_argument('quantity'))
            coupongroup_id = int(self.get_body_argument('coupongroup_id'))
            gateway_type = self.get_body_argument('gateway_type')
            
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # used for fetching the name, phone_number and user_email of the user used for submitting the payment gateway
                    q = "SELECT * FROM eg_%s_users WHERE ID=$1;" % self.eg_hosttable_prefix
                    user = await connection.fetchrow(q, self.current_user)
                    self.settings['log'].info(" ## DB_CALL: Getting user information for id %s." % self.current_user)
                    # get coupon price data json
                    q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='coupon_group_prices';"
                    coupon_groups_price_data = escape.json_decode(await connection.fetchval(q, self.eg_hosttable_prefix))

            # Calculate final amount from per coupon price & quantity
            per_coupon_price = coupon_groups_price_data[str(coupongroup_id)]
            final_amount = per_coupon_price * quantity

            txnid = 'EG_%s_%s' % (uuid4().hex, str(random.randint(0,10000)))                    # Local reference order id generated from random token
            if final_amount > 0:
                # Use payment gateway
                gateway_txnid, msg = await razorPayPrePayment(self, txnid, "WL Admin Coupon Sale", final_amount, user, None)
                if not gateway_txnid:
                    return self.write_api_response("", False, msg)
                else:
                    # razorPayPrePayment() is responsible for writing the resposne. Hence you won't find it here
                    pass
            else:
                # Payment gateways can be bypassed for zero amounts. Also zeroAmountPrePayment() is responsible for writing the resposne. Hence you won't find it here.
                gateway_txnid, msg = await zeroAmountPrePayment(self, txnid, final_amount)
                gateway_type = '-'               # Over-writing gateway info for correctness (!! important !!)

            # Updating the temporary transaction data in eg_coupon_group_payment_temp_session for verification in post-payment-gateway phase
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "INSERT INTO eg_coupon_group_payment_temp_session (origin_wl_id, txnid, gateway_txnid, gateway_type, user_id, coupongroup_id, quantity, amount) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);"
                    await connection.execute(q, self.eg_hosttable_prefix, txnid, gateway_txnid, gateway_type, self.current_user, coupongroup_id, quantity, final_amount)
                    self.settings['log'].info(" ## DB_CALL: Setting temporary transaction token in table eg_coupon_group_payment_temp_session.")

        elif action == 'payment_success':
            # this function is called by razorpay when razorpay handler is called it opens connection and verifies the status of payment
            zeropay = self.get_argument('type', None) == 'zeropay'
            if zeropay:
                gateway_txnid = self.get_body_argument('gateway_txnid')
                # Verify using "gateway_txnid" whether this transaction really amounts to 0 using temp session entry
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "SELECT amount FROM eg_coupon_group_payment_temp_session WHERE gateway_txnid=$1;"
                        amount = await connection.fetchval(q, gateway_txnid)
                if amount == 0:
                    await awaitCouponGroupPaymentSuccess(self, gateway_txnid)
                    return self.write_api_response(1)
                else:
                    return self.write_api_response("", False, "Invalid transaction. Doesn't belong to zeropay.")
            else:
                payment_id = self.get_body_argument('payment_id')
                order_id = self.get_body_argument('order_id')
                signature = self.get_body_argument('signature')

                async with self.settings['pool'].acquire() as connection:
                    '''
                        Getting razorpay secret keys and api keys. That is store in json string if available.
                        ft_custom_razorpay_json = {
                            'razorpay_api_key': 'XXXXXXXXXXX',
                            'razorpay_api_secret': 'XXXXXXXXXXX'
                        }
                    '''
                    q = '''
                        SELECT meta_value FROM eg_whitelabel_client_features 
                        WHERE meta_key = 'ft_custom_razorpay' AND client_id = $1;
                        '''
                    db_result_ft_custom_razorpay = await connection.fetchval(q, self.eg_hosttable_prefix )

                razorpay_api_key, razorpay_api_secret = os.getenv('RAZORPAY_API_KEY'), os.getenv('RAZORPAY_API_SECRET')
                if db_result_ft_custom_razorpay is not None:
                    ft_custom_razorpay_json = escape.json_decode(db_result_ft_custom_razorpay)
                    razorpay_api_key, razorpay_api_secret = ft_custom_razorpay_json['razorpay_api_key'], ft_custom_razorpay_json['razorpay_api_secret']

                # Verify Signature
                payment_response = await verifyrazorPayPostPayment(payment_id, order_id, signature, razorpay_api_key, razorpay_api_secret)
                if payment_response['status']:
                    # Authorize payment in local table on success and send notification
                    result = payment_response['result']
                    await awaitCouponGroupPaymentSuccess(self, result['gateway_txnid'])
                    # Return response
                    return self.write_api_response(1)
                else:
                    return self.write_api_response("", False, payment_response['msg'])


class ajaxAllotActivationKey(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument("action")

        if action == "student_ajax_search":
            search_text = self.get_argument('search_text')
            keyword = await self.sanitize_input(search_text)
            keyword_list = [keyword.lower()]
            username_sub_query = ''
            if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                username_sub_query = 'OR user_name ILIKE $2'
                keyword_list.append('%'+keyword.lower()+'%')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT id, user_name, user_email, user_phone
                        FROM eg_%s_users
                        WHERE user_email = $1 OR user_phone = $1 %s
                        ORDER BY id;
                        ''' % (self.eg_hosttable_prefix, username_sub_query)
                    res = await connection.fetch(q, *keyword_list)
            data = [ [dt['id'], dt['user_name'], dt['user_email'], dt['user_phone']] for dt in res ]
            self.write_api_response(data)

        elif action == 'search_student_alloted_package':
            user_credential = self.get_argument('user_credential')
            user_credential = await self.sanitize_input(user_credential)
            response_data = {
                'testseries_data': None,
                'product_data': None
            }
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EU.id AS user_id, EU.user_email, EU.user_phone, EC.coupon_code, EC.id AS coupon_id, ECG.group_name, EPWL.pack_name, EPT.amount::TEXT, ECG.validity::TEXT
                    FROM eg_%s_users AS EU
                    INNER JOIN eg_%s_payment_transactions AS EPT ON EPT.user_id = EU.ID
                    INNER JOIN eg_exam_packages AS EP ON EP.ID = EPT.package_id
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWL ON EPWL.ID = EP.ID
                    INNER JOIN eg_%s_coupons AS EC ON EC.ID = EPT.coupon_id
                    INNER JOIN eg_coupon_groups AS ECG ON ECG.ID = EC.coupongroup_id
                    WHERE EU.user_email = $1 OR EU.user_phone = $1 AND EC.coupon_type = 3;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                db_result_testseries_data = await connection.fetch(q, user_credential)

                q = '''
                    SELECT EU.id AS user_id, EU.user_email, EU.user_phone, EC.coupon_code, EC.id AS coupon_id, COALESCE(LCC.course_name, VCC.course_name, EBC.course_name) as course_name, EPT.amount::TEXT, EC.coupon_type::TEXT
                    FROM eg_%s_users AS EU
                    INNER JOIN eg_%s_payment_transactions AS EPT ON EPT.user_id = EU.ID
                    INNER JOIN eg_%s_coupons AS EC ON EC.ID = EPT.coupon_id
                    LEFT JOIN eg_live_class_courses AS LCC ON LCC.ID = EPT.live_class_course_id
                    LEFT JOIN eg_video_courses AS VCC ON VCC.ID = EPT.video_course_id
                    LEFT JOIN eg_ebook_courses AS EBC ON EBC.ID = EPT.ebook_course_id
                    WHERE (EU.user_email = $1 OR EU.user_phone = $1) AND EC.coupon_type = ANY($2::INT[]);
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                db_result_product_data = await connection.fetch(q, user_credential, [7, 8, 9])
            if db_result_testseries_data:
                response_data['testseries_data'] = [[_['user_id'], _['user_email'], _['user_phone'], _['group_name'], _['pack_name'], _['validity'], _['coupon_code'], _['amount'], _['coupon_id']] for _ in db_result_testseries_data]
            if db_result_product_data:
                response_data['product_data'] = [[_['user_id'], _['user_email'], _['user_phone'], _['course_name'], _['coupon_code'], _['amount'], _['coupon_id'], _['coupon_type']] for _ in db_result_product_data]
            if db_result_testseries_data or db_result_product_data:
                return self.write_api_response(response_data)
            return self.write_api_response('', False, 'Invalid credential or no package with activation code is alloted to user')

        elif action == "get_available_live_class_courses":
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, course_name
                    FROM eg_live_class_courses
                    WHERE active AND origin_wl_id = $1
                    ORDER BY course_name;
                    '''
                db_result_live_class_courses = await connection.fetch(q, self.eg_hosttable_prefix)
            if db_result_live_class_courses is not None:
                response_data = [[_['id'], _['course_name']] for _ in db_result_live_class_courses]
                return self.write_api_response(response_data)
            return self.write_api_response("", False, "No active course is available")

        elif action == "get_available_video_courses":
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EVC.ID, L2.exam_name, EVC.course_name
                    FROM eg_video_courses AS EVC
                    INNER JOIN eg_exams AS L2 ON L2.ID = EVC.l2_id
                    WHERE EVC.active AND EVC.origin_wl_id = $1
                    ORDER BY EVC.course_name;
                    '''
                db_result_video_courses = await connection.fetch(q, self.eg_hosttable_prefix)
            if db_result_video_courses is not None:
                # Seding L2 name with package name in case of video courses.
                response_data = [[_['id'], "%s - (%s)" % (_['course_name'], _['exam_name'])] for _ in db_result_video_courses]
                return self.write_api_response(response_data)
            return self.write_api_response("", False, "No active course is available")
        
        elif action == "get_available_ebook_courses":
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, course_name
                    FROM eg_ebook_courses
                    WHERE active AND origin_wl_id = $1
                    ORDER BY course_name;
                    '''
                db_result_ebook_courses = await connection.fetch(q, self.eg_hosttable_prefix)
            if db_result_ebook_courses is not None:
                response_data = [[_['id'], _['course_name']] for _ in db_result_ebook_courses]
                return self.write_api_response(response_data)
            return self.write_api_response("", False, "No active course is available")

    @userAccessByRole
    async def post(self):
        # This will initiate coupon code activation on the selected student
        action = self.get_argument('action', None)


        if action == 'allot_coupon':
            user_id = int(self.get_body_argument("user_id"))
            coupon_for_live_class = self.get_body_argument('coupon_for_live_class', None)
            coupon_for_video_courses = self.get_body_argument('coupon_for_video_courses', None)
            coupon_for_ebook_courses = self.get_body_argument('coupon_for_ebook_courses', None)
            if coupon_for_live_class:
                live_class_course_id = int(self.get_body_argument("live_class_course_id"))
                status = await allotActivationKeyFunc(self, user_id, live_class_course_id=live_class_course_id)
            elif coupon_for_video_courses:
                video_course_id = int(self.get_body_argument("video_course_id"))
                status = await allotActivationKeyFunc(self, user_id, video_course_id=video_course_id)
            elif coupon_for_ebook_courses:
                ebook_course_id = int(self.get_body_argument("ebook_course_id"))
                status = await allotActivationKeyFunc(self, user_id, ebook_course_id=ebook_course_id)
            else:
                pack_id = int(self.get_body_argument("pack_id"))
                coupongroup_id = int(self.get_body_argument("coupongroup_id"))
                status = await allotActivationKeyFunc(self, user_id, coupongroup_id=coupongroup_id, pack_id=pack_id)

            if status:
                return self.write_api_response(True)
            else:
                return self.write_api_response("", False, "Something went wrong")

        elif action == 'deactivate_coupon_code':
            user_id = int(self.get_body_argument('user_id'))
            coupon_id = int(self.get_body_argument('coupon_id'))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT ID FROM eg_%s_payment_transactions WHERE coupon_id = $1 AND user_id = $2" % self.eg_hosttable_prefix
                    transaction_id = await connection.fetchval(q, coupon_id, user_id)
                    if not transaction_id:
                        return self.write_api_response('', False, 'Invalid transaction data!')

                    q = 'DELETE FROM eg_%s_user_id_package_map WHERE user_id = $1 AND transaction_id = $2;' % self.eg_hosttable_prefix
                    await connection.execute(q, user_id, transaction_id)
                    q = 'DELETE FROM all_wl_client_payment_transactions WHERE local_primary_key = $1 AND origin_wl_id = $2;'
                    await connection.execute(q, transaction_id, self.eg_hosttable_prefix)
                    q = 'DELETE FROM eg_%s_payment_transactions WHERE ID = $1;' % self.eg_hosttable_prefix
                    await connection.execute(q, transaction_id)
                return self.write_api_response('', True, "Successfully Removed")


class PaymentAnalytics(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/analytics/payment.html", rdata=self.eg_hosttable_meta)

        if action == 'get_payment_report':
            MAX_TRANSACTIONS_PREMITTED_TO_DOWNLOAD = 15000
            show_zero_transaction = int(self.get_argument('show_zero_transaction'))
            duration_option = self.get_argument('duration')
            optional_q, optional_q_args = [], []
            optional_argument_start_idx = 1
            # Idea of day start/end should follow the 12 am concept by local timezone instead of UTC
            current_day_datetime = datetime.now(tz.gettz('Asia/Kolkata'))
            current_day_datetime_start = current_day_datetime.replace(hour=0, minute=0, second=0, microsecond=0)
            q = 'PT.date_created BETWEEN $1 AND $2'
            datetime_end, datetime_start = None, None
            if duration_option == 'this_week':                                   # CASE : This week
                this_week_first_day_datetime_start = current_day_datetime_start - timedelta(days=current_day_datetime_start.weekday())
                datetime_end = current_day_datetime
                datetime_start = this_week_first_day_datetime_start        
            elif duration_option == 'this_month':                                # CASE : This Month
                this_month_first_day_datetime_start = current_day_datetime_start - timedelta(days=1)      
                datetime_end = current_day_datetime
                datetime_start = this_month_first_day_datetime_start.replace(day=1)
            elif duration_option == 'last_month':                                # CASE : Last Month
                prev_month_last_day_datetime_start = current_day_datetime_start.replace(day=1) - timedelta(days=1)
                datetime_end = prev_month_last_day_datetime_start.replace(hour=23, minute=59, second=59, microsecond=999999)
                datetime_start = prev_month_last_day_datetime_start.replace(day=1)
            elif duration_option == 'all_time':                                  # CASE : All Time
                q = ''
            else:
                return self.write_api_response("", False, "Invalid duration")
            # No need for datetime start and datetime end when duration is all time
            if q != '':
                optional_q.append(q)
                optional_q_args.extend([datetime_start, datetime_end])
            ###################################################
            # CASE: Zero Transaction
            if not show_zero_transaction:
                q = 'PT.amount != $%s' % str(len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q); optional_q_args.append(0)
            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################
            async with self.settings['pool'].acquire() as connection:
                if duration_option == 'all_time':
                    q = 'SELECT COUNT(1) FROM eg_%s_payment_transactions;' % self.eg_hosttable_prefix
                    transactions_count = await connection.fetchval(q)
                    if transactions_count > MAX_TRANSACTIONS_PREMITTED_TO_DOWNLOAD:
                        return self.write_api_response("", False, "You can't download more than %s transactions' data!" % MAX_TRANSACTIONS_PREMITTED_TO_DOWNLOAD)

                q = '''
                    SELECT PT.txnid, PT.amount::FLOAT, PT.date_created::TEXT, EU.user_name, EU.user_email, EU.user_phone, EEP.pack_name, EEP.validity::INTEGER, PT.gateway_type, PT.client_earning::FLOAT, XDA.device_name, APP.package_name AS android_package_name, CRR.revenue_relationship_model_code, CRR.revenue_relationship_breakdown,
                        PT.client_earning_relationship_id, EEP.pack_type, BD.book_title, VC.course_name AS video_course_name, EBC.course_name AS ebook_course_name, LCC.course_name AS live_class_course_name, PIP.description AS personal_interview_package_name
                    FROM eg_%s_payment_transactions AS PT
                    INNER JOIN eg_%s_users AS EU ON EU.id = PT.user_id
                    LEFT JOIN eg_exam_packages AS EEP ON EEP.id = PT.package_id
                    LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.id = PT.pi_package_id
                    LEFT JOIN eg_book_details AS BD ON BD.id = PT.book_id
                    LEFT JOIN eg_video_courses AS VC ON VC.id = PT.video_course_id
                    LEFT JOIN eg_ebook_courses AS EBC ON EBC.id = PT.ebook_course_id
                    LEFT JOIN eg_live_class_courses AS LCC ON LCC.id = PT.live_class_course_id
                    INNER JOIN eg_xda_devices AS XDA ON XDA.ID = PT.xda_device_id
                    LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID = PT.android_app_package_version_id
                    LEFT JOIN eg_android_app_packages AS APP ON APP.ID = APV.app_package_id
                    LEFT JOIN eg_affiliate_client_revenue_relationship AS CRR ON CRR.ID = PT.client_earning_relationship_id
                    %s
                    ORDER BY PT.date_created DESC
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q)
                db_result = await connection.fetch(q, *optional_q_args)
            response_ds = {
                'meta': dict(),     # key client_earning_relationship_id which holds value as list of revenue_relationship_model_code and revenue_relationship_breakdown
                'data': []          # [user_name, user_phone, user_email, pack_name, amount, txnid, date_created, device_name, android_package_name, validity, gateway_type, client_earning, client_earning_relationship_id, pack_type]
            }

            for row in db_result:
                info = [row['user_name'], row['user_phone'], row['user_email'], row['pack_name'], row['amount'], row['txnid'], row['date_created'], row['device_name'], row['android_package_name'], row['validity'], row['gateway_type'], row['client_earning'], row['client_earning_relationship_id'], row['pack_type'],
                    row['book_title'], row['video_course_name'], row['ebook_course_name'], row['live_class_course_name'], row['personal_interview_package_name']]
                # Clubbing client relationship into "client_earning_relationship_id" key to reduce request size
                if row['client_earning_relationship_id'] is not None:
                    if row['client_earning_relationship_id'] not in response_ds['meta']:
                        response_ds['meta'][row['client_earning_relationship_id']] = [row['revenue_relationship_model_code'], row['revenue_relationship_breakdown']]
                response_ds['data'].append(info)
            self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        '''
        Incoming data is of following format:
            • from_date
                If not passed its considered to be time of first transaction recorded
            • to_date
                If not passed its considered to be time of latest transaction recorded
            • xda_device
                If not passed query will not have this in argument
            • show_zero_transaction
                If True, query will not have this in argument, this will list all transaction inluding 0 amount
            • package_name
                If not passed query will not have this in argument
            • transaction_id
                If not passed query will not have this in argument
            • coupon_code
                If not passed query will not have this in argument
            • page (optional)
                Default considered to be 1. Its not checked / irrelevant when action is 'get_graph_data'
        '''
        action = self.get_argument('action')

        from_date = self.get_body_argument('from_date')
        to_date = self.get_body_argument('to_date')
        transaction_id = self.get_body_argument('transaction_id')
        user_info = self.get_body_argument('user_info')
        xda_device = self.get_body_argument('xda_device')
        show_zero_transaction = int(self.get_body_argument('show_zero_transaction'))
        package_name = self.get_body_argument('package_name')
        coupon_code = self.get_body_argument('coupon_code')
        purchased_product = self.get_body_argument('purchased_product')

        if coupon_code is not None:
            coupon_code = coupon_code.lower()
        ###################################################
        optional_q, optional_q_args = [], []

        # Removing default users from query result
        optional_q.append('NOT EU.user_email = ANY($%s::TEXT[])' % str(len(optional_q) + len(optional_q_args) + 1))
        additional_users = await getDefaultUsers(self)
        optional_q_args.append(additional_users)

        # CASE: Date
        if from_date:
            q = 'PT.date_created >= $%s' % str(len(optional_q)+1)
            from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
            optional_q.append(q); optional_q_args.append(from_date)
        if to_date:
            q = 'PT.date_created <= $%s' % str(len(optional_q)+1)
            to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
            optional_q.append(q); optional_q_args.append(to_date)
        # CASE: Transaction
        if transaction_id:
            transaction_id = '%' + transaction_id + '%'
            q = 'PT.txnid ILIKE $%s' % str(len(optional_q) + 1)
            optional_q.append(q); optional_q_args.append(transaction_id)
        # CASE: XDA Device
        if xda_device:
            q = '(XDA.device_name ILIKE $%s OR APP.package_name ILIKE $%s)' % (str(len(optional_q) + 1), str(len(optional_q) + 1))
            xda_device = '%'+xda_device+'%'
            optional_q.append(q); optional_q_args.append(xda_device)
        # CASE: Zero Transaction
        if not show_zero_transaction:
            q = 'PT.amount != $%s' % str(len(optional_q) + 1)
            optional_q.append(q); optional_q_args.append(0)
        # CASE: Package Name
        if package_name:
            package_name = '%' + package_name + '%'
            q = '(EEP.pack_name ILIKE $%s OR VC.course_name ILIKE $%s OR EBC.course_name ILIKE $%s OR LCC.course_name ILIKE $%s OR EBD.book_title ILIKE $%s OR L2.exam_name ILIKE $%s)' % (str(len(optional_q) + 1), str(len(optional_q) + 1), str(len(optional_q) + 1), str(len(optional_q) + 1), str(len(optional_q) + 1), str(len(optional_q) + 1))
            optional_q.append(q); optional_q_args.append(package_name)
        # CASE: Coupon Code
        if coupon_code:
            q = '(EC.coupon_code=$%s or EC.local_id::TEXT=$%s)' % (str(len(optional_q) + 1), str(len(optional_q) + 1))
            optional_q.append(q); optional_q_args.append(coupon_code)
        # CASE: User Info
        optional_username_sub_q = []
        if user_info:
            if user_info.isdigit():
                q = 'EU.user_phone = $%s' % str(len(optional_q) + 1)
            else:
                if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                    username_sub_query = 'EU.user_name ILIKE $%s' % str(len(optional_q) + len(optional_username_sub_q) + 1)
                    optional_q_args.append('%'+user_info+'%')
                    optional_username_sub_q.append(username_sub_query)
                username_sub_query = 'EU.user_email = $%s' % str(len(optional_q) + len(optional_username_sub_q) + 1)
                optional_username_sub_q.append(username_sub_query)
                q = '(%s)' % ' OR '.join(optional_username_sub_q)  
            optional_q.append(q); optional_q_args.append(user_info)
        # CASE: Purchased Product
        if purchased_product:
            if purchased_product == 'testseries':
                q = '(PT.package_id IS NOT NULL)'
                optional_q.append(q)
            elif purchased_product == 'books':
                q = '(PT.book_id IS NOT NULL)'
                optional_q.append(q)
            elif purchased_product == 'personal_interview':
                q = '(PT.pi_package_id IS NOT NULL)'
                optional_q.append(q)
            elif purchased_product == 'video_course':
                q = '(PT.video_course_id IS NOT NULL)'
                optional_q.append(q)
            elif purchased_product == 'live_class_course':
                q = '(PT.live_class_course_id IS NOT NULL)'
                optional_q.append(q)
            elif purchased_product == 'ebook_course':
                q = '(PT.ebook_course_id IS NOT NULL)'
                optional_q.append(q)

        # Merge the cases
        optional_q = ' AND '.join(optional_q)
        mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
        ###################################################

        if action == 'get_graph_data':
            response_ds = {
                'data': [],
                'date_unit': None,
            }

            async with self.settings['pool'].acquire() as connection:
                # Get from_date and to_date from the server and aggregate data according to date_unit
                # which is calculated from days_gap between from_date and to_date
                q = '''
                    SELECT MIN(PT.date_created) as from_date, MAX(PT.date_created) AS to_date
                    FROM eg_%s_payment_transactions AS PT
                    LEFT JOIN eg_%s_coupons AS EC ON PT.coupon_id=EC.ID
                    INNER JOIN eg_%s_users AS EU ON EU.id = PT.user_id
                    LEFT JOIN eg_exam_packages AS EEP ON EEP.id = PT.package_id
                    INNER JOIN eg_xda_devices AS XDA ON XDA.ID=PT.xda_device_id
                    LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID=PT.android_app_package_version_id
                    LEFT JOIN eg_android_app_packages AS APP ON APP.ID=APV.app_package_id
                    LEFT JOIN eg_video_courses AS VC ON VC.ID = PT.video_course_id
                    LEFT JOIN eg_ebook_courses AS EBC ON EBC.ID = PT.ebook_course_id
                    LEFT JOIN eg_live_class_courses AS LCC ON LCC.ID = PT.live_class_course_id
                    LEFT JOIN eg_book_details AS EBD ON EBD.ID = PT.book_id
                    LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.ID = PT.pi_package_id
                    LEFT JOIN eg_exams AS L2 ON L2.ID = PIP.l2_id
                    %s
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q)
                results = await connection.fetchrow(q, *optional_q_args)

                if results['from_date'] and results['to_date']:
                    # Get payment data in required timeframe
                    date_unit = getDateUnitUsingDaysgap(None, [results['from_date'], results['to_date']])
                    q = '''
                        SELECT date_trunc('%s', PT.date_created at time zone '-05:30')::TEXT AS truncated_date, SUM(PT.amount)::FLOAT AS amount, COUNT(1)
                        FROM eg_%s_payment_transactions AS PT
                        LEFT JOIN eg_%s_coupons AS EC ON PT.coupon_id=EC.ID
                        INNER JOIN eg_%s_users AS EU ON EU.id = PT.user_id
                        LEFT JOIN eg_exam_packages AS EEP ON EEP.id = PT.package_id
                        INNER JOIN eg_xda_devices AS XDA ON XDA.ID=PT.xda_device_id
                        LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID=PT.android_app_package_version_id
                        LEFT JOIN eg_android_app_packages AS APP ON APP.ID=APV.app_package_id
                        LEFT JOIN eg_video_courses AS VC ON VC.ID = PT.video_course_id
                        LEFT JOIN eg_ebook_courses AS EBC ON EBC.ID = PT.ebook_course_id
                        LEFT JOIN eg_live_class_courses AS LCC ON LCC.ID = PT.live_class_course_id
                        LEFT JOIN eg_book_details AS EBD ON EBD.ID = PT.book_id
                        LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.ID = PT.pi_package_id
                        LEFT JOIN eg_exams AS L2 ON L2.ID = PIP.l2_id
                        %s
                        GROUP BY truncated_date ORDER BY truncated_date;
                        ''' % (date_unit, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q)
                    results = await connection.fetch(q, *optional_q_args)
                    response_ds['data'] = [(res['truncated_date'], res['amount'], res['count']) for res in results]
                    response_ds['date_unit'] = date_unit
            return self.write_api_response(response_ds)

        if action == 'get_table_data':
            page_no = int(self.get_body_argument('page'))
            response_ds = await getStudentPackagePurchaseDetails(self, page_no, mod_optional_q, *optional_q_args)
        self.write_api_response(response_ds)


class PaymentOffline(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/payment_offline.html", rdata=self.eg_hosttable_meta)

        if action == 'get_offline_payment_details':
            async with self.settings['pool'].acquire() as connection:
                # Fetch all data to be displayed on offline payment homepage
                q = '''
                    SELECT id, txnid, amount::FLOAT, status::INTEGER, date_created::TEXT
                    FROM eg_%s_offline_payment_session
                    ORDER BY date_created DESC
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetch(q)
            data = [[_['id'], _['txnid'], _['amount'], _['status'], _['date_created']] for _ in res]

        if action == 'get_offline_payment_detail_by_id':
            payment_id = int(self.get_argument('id'))
            async with self.settings['pool'].acquire() as connection:
                # Fetch details using payment_id
                q = '''
                    SELECT EOPS.full_address, EU.user_name, EU.user_email, EU.user_phone, EPWL.pack_name, EOPS.amount::FLOAT AS pack_price, EEP.validity::INTEGER AS pack_validity, EC.coupon_code, SF.fees_name
                    FROM eg_%s_offline_payment_session AS EOPS
                    INNER JOIN eg_%s_users AS EU ON EOPS.user_id = EU.id
                    LEFT JOIN eg_%s_exam_package_wl_client AS EPWL ON EPWL.id = EOPS.package_id
                    LEFT JOIN eg_exam_packages AS EEP ON EEP.id = EOPS.package_id
                    LEFT JOIN eg_%s_coupons AS EC ON EC.id = EOPS.coupon_id
                    LEFT JOIN eg_school_fees AS SF ON SF.id = EOPS.erpsf_id
                    WHERE EOPS.id = $1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetchrow(q, payment_id)
            data = [res['user_name'], res['user_email'], res['user_phone'], res['pack_name'], res['pack_price'], res['pack_validity'], res['full_address'], res['coupon_code'], res['fees_name']]
        self.write_api_response(data)

    @userAccessByRole
    async def post(self):
        data = escape.json_decode(self.request.body)
        payment_id = data['id']
        status = data['status']
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Update status and get transaction session
                q = "UPDATE eg_%s_offline_payment_session SET status = $1 WHERE id = $2;" % self.eg_hosttable_prefix
                await connection.fetchrow(q, int(status), int(payment_id))

        self.write_api_response(1)


class SignupsAnalytics(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/analytics/signups.html", rdata=self.eg_hosttable_meta)

        elif action == "get_student_test_details":
            user_id = int(self.get_argument('user_id'))
            page_no = int(self.get_argument('page_id', 1))
            page_max_row = 10
            offset = (page_no - 1) * page_max_row
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COALESCE(LL0.exam_name, L0.exam_name) AS L0_name, COALESCE(LL1.exam_name, L1.exam_name) AS L1_name, COALESCE(LL2.exam_name, L2.exam_name) AS L2_name, COALESCE(LL3.section_name, L3.section_name) AS L3_name, COALESCE(LL4.section_name, L4.section_name) AS L4_name,
                           COALESCE(LL5.test_name, L5.test_name) AS test_name, UR.marks_scored::FLOAT, UR.date_submitted::TEXT, UR.id, UR.user_id, UR.test_id, COUNT(1) OVER() AS total_row_count, MAX(ER.marks_scored)::FLOAT AS topper_score
                    FROM eg_%s_user_report AS UR
                    LEFT JOIN eg_tests AS L5 ON L5.id = UR.test_id
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    LEFT JOIN eg_%s_ranker AS ER ON ER.test_id = L5.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                    WHERE UR.user_id = $1
                    GROUP BY UR.ID, L5.ID, LL5.ID, L0.ID, L1.ID, L2.ID, L3.ID, L4.ID, LL0.exam_name, LL1.exam_name, LL2.exam_name, LL3.section_name, LL4.section_name
                    ORDER BY UR.date_submitted DESC LIMIT %s OFFSET $2;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, page_max_row)
                res = await connection.fetch(q, user_id, offset)
            response_ds = dict()
            response_ds['paged_results'] = [[_['test_name'], _['marks_scored'], _['topper_score'], _['date_submitted'], _['id'], _['user_id'], _['l0_name'], _['l1_name'], _['l2_name'], _['l3_name'], _['l4_name']] for _ in res]
            response_ds['count'] = res[0]['total_row_count']

        elif action == 'get_xda_devices':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT ID, device_name FROM eg_xda_devices ORDER BY device_name;"
                res = await connection.fetch(q)
            response_ds = [(_['id'], _['device_name']) for _ in res]

        elif action == 'get_android_packages':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT ID, package_name FROM eg_android_app_packages WHERE origin_wl_id=$1 ORDER BY package_name;"
                res = await connection.fetch(q, self.eg_hosttable_prefix)
            response_ds = [(_['id'], _['package_name']) for _ in res]

        elif action == 'get_students_data':
            MAX_USER_PREMITTED_TO_DOWNLOAD = 15000
            duration_option = self.get_argument('duration')

            optional_q = 'WHERE date_created BETWEEN $1 AND $2'
            optional_q_arg = []
            # Idea of day start/end should follow the 12 am concept by local timezone instead of UTC
            current_day_datetime = datetime.now(tz.gettz('Asia/Kolkata'))
            current_day_datetime_start = current_day_datetime.replace(hour=0, minute=0, second=0, microsecond=0)
            
            if duration_option == 'this_week':                                   # CASE : This week
                this_week_first_day_datetime_start = current_day_datetime_start - timedelta(days=current_day_datetime_start.weekday())
                datetime_end = current_day_datetime
                datetime_start = this_week_first_day_datetime_start
                optional_q_arg.extend([datetime_start, datetime_end])
            elif duration_option == 'this_month':                                # CASE : This Month
                this_month_first_day_datetime_start = current_day_datetime_start - timedelta(days=1)      
                datetime_end = current_day_datetime
                datetime_start = this_month_first_day_datetime_start.replace(day=1)
                optional_q_arg.extend([datetime_start, datetime_end])
            elif duration_option == 'last_month':                                # CASE : Last Month
                prev_month_last_day_datetime_start = current_day_datetime_start.replace(day=1) - timedelta(days=1)
                datetime_end = prev_month_last_day_datetime_start.replace(hour=23, minute=59, second=59, microsecond=999999)
                datetime_start = prev_month_last_day_datetime_start.replace(day=1)
                optional_q_arg.extend([datetime_start, datetime_end])
            elif duration_option == 'all_time':
                optional_q = ''
            else:
                return self.write_api_response("", False, "Invalid duration")
            
            custom_meta_keys = await getSupportedCustomFieldsInUserSignUp(self)
            async with self.settings['pool'].acquire() as connection:
                if duration_option == 'all_time':
                    q = 'SELECT COUNT(1) FROM eg_%s_users;' % self.eg_hosttable_prefix
                    user_count = await connection.fetchval(q)
                    if user_count > MAX_USER_PREMITTED_TO_DOWNLOAD:
                        return self.write_api_response("", False, "You can't download more the %s user's data!" % MAX_USER_PREMITTED_TO_DOWNLOAD)
                
                q = '''
                    SELECT EU.user_name, EU.user_email, EU.user_phone, EU.date_created::TEXT, EUM.custom_meta
                    FROM eg_%s_users AS EU
                    LEFT JOIN (
                        SELECT user_id, json_agg(json_build_object(meta_key::TEXT, meta_value::TEXT)) AS custom_meta
                        FROM eg_%s_usermeta
                        WHERE meta_key = ANY($%s::TEXT[])
                        GROUP BY user_id
                    ) AS EUM ON EUM.user_id = EU.ID
                    %s
                    ORDER BY EU.ID DESC;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, len(optional_q_arg) + 1, optional_q)
                res = await connection.fetch(q, *optional_q_arg, custom_meta_keys)

                q = '''
                    SELECT meta_value FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = $2;
                    '''
                custom_signup_fields_result = await connection.fetchval(q, self.eg_hosttable_prefix, 'signup_form_fields')

            response_ds = dict()
            response_ds["users_data"] = [[_['user_name'], _['user_email'], _['user_phone'], _['date_created'], _['custom_meta']] for _ in res]
            if custom_signup_fields_result:
                response_ds['custom_signup_form_fields'] = custom_signup_fields_result
        self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action', None)

        from_date = self.get_body_argument('from_date')
        to_date = self.get_body_argument('to_date')
        user_info = self.get_body_argument('user_info')
        xda_device = self.get_body_argument('xda_device')
        android_device = self.get_body_argument('android_device')
        show_overall_graph = self.get_body_argument('show_overall_graph', None)
        only_android_package = self.get_body_argument('only_android_package', None)
        ###################################################
        optional_q = []
        optional_q_args = []
        # CASE: User Info
        optional_username_sub_q = []
        optional_q.append('NOT U.user_email = ANY($%s::TEXT[])' % str(len(optional_q) + len(optional_username_sub_q) + 1))
        additional_users = await getDefaultUsers(self)
        optional_q_args.append(additional_users)
        
        if user_info:
            if user_info.isdigit():
                q = 'U.user_phone = $%s' % str(len(optional_q) + 1)
            else:
                if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                    username_sub_query = 'U.user_name ILIKE $%s' % str(len(optional_q) + len(optional_username_sub_q) + 1)
                    optional_q_args.append('%'+user_info+'%')
                    optional_username_sub_q.append(username_sub_query)
                username_sub_query = 'U.user_email = $%s' % str(len(optional_q) + len(optional_username_sub_q) + 1)
                optional_username_sub_q.append(username_sub_query)
                q = '(%s)' % ' OR '.join(optional_username_sub_q)  
            optional_q.append(q); optional_q_args.append(user_info)
        # CASE: Android Device
        if android_device:
            android_device = int(android_device)
            q = 'APV.app_package_id=$%s' % str(len(optional_q_args) + 1)
            optional_q.append(q); optional_q_args.append(android_device)
        ###################################################

        if action == "get_graph_data":
            ###################################################
            # CASE: XDA Device
            if xda_device:
                xda_device = int(xda_device)
                q = 'U.xda_device_id = $%s' % str(len(optional_q_args) + 1)
                optional_q.append(q); optional_q_args.append(xda_device)
            # CASE: Date
            if from_date:
                q = 'U.date_created >= $%s' % str(len(optional_q_args)+1)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'U.date_created <= $%s' % str(len(optional_q_args)+1)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)
            ###################################################

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            response_ds = {
                'data': [],
                'date_unit': None,
            }
            async with self.settings['pool'].acquire() as connection:
                # Get from_date and to_date from the server and aggregate data according to date_unit
                # which is calculated from days_gap between from_date and to_date
                q = '''
                    SELECT MIN(U.date_created) as from_date, MAX(U.date_created) AS to_date
                    FROM eg_%s_users AS U
                    LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID=U.android_app_package_version_id
                    %s
                    ''' % (self.eg_hosttable_prefix, mod_optional_q)
                results = await connection.fetchrow(q, *optional_q_args)

                if results['from_date'] and results['to_date']:
                    # Get signup data in required timeframe.
                    date_unit = getDateUnitUsingDaysgap(None, [results['from_date'], results['to_date']])
                    if show_overall_graph is not None:
                        q = '''
                            SELECT date_trunc('%s', date_created at time zone '-05:30')::TEXT AS truncated_date, count(1)
                            FROM eg_%s_users AS U
                            LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID=U.android_app_package_version_id
                            %s
                            GROUP BY truncated_date ORDER BY truncated_date;
                            ''' % (date_unit, self.eg_hosttable_prefix, mod_optional_q)
                        results = await connection.fetch(q, *optional_q_args)
                        response_ds['data'] = [[_['truncated_date'], _['count']] for _ in results]
                    else:
                        if only_android_package is not None:
                            q = '''
                                SELECT APP.package_name AS device_name, date_trunc('%s', date_created at time zone '-05:30')::TEXT AS truncated_date, count(1)
                                FROM eg_%s_users AS U
                                INNER JOIN eg_android_app_package_versions AS APV ON APV.ID=U.android_app_package_version_id
                                INNER JOIN eg_android_app_packages AS APP ON APP.ID=APV.app_package_id
                                %s
                                GROUP BY (APP.ID, truncated_date) ORDER BY truncated_date;
                                ''' % (date_unit, self.eg_hosttable_prefix, mod_optional_q)
                        else:
                            q = '''
                                SELECT XDA.device_name, date_trunc('%s', date_created at time zone '-05:30')::TEXT AS truncated_date, count(1)
                                FROM eg_%s_users AS U
                                INNER JOIN eg_xda_devices AS XDA ON XDA.ID=U.xda_device_id
                                LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID=U.android_app_package_version_id
                                %s
                                GROUP BY (XDA.ID, truncated_date) ORDER BY truncated_date;
                                ''' % (date_unit, self.eg_hosttable_prefix, mod_optional_q)
                        results = await connection.fetch(q, *optional_q_args)
                        response_ds['data'] = [[_['device_name'], _['truncated_date'], _['count']] for _ in results]

                    response_ds['date_unit'] = date_unit
            return self.write_api_response(response_ds)

        elif action == "get_student_details":
            exam_name = self.get_body_argument('exam_name')
            extra_join_query = ''
            optional_q_date_value = 'U.date_created'
            ###################################################
            # CASE Exam Name
            if exam_name:
                optional_q_date_value = 'ER.date_submitted'
                q = 'L2.exam_name = $%s' % str(len(optional_q_args) + 1)
                optional_q.append(q); optional_q_args.append(exam_name)
                q = 'purchases.pack_count IS NULL'
                optional_q.append(q)
                q = 'ETM.test_free = TRUE'
                optional_q.append(q)
                # Add query for free tests
                extra_join_query += '''
                                INNER JOIN eg_%s_ranker AS ER ON ER.user_id = U.ID
                                INNER JOIN eg_tests AS L5 ON L5.ID = ER.test_id
                                INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                                INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                                INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                                LEFT JOIN (
                                    SELECT user_id, COUNT(1) AS pack_count
                                    FROM eg_%s_payment_transactions
                                    GROUP BY user_id
                                ) AS purchases ON purchases.user_id = U.ID 
                                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            else:
                # CASE: XDA Device
                if xda_device:
                    xda_device = int(xda_device)
                    q = 'U.xda_device_id = $%s' % str(len(optional_q_args) + 1)
                    optional_q.append(q); optional_q_args.append(xda_device)

            # CASE: Date
            if from_date:
                q = '%s >= $%s' % (optional_q_date_value, str(len(optional_q_args)+1))
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = '%s <= $%s' % (optional_q_date_value, str(len(optional_q_args)+1))
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)
            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################

            page_no = int(self.get_body_argument('page', 1))
            offset = (page_no - 1) * 50
            custom_meta_keys = await getSupportedCustomFieldsInUserSignUp(self)

            async with self.settings['pool'].acquire() as connection:
                # Below query is written to first extract the users in current page of pagination,
                # so that "GROUP BY" is done on a small subset of users in query "q_data" for calculating "packages purchased" and "test attempted".
                # Here we are using Window function of postgresql to calculate total number of rows in a single query
                q_user_ids = '''
                    SELECT U.id, COUNT(1) OVER() AS total_row_count
                    FROM eg_%s_users AS U
                    INNER JOIN eg_xda_devices AS XDA ON XDA.ID = U.xda_device_id
                    LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID = U.android_app_package_version_id
                    LEFT JOIN eg_android_app_packages AS APP ON APP.ID = APV.app_package_id
                    %s
                    %s
                    GROUP BY U.ID
                    ORDER BY U.id DESC LIMIT %s OFFSET %s;
                    ''' % (self.eg_hosttable_prefix, extra_join_query, mod_optional_q, 50, offset)
                q_data = '''
                    SELECT U.id, U.user_name, U.user_phone, U.user_email, U.date_created::TEXT, COALESCE(purchases.pack_count, 0) AS pack_count, COALESCE(tests.test_count, 0) AS test_count, XDA.device_name, APP.package_name, EUM.custom_meta, COUNT(1) OVER() AS count_all
                    FROM eg_%s_users AS U
                    INNER JOIN eg_xda_devices AS XDA ON XDA.ID = U.xda_device_id
                    LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID = U.android_app_package_version_id
                    LEFT JOIN eg_android_app_packages AS APP ON APP.ID = APV.app_package_id
                    LEFT JOIN (
                        SELECT user_id, COUNT(1) AS pack_count
                        FROM eg_%s_payment_transactions
                        WHERE user_id = ANY($1::int[])
                        GROUP BY user_id
                    ) AS purchases ON purchases.user_id = U.ID
                    LEFT JOIN (
                        SELECT user_id, COUNT(1) AS test_count
                        FROM eg_%s_user_report
                        WHERE user_id = ANY($1::int[])
                        GROUP BY user_id
                    ) AS tests ON tests.user_id = U.ID
                    LEFT JOIN (
                        SELECT user_id, json_agg(json_build_object(meta_key::TEXT, meta_value::TEXT)) AS custom_meta
                        FROM eg_%s_usermeta
                        WHERE user_id = ANY($1::int[]) AND meta_key = ANY($2::TEXT[])
                        GROUP BY user_id
                    ) AS EUM ON EUM.user_id = U.ID
                    WHERE U.ID = ANY($1::int[]) AND NOT user_email = ANY($3::TEXT[])
                    ORDER BY U.ID DESC;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)

                q_custom_signup_fields = '''
                    SELECT meta_value from eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = $2;
                    '''
                # Get user ids in this page first, so that "GROUP BY" can be done optimally
                res = await connection.fetch(q_user_ids, *optional_q_args)
                count = res[0]['total_row_count'] if res else 0
                user_ids = list(map(lambda user: user['id'], res))
                # Get user data, attempted tests and packages purchased
                additional_users =  await getDefaultUsers(self)
                res = await connection.fetch(q_data, user_ids, custom_meta_keys, additional_users)
                # Get custom signup fields 
                custom_signup_fields_result = await connection.fetchval(q_custom_signup_fields, self.eg_hosttable_prefix, 'signup_form_fields')
            
            DS = dict()
            DS['paged_results'] = [(_['user_name'], _['user_phone'], _['user_email'], _['pack_count'], _['test_count'], _['date_created'], _['id'], _['device_name'], _['package_name'], _['custom_meta']) for _ in res]
            DS['count'] = count
            
            if custom_signup_fields_result:
                DS['custom_signup_form_fields'] = custom_signup_fields_result
            
            self.settings['log'].info(" ## DB_CALL: Gathering data")
            return self.write_api_response(DS)


class BookAnalytics(BaseHandler):
    @privdomainauthenticated
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/analytics/book_details.html", rdata=self.eg_hosttable_meta)
        
        elif action == "get_book_details":
            order_by = self.get_argument('order_by', None)
            search_by_exam = self.get_argument('exam_name', None)
            page_no = int(self.get_argument('page', 1))
            page_max_data = 50
            offset = (page_no - 1) * page_max_data
            optional_q = []
            optional_args = []
            # Add query for searching data
            if search_by_exam:
                search_by_exam = await self.sanitize_input(search_by_exam)
                optional_q.append('AND L2.exam_name ILIKE $2')
                optional_args.append('%' + (search_by_exam) + '%')
            # Add condition for sorting data(this is not optional query) 
            order_by_check = ''
            if order_by:
                '''
                Ckeck order_by by using 'order_by' argument which can contains the check value as 
                String which for:

                test  : Order by all available tests in l2
                utest : Order by all used tests in book
                books : Order by all available book ids in l2
                qc    : Order by all completed percentage of qc
                '''
                check_order = order_by.split("_")
                if check_order[0] == 'test':
                    count_check = 'COUNT(1) %s '
                elif check_order[0] == 'utest':
                    count_check = 'COUNT(EBD.test_id) %s '
                elif check_order[0] == 'books':
                    count_check = 'COUNT(DISTINCT EBD.book_id) %s '
                elif check_order[0] == 'qc':
                    count_check = '(SUM(ETM.qc_completed) / COUNT(1)) %s '
                else:
                    count_check = 'L2.ID %s'
                order_by_check = count_check % ('DESC' if int(check_order[-1]) == 1 else '')
            else:
                order_by_check = 'L2.ID'
            optional_q = ''.join(optional_q)
            # Get L2 book data
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L2.ID AS l2_id, L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, COUNT(1) AS total_tests, ARRAY_AGG(DISTINCT EBD.book_id) AS book_ids, COUNT(EBD.test_id) AS l5_added_count, SUM(ETM.qc_completed)::INT AS total_qc, COUNT(1) OVER() AS total_row_count, COUNT(EBCQCT.status) AS b_qc_completed, COUNT(EBD.ID) AS b_qc_all
                    FROM eg_tests AS L5
                    LEFT JOIN eg_book_data AS EBD ON EBD.test_id = L5.ID
                    LEFT JOIN (SELECT DISTINCT ON (EBCQCTTEMP.chapter_id) EBCQCTTEMP.chapter_id, EBCQCTTEMP.status 
                        FROM eg_book_chapter_quality_check_tracking AS EBCQCTTEMP
                        ORDER BY EBCQCTTEMP.chapter_id ASC, EBCQCTTEMP.ID DESC) EBCQCT ON EBCQCT.chapter_id = EBD.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE ETM.origin_wl_id=$1 AND ETM.visibility=9 %s
                    GROUP BY L2.ID, L1.ID, L0.ID 
                    ORDER BY %s LIMIT %s OFFSET %s;
                    ''' % (self.eg_hosttable_prefix, optional_q, order_by_check, page_max_data, offset)
                l2_book_data = await connection.fetch(q, self.eg_hosttable_prefix, *optional_args)

                book_ids = []
                for data in l2_book_data:
                    [book_ids.append(book_id) for book_id in data['book_ids'] if book_id]

                # Get book details by book ids
                q = '''
                    SELECT EBD.ID AS book_id, EBD.book_title AS book_title, EBD.book_subtitle AS subtitle, ETTBPA.date_created::TEXT AS updated_date, COUNT(EBCQCT.status) AS b_qc_completed, COUNT(EBDATA.ID) AS b_qc_all
                    FROM eg_book_details AS EBD
                    LEFT JOIN eg_tracking_testseries_book_project_activities AS ETTBPA ON ETTBPA.book_id = EBD.ID AND ETTBPA.activity_type = 2
                    LEFT JOIN eg_book_data AS EBDATA ON EBDATA.book_id = EBD.ID
                    LEFT JOIN (SELECT DISTINCT ON (EBCQCTTEMP.chapter_id)  EBCQCTTEMP.chapter_id, EBCQCTTEMP.status
                        FROM eg_book_chapter_quality_check_tracking AS EBCQCTTEMP
                        ORDER BY EBCQCTTEMP.chapter_id ASC, EBCQCTTEMP.ID DESC) EBCQCT ON EBCQCT.chapter_id = EBDATA.ID
                    WHERE EBD.ID = ANY($1::INT[])
                    GROUP BY EBD.ID, ETTBPA.date_created;
                    ''' 
                book_data = await connection.fetch(q, book_ids)

                # Get last updated date of QC
                q = 'SELECT MAX(date_created)::TEXT AS qc_last_updated_date FROM eg_cron_services_log WHERE cron_id=$1;'
                qc_last_updated_date = await connection.fetchval(q, 1)       # QC cron id is 1

            response_ds = dict()
            book_details = {_['book_id']: [_['book_id'], _['book_title'], _['subtitle'], _['updated_date'], round((_['b_qc_completed']/_['b_qc_all'])*100 if _['b_qc_all'] else 0, 2)] for _ in book_data}
            final_book_data = []
            for data in l2_book_data:
                final_book_data.append((data['l2_name'], data['total_tests'], data['l5_added_count'], [book_details[book_id] for book_id in data['book_ids'] if book_id], round(data['total_qc']/data['total_tests'], 2), data['l2_id'], data['l0_name'], data['l1_name'], round((data['b_qc_completed']/data['b_qc_all'])*100 if data['b_qc_all'] else 0, 2)))
            response_ds['paged_results'] = final_book_data
            response_ds['count'] = l2_book_data[0]['total_row_count'] if l2_book_data else 0
            response_ds['qc_last_updated_date'] = qc_last_updated_date
            return self.write_api_response(response_ds)

        elif action == "get_l3_book_details":
            l2_id = int(self.get_argument("l2_id"))
            # Get L3 book data
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L3.section_name AS l3_name, COUNT(1) AS total_tests, COUNT(EBD.test_id) AS l5_added_count, SUM(ETM.qc_completed)::INT AS total_qc
                    FROM eg_tests AS L5
                    LEFT JOIN eg_book_data AS EBD ON EBD.test_id = L5.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    WHERE L3.exam_id=$1 AND ETM.origin_wl_id=$2 AND ETM.visibility=9
                    GROUP BY L3.ID;
                    ''' % self.eg_hosttable_prefix
                l3_book_data = await connection.fetch(q, l2_id, self.eg_hosttable_prefix)
            response_ds = [(_['l3_name'], _['total_tests'], _['l5_added_count'], round(_['total_qc']/_['total_tests'], 2)) for _ in l3_book_data]
            return self.write_api_response(response_ds)


class ajaxRevenueAnalytics(BaseHandler):
    @userAccessByRole
    async def get(self):
        if self.get_argument('revenue_breakdown', False):
            date = datetime.strptime(self.get_argument('date'), "%Y-%m-%d %H:%M:%S.%f%z")
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT * FROM eg_%s_revenue_settlement WHERE date_created=$1;" % self.eg_hosttable_prefix
                    res = await connection.fetchrow(q, date)
            data = {
                'settlement_relationship': res['settlement_relationship'],
                'settlement_breakdown': res['settlement_breakdown'],
                'revenue': float(res['revenue'])
                }
            return self.write_api_response(data)
        else:
            # Default on pageload
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='settlement_relationship';"
                    settlement_relationship = await connection.fetchval(q, self.eg_hosttable_prefix)
                    q = "SELECT revenue, date_created FROM eg_%s_revenue_settlement ORDER BY date_created DESC;" % self.eg_hosttable_prefix
                    settlements = await connection.fetch(q)
            
            data = {
                'settlement_relationship': settlement_relationship,
                'settlements': [(float(s['revenue']), str(s['date_created'])) for s in settlements]
                }
            return self.write_api_response(data)


class FirebaseFetchSendNotification(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None) # used for checking whether activity list is required or notification template list and None action signifies rendering of notification page

        if action is None:
            return self.render('wl_admin/firebase_notification/send_notification.html', rdata=self.eg_hosttable_meta)

        elif action == "activity_list": # If activity_list needs to fetched fetching the list and returning the list
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT id, activity_name, activity_label FROM eg_firebase_android_activity;'
                results = await connection.fetch(q)
            response_ds = list(map(lambda row: dict(row), results))
            return self.write_api_response(response_ds)

        elif action == "notification_log":
            notification_id = self.get_argument('notification_id')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EFNL.notification_id AS notification_id, EU.user_email AS user_email, EU.user_name AS user, EFNL.date_created::TEXT AS date_created, EFNL.test_notification AS test_notification
                    FROM eg_firebase_notification_log AS EFNL
                    LEFT JOIN eg_%s_users AS EU ON EU.id = EFNL.user_id
                    WHERE EFNL.notification_id = $1
                    ORDER BY EFNL.date_created DESC
                    ''' % self.eg_hosttable_prefix
                notification_log = await connection.fetch(q, int(notification_id))
            response_ds = list(map(lambda row: dict(row), notification_log))
            return self.write_api_response(response_ds)

        elif action == "show_extra_data":
            notification_id = self.get_argument('notification_id')
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT json_each_text(efnd.extra_data ::json) FROM eg_firebase_notification_data AS efnd WHERE efnd.id = $1"
                extra_data = await connection.fetch(q, int(notification_id))
            response_ds = list(map(lambda row: dict(row), extra_data))
            return self.write_api_response(response_ds)

        elif action == "notification_template_list":
            response_data = []
            response_ds = {"count":0, "paged_results":[]}
            page_no = int(self.get_argument('page'))
            offset = (page_no - 1) * 50
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT efnd.id AS id, efnd.title AS title, efnd.content AS content, efnd.image_path AS image_path, efnd.activity_id AS activity_id, efnd.activity_data AS activity_data, efnd.notification_type AS notification_type, L2.exam_name AS l2_name, L2.id AS l2_id, L1.exam_name AS l1_name, L1.id AS l1_id, L0.exam_name AS l0_name, L0.id AS l0_id
                    FROM eg_firebase_notification_data AS efnd
                    LEFT JOIN eg_exams AS L2 ON efnd.exam_id = L2.id
                    LEFT JOIN eg_exams AS L1 ON L2.parent_id = L1.id
                    LEFT JOIN eg_exams AS L0 ON L1.parent_id = L0.id
                    WHERE efnd.origin_wl_id = $1
                    ORDER BY efnd.date_created DESC LIMIT $2 OFFSET $3
                    '''
                notification_data = await connection.fetch(q, self.eg_hosttable_prefix, 50, offset)
                response_data = list(map(lambda row: dict(row), notification_data))
                q = 'SELECT COUNT(1) as count FROM eg_firebase_notification_data WHERE origin_wl_id = $1;'
                count = await connection.fetchval(q, self.eg_hosttable_prefix)
            response_ds["count"] = count
            response_ds["paged_results"] = response_data
            return self.write_api_response(response_ds)

    @userAccessByRole
    async def post(self):
        # Post request is used for sending Notification to device, removing old notification template and saving new template
        action = self.get_argument('action')
        test_notification = self.get_argument('test_notification', 0)

        if action == "send_notification":
            template_id = int(self.get_body_argument('template_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT efnd.id AS id, efnd.title AS title, efnd.content AS content, efnd.image_path AS image_path, efnd.activity_data AS activity_data, efnd.extra_data AS extra_data, efnd.exam_id AS exam_id, efaa.activity_name AS activity_name
                    FROM eg_firebase_notification_data AS efnd
                    INNER JOIN eg_firebase_android_activity AS efaa ON efaa.id = efnd.activity_id
                    WHERE efnd.origin_wl_id = $1 AND efnd.id = $2;
                    '''
                fetched_template = await connection.fetchrow(q, self.eg_hosttable_prefix, template_id)

                if fetched_template["exam_id"] is not None:
                    q = '''
                        SELECT COUNT(efnl.id) AS sends
                        FROM eg_firebase_notification_data AS efnd
                        INNER JOIN eg_firebase_notification_log AS efnl ON efnd.id = efnl.notification_id
                        WHERE efnd.origin_wl_id = $1 AND efnd.exam_id = $2 AND efnl.test_notification = FALSE AND efnl.date_created >= NOW() - INTERVAL '24 HOURS';
                        '''
                    send_count = await connection.fetchval(q, self.eg_hosttable_prefix, fetched_template["exam_id"])
                else:
                    q = '''
                        SELECT COUNT(efnl.id) AS sends 
                        FROM eg_firebase_notification_data AS efnd
                        INNER JOIN eg_firebase_notification_log AS efnl ON efnd.id = efnl.notification_id
                        WHERE efnd.origin_wl_id = $1 AND efnd.exam_id IS NULL AND efnl.test_notification = FALSE AND efnl.date_created >= NOW() - INTERVAL '24 HOURS';
                        '''
                    send_count = await connection.fetchval(q, self.eg_hosttable_prefix)

            priority = 'normal'

            if send_count < 5: # Setting priority high if send count of the topic is lower than 5 for last 24 hours for live notifications
                priority = 'high'

            if not fetched_template: # checking whether the passed notification template exists or not
                return self.write_api_response("", False, "Notification template not found")

            android_activity = fetched_template["activity_name"] # Fetching activity string from activity id for passing it to fcm notification builder.
            #########################################################################
            # for topics: hosttable_prefix and exam_id are used to differentiate client wise exam topics
            if test_notification:
                send_to = {
                    "mode" : "topic",
                    "value" : "eg_%s_firebase_testing_channel" % (self.eg_hosttable_prefix)
                }
            else:
                if fetched_template["exam_id"]:
                    # Sending notification to l2 exam channel
                    send_to = {
                        "mode" : "topic",
                        "value" : "eg_%s_L2_%s" % (self.eg_hosttable_prefix, fetched_template["exam_id"])
                    }
                else:
                    # Sending notification to general channel as exam_id is null signifying notification needs to be pushed to general channel
                    send_to = {
                        "mode" : "topic",
                        "value" : "eg_%s_general_channel" % (self.eg_hosttable_prefix)
                    }

            fcmManager = FCMManager()
            # Calling fcmManager's sendAndroidMessage function asynchronously to send Notification without blocking the main response thread
            IOLoop.current().run_in_executor(None, fcmManager.sendAndroidMessage, fetched_template["title"], fetched_template["content"], send_to, fetched_template["image_path"], priority, android_activity, fetched_template["activity_data"], fetched_template["extra_data"])
            # Logging the message template sent above
            if test_notification:
                q = 'INSERT INTO eg_firebase_notification_log (notification_id, origin_wl_id, user_id, test_notification) VALUES($1, $2, $3, TRUE);' # Query to log test notification
            else:
                q = 'INSERT INTO eg_firebase_notification_log (notification_id, origin_wl_id, user_id) VALUES($1, $2, $3);' # Query to log live notification

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    await connection.execute(q, template_id, self.eg_hosttable_prefix, self.current_user)
            return self.write_api_response("", True, "Notification queued")

        elif action == "remove_template":
            template_id = int(self.get_body_argument('template_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = 'DELETE FROM eg_firebase_notification_log WHERE notification_id = $1;' # Deleting logs of template first as it has foreign key reference of notification template id with it
                    await connection.execute(q, template_id)
                    q = 'DELETE FROM eg_firebase_notification_data WHERE ID = $1 RETURNING image_path, origin_wl_id;' # Deleting notification template data
                    deleted_notification = await connection.fetchrow(q, template_id)

            if deleted_notification and deleted_notification['image_path']:
                image_file_name = deleted_notification['image_path'].split("/")[-1]
                deleteImageFileUsingIdFilename('firebase_notification', deleted_notification['origin_wl_id'], image_file_name)
            return self.write_api_response(1)

        elif action == "save_pop_up_image":
            notification_image = self.request.files.get('file')
            if notification_image:
                filehandle = notification_image[0]
                notification_image_path = saveImageFileUsingFileHandle("firebase_notification", self.eg_hosttable_prefix, filehandle)
                self.settings['log'].info(" >> Saved new file at location: %s" %notification_image_path)
                fqdn_image_url = self.eg_hosttable_meta['fqdn'] + notification_image_path
                return self.write_api_response(fqdn_image_url)

        elif action == "save_template":
            L2_ID = int(self.get_body_argument('L2_id', 0))
            notification_title = self.get_body_argument('notification_title')
            notification_body = self.get_body_argument('notification_body')
            notification_image = self.request.files.get('notification_image')
            open_activity = int(self.get_body_argument('notification_activity'))
            activity_data = self.get_body_argument('notification_activity_data')
            notification_type = int(self.get_body_argument('notification_type'))
            android_popup_content = self.get_body_argument('notification_pop_content')
            analytics_code = self.get_body_argument('ga_code', '')
            general_channel = int(self.get_body_argument('general_channel', 0))
            android_popup_data = {}

            if len(android_popup_content.strip()) > 0:
                android_popup_data["updated_test_popup_html"] = urllib.parse.quote('<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>%s</body></html>' % android_popup_content)
            if len(analytics_code.strip()) > 0:
                android_popup_data["ga_analytics_code"] = analytics_code

            extra_data = escape.json_encode(android_popup_data)
            # Saving notification image file in correct location
            fqdn_image_url = ""

            if notification_image:
                filehandle = notification_image[0]
                notification_image_path = saveImageFileUsingFileHandle("firebase_notification", self.eg_hosttable_prefix, filehandle)
                self.settings['log'].info(" >> Saved new file at location: %s" %notification_image_path)
                fqdn_image_url = self.eg_hosttable_meta['fqdn'] + notification_image_path

            # Storing notification template in database
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if general_channel:
                        # If general channel is 1 making the L2_id NULL to signify that notification needs to be pushed to general channel
                        q = 'INSERT INTO eg_firebase_notification_data (title, content, image_path, activity_id, activity_data, extra_data, notification_type, origin_wl_id) VALUES($1, $2, $3, $4, $5, $6, $7, $8);'
                        await connection.execute(q, notification_title, notification_body, fqdn_image_url, open_activity, activity_data, extra_data, notification_type, self.eg_hosttable_prefix)
                    else:
                        q = 'INSERT INTO eg_firebase_notification_data (exam_id, title, content, image_path, activity_id, activity_data, extra_data, notification_type, origin_wl_id) VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9);'
                        await connection.execute(q, L2_ID, notification_title, notification_body, fqdn_image_url, open_activity, activity_data, extra_data, notification_type, self.eg_hosttable_prefix)

            return self.redirect("/wl_admin/firebase_notification/manage")


class TestSeriesPrintKit(BaseHandler):
    @userAccessByRole
    def get(self):
        return self.render('wl_admin/test_series_print_kit.html',  rdata=self.eg_hosttable_meta)


class SingleTestReport(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render('wl_admin/single_test_result.html',  rdata=self.eg_hosttable_meta)

        if action == 'get_global_ranking_preference':
            async with self.settings['pool'].acquire() as connection:
                # Check if global ranking is enabled
                q = '''
                    SELECT meta_value FROM eg_whitelabel_client_features
                    WHERE meta_key = $1 AND client_id = $2;
                    '''
                global_ranking_preference = await connection.fetchval(q, 'ft_allow_global_ranking', self.eg_hosttable_prefix)
                return self.write_api_response(global_ranking_preference)

    @userAccessByRole
    async def post(self):
        action = self.get_body_argument('action')

        if action == 'get_test_details':
            test_ids = escape.json_decode(self.get_body_argument('test_ids'))
            test_ids = list(map(int, test_ids))
            from_date = self.get_body_argument('from_date')
            to_date = self.get_body_argument('to_date')
            colleges_filter = self.get_body_argument('colleges_filter', None)
            if colleges_filter is not None:
                colleges_filter = escape.json_decode(colleges_filter)

            datetime_from = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
            datetime_to = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
            response_ds = await getTestsReportDetailsWithCollegeAssoc(self.settings['pool'], self.eg_hosttable_prefix, self.current_user, test_ids, datetime_from, datetime_to, report_download_assoc_with_college = colleges_filter)

            return self.write_api_response(response_ds)

        if action == "get_test_ids_between_date":
            from_date = self.get_body_argument('from_date')
            to_date = self.get_body_argument('to_date')
            get_college_names = self.get_body_argument('get_college_names', None)

            datetime_from = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
            datetime_to = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
            attempted_tests_ds = await getTestIdsBetweenDateWithCollegeAssoc(self.settings['pool'], self.eg_hosttable_prefix, self.current_user, datetime_from, datetime_to)
            if not attempted_tests_ds:
                return self.write_api_response("", False, "No test available between date")
            response_ds = {
                'attempted_tests_ds': attempted_tests_ds,
            }

            # If "get_college_names" is passed in query argument, only then we also college details which will later be used in college filter.
            # Currently its only client specific, that is why we are selectively querying based on the presence of query argument.
            if get_college_names:
                college_names = []
                test_ids = [_[0] for _ in attempted_tests_ds]
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT DISTINCT(EUM.meta_value) AS school_college_name
                        FROM eg_%s_users AS EU
                        INNER JOIN eg_%s_usermeta AS EUM ON EUM.user_id = EU.ID AND EUM.meta_key = 'school_college_name'
                        INNER JOIN eg_%s_user_report AS UR ON UR.user_id = EU.ID
                        WHERE UR.test_id = ANY($1::INT[]) AND UR.date_submitted BETWEEN $2 AND $3;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    db_result_college_names = await connection.fetch(q, test_ids, datetime_from, datetime_to)
                college_names = [db_row['school_college_name'] for db_row in db_result_college_names]
                response_ds['college_names'] = college_names

            return self.write_api_response(response_ds)
        
        if action == 'insert_global_ranking_preference':
            status = int(self.get_body_argument('status'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if status:
                        q = '''
                            INSERT INTO eg_whitelabel_client_features
                            (meta_key, meta_value, client_id)
                            VALUES ($1, $2, $3);
                            '''
                        await connection.execute(q, 'ft_allow_global_ranking', '1', self.eg_hosttable_prefix)
                        return self.write_api_response(1)
                    else:
                        q = '''
                            DELETE FROM eg_whitelabel_client_features
                            WHERE meta_key = $1 AND client_id = $2;
                            '''
                        await connection.execute(q, 'ft_allow_global_ranking', self.eg_hosttable_prefix)
                        return self.write_api_response(1)

class DiscountCoupons(BaseHandler):
    def initialize(self):
        # Based on this contant, the value of "min_cart_value" value will be calculated. Currently its random guessed, and can be un-optimal
        self.min_price_constant = 99
        # The coupon group which lists the packages on which the current coupon will be applicalble
        # '1008' is a special coupon group that represents all packages
        self.all_packages_coupon_group = '1008'

    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/coupons/discount_coupons.html", rdata=self.eg_hosttable_meta)

        elif action == 'existing_discount_coupons':
            page_id = int(self.get_argument('page'))
            max_rows_per_page = 10
            offset = (page_id - 1) * 10
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT coupon_code, min_cart_value::FLOAT, percent_discount::FLOAT, activation_count::INTEGER, date_created::TEXT, COUNT(1) OVER() AS total_count
                    FROM eg_%s_coupons WHERE coupon_type=1 
                    ORDER BY date_created DESC
                    LIMIT $1 OFFSET $2;
                    ''' % (self.eg_hosttable_prefix)
                results = await connection.fetch(q, max_rows_per_page, offset)
            resposne_ds = list(map(lambda x: dict(x), results))
            return self.write_api_response(resposne_ds)

        elif action == 'get_min_price_constant':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                allow_no_min_value_discount = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_no_min_value_discount')
            if allow_no_min_value_discount:
                return self.write_api_response(0)
            return self.write_api_response(self.min_price_constant)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action', None)

        if action == 'create_coupon':
            coupon_code = await self.sanitize_input(self.get_body_argument('coupon_code'))
            percent_discount = float(self.get_body_argument('percent_discount'))
            alloted_user_mail = self.get_body_argument('alloted_user_mail', None)
            
            if len(coupon_code) > 12:
                return self.write_api_response("", False, "Maximum Coupon Code length should be 12.")
            
            coupon_code = coupon_code.lower()           # In the database all codes are checked in lowercase. Hence its important to normalize it to the known convention  
            coupon_type = 1
            coupon_price = 0                            # Price paid to get this coupon. Irrelevant.
            total_issueable = 4000                      # Can be used this many times
            max_discount = 0                            # 0 implies not applicable
            per_user_count = 1                          # How many times a single user can use it
            expiry_date = "31/Dec/2026 11:59:59 PM"     # This is a random date from future. Ideally it is to be moved to front-end and must be choose by client. Currently its kept here to keep things simple.

            expiry_date = datetime.strptime(expiry_date, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))

            async with self.settings['pool'].acquire() as connection:
                # Check if discount coupons is independent of minimum cart value
                q = "SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                allow_no_min_value_discount = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_no_min_value_discount')
                if allow_no_min_value_discount:
                    min_cart_value = int(self.get_body_argument('min_cart_value'))
                else:
                    min_cart_value = round((self.min_price_constant * 100) / (100 - percent_discount), 2)
                
                # Check if given coupon code is unique, otherwise constraint error will make the query fail
                q = "SELECT COUNT(1) FROM eg_%s_coupons WHERE coupon_code=$1;" % self.eg_hosttable_prefix
                coupon_code_count = await connection.fetchval(q, coupon_code)
                if coupon_code_count > 0:
                    return self.write_api_response("", False, "Please use a different coupon code. A coupon already exists with this code.")
                
                # Get coupon group id (ID) from coupon group code (group_code)
                q = "SELECT ID FROM eg_coupon_groups WHERE group_code=$1;"
                coupongroup_id = await connection.fetchval(q, self.all_packages_coupon_group)
                
                # Get batch_id which is length of table eg_coupons+1
                q = "SELECT COUNT(1) FROM eg_%s_coupons" % self.eg_hosttable_prefix
                coupon_table_length = await connection.fetchval(q)
                batch_id = coupon_table_length + 1

                if not coupongroup_id:
                    return self.write_api_response("", False, "All package coupon group missing in database")
                
                alloted_user_id = None
                if alloted_user_mail:
                    # Get Owner User ID from 'alloted_user_mail'
                    q = '''
                        SELECT ID
                        FROM eg_%s_users
                        WHERE user_email = $1;
                    ''' % self.eg_hosttable_prefix
                    alloted_user_id = await connection.fetchval(q, alloted_user_mail)

                    if not alloted_user_id:
                        return self.write_api_response("", False, "Please use a different Email as we couldn't find a user with that mail.")
    
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_%s_coupons (coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, per_user_count, percent_discount, EXPIRY_DATE, batch_id, alloted_user_id)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);
                        ''' % self.eg_hosttable_prefix
                    await connection.execute(q, coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, per_user_count, percent_discount, expiry_date, batch_id, alloted_user_id)
            return self.write_api_response(1)

        elif action == 'delete_coupon':
            coupon_code = await self.sanitize_input(self.get_body_argument('coupon_code'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # As a security check, make sure that its only type 1 coupon before deleting
                    q = "SELECT ID FROM eg_%s_coupons WHERE coupon_code=$1 AND coupon_type=1;" % self.eg_hosttable_prefix
                    coupon_id = await connection.fetchval(q, coupon_code)
                    if not coupon_id:
                        return self.write_api_response("", False, "Invalid coupon code")
                    # Remove any coupon refernce from transaction table
                    q = "UPDATE eg_%s_payment_temp_session SET coupon_id=NULL WHERE coupon_id=$1;" % self.eg_hosttable_prefix
                    await connection.execute(q, coupon_id)
                    q = "UPDATE eg_%s_payment_transactions SET coupon_id=NULL WHERE coupon_id=$1;" % self.eg_hosttable_prefix
                    await connection.execute(q, coupon_id)
                    # Delete the coupon
                    q = "DELETE FROM eg_%s_coupons WHERE ID=$1;" % self.eg_hosttable_prefix
                    await connection.execute(q, coupon_id)
            return self.write_api_response(1)

class L2ExamSummary(BaseHandler):
    '''
    Show L2 exam summary for the specific l2_id. The data will be rendered only to the priviledge domain only, no other client should have the priviledge to get such data.
    '''
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/analytics/l2_exam_summary.html", rdata=self.eg_hosttable_meta)

        if action == 'get_l2_exams':
            # Get all l2 exams which matching with the word "exam_name"
            exam_name = self.get_argument('exam_name')
            exam_name = '%'+exam_name+'%'
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L2.ID AS l2_id, L2.exam_name AS l2_name
                    FROM eg_exams AS L2
                    INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = L2.ID
                    WHERE L2.level=2 AND L2.exam_name ILIKE $1
                    ORDER BY L2.exam_name;
                    ''' % (self.eg_hosttable_prefix)
                res = await connection.fetch(q, exam_name)
            response_ds = [(_['l2_id'], _['l2_name']) for _ in res]
            return self.write_api_response(response_ds)

        ############################# Freshdesk Ticket Details ################################
        if action == 'get_fdesk_data':
            if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                raise HTTPError(403, "Not priviledged domain authenticated")
                
            l2_id = int(self.get_argument('l2_id'))
            page = int(self.get_argument('page', 1))
            max_rows_per_page = 20
            offset = (page - 1) * max_rows_per_page
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EFTI.freshdesk_ticket_id as f_id, EFTI.date_created::TEXT as date_created, EFQET.question_error_type as question_error_type ,COUNT(1) OVER() AS total_row_count
                    FROM eg_freshdesk_ticket_insight AS EFTI
                    INNER JOIN eg_freshdesk_l5_question_error_types  AS EFQET ON EFTI.l5_question_error_type_id=EFQET.ID
                    INNER JOIN eg_tests AS L5 ON L5.ID=EFTI.l5_id
                    INNER JOIN eg_sections AS L4 ON L4.ID=L5.section_id
                    INNER JOIN eg_exams AS L2 ON L2.ID=L4.exam_id
                    WHERE L2.ID=$1 AND EFTI.freshdesk_ticket_status=2
                    ORDER BY date_created DESC LIMIT $2 OFFSET $3;
                    '''
                res = await connection.fetch(q, l2_id, max_rows_per_page, offset)
            response_ds = {
                'max_rows_per_page': max_rows_per_page,
                'count': res[0]['total_row_count'] if res else 0,
                'data': [[_['f_id'], _['date_created'], _['question_error_type']] for _ in res]
            }
            return self.write_api_response(response_ds)

        if action == 'get_l2_exam_data':
            '''
            Get data for exam summary whose id is "l2_id" for a certian period of time passed in query argument
            Following are the format of incoming argument
                • from_date : If not passed its considered to be time of data recorded
                • to_date   : If not passed its considered to be time of latest data recorded
                • l2_id     : Always present, ID for the exam for which data is needed.
            '''
            if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                raise HTTPError(403, "Not priviledged domain authenticated")

            response_ds = {
                'test_count': 0,
                'user_count': 0,
                'total_earnings': 0,
                'transaction_count': 0,
                'users_attempted_free_tests': 0,
                'total_installs': None,
                'total_uninstalls': None,
                'app_store_rating': None,
                'app_version_no':None,
                'average_test_rating':0,
                'open_freshdesk_tickets': 0,
                'freshdesk_ticket_details':0,
                'app_rating_graph':0,
                'total_app_crash': None,
                'user_rating': None,
                'ticket_status': None,
                'language_breakdown':None,
                'revenue_data':None,
                'exam_date':None,
                'qc_completd': 0,
                'qc_last_updated': None
            }
            from_date = self.get_argument('from_date')
            to_date = self.get_argument('to_date')
            l2_id = int(self.get_argument('l2_id'))

            async with self.settings['pool'].acquire() as connection:
                ###################################### Exam Date #######################################

                q = '''
                    SELECT DATE(EEC.date_start at time zone '-05:30')::TEXT AS date_start , DATE(EEC.date_end at time zone '-05:30' ) ::TEXT AS date_end, EEC.tentative_date as tentative_date
                    FROM eg_exams_calendar AS EEC
                    WHERE EEC.l2_id=$1 AND EEC.event_type=4
                    ORDER BY date_start
                    LIMIT 1
                    '''
                res = await connection.fetch(q, l2_id)
                response_ds['exam_date']=[(_['date_start'], _['date_end'], _['tentative_date']) for _ in res]

                ############################## App Version( Card Data )#################################
                q = '''
                    SELECT MAX(version_number) AS rec_version_no
                    FROM  eg_android_app_package_versions AS APPV
                    INNER JOIN eg_android_app_packages AS APP ON APP.ID=APPV.app_package_id
                    WHERE APP.l2_id=$1;
                    '''
                response_ds['app_version_no']=await connection.fetchval(q, l2_id)
                ############################ Total Average Test Rating ###############################
                q = '''
                    SELECT  AVG(EALER.user_rating)::FLOAT AS avg_rating
                    FROM eg_analytics_l2_exam_rating AS EALER
                    WHERE EALER.l2_id=$1;
                    '''
                response_ds['average_test_rating'] = await connection.fetchval(q, l2_id)

                ######################################################################################
                
                # Get number of tests
                q = '''
                    SELECT COUNT(1) AS test_count, SUM(ETM.qc_completed)::INTEGER as qc_completed
                    FROM eg_tests AS L5
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=L5.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID=L5.section_id
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID=L4.ID
                    INNER JOIN eg_exams AS L2 ON L2.ID=L4.exam_id
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID=L2.ID
                    WHERE L2.ID=$1 AND ETM.origin_wl_id=$2 AND ETM.visibility=9;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetchrow(q, l2_id, self.eg_hosttable_prefix)
                response_ds['test_count'] = res['test_count']
                response_ds['qc_completd'] = res['qc_completed']

                ###############################################
                # Get last updated date of QC
                q = 'SELECT MAX(date_created)::TEXT AS qc_last_updated_date FROM eg_cron_services_log WHERE cron_id=$1;'
                qc_last_updated_date = await connection.fetchval(q, 1)       # QC cron id is 1
                response_ds['qc_last_updated'] = qc_last_updated_date

                ###############################################
                # Get number of user
                q = '''
                    SELECT COUNT(1) AS user_count
                    FROM eg_%s_users AS EU
                    INNER JOIN eg_android_app_package_versions AS APPV ON APPV.ID=EU.android_app_package_version_id
                    INNER JOIN eg_android_app_packages AS APP ON APP.ID=APPV.app_package_id
                    WHERE APP.l2_id=$1;
                    ''' % self.eg_hosttable_prefix
                response_ds['user_count'] = await connection.fetchval(q, l2_id)

                ###############################################
                # Get count of open freshdesk tickets
                q = '''
                    SELECT COUNT(1) AS total_open_ticket
                    FROM eg_freshdesk_ticket_insight AS EFTI
                    INNER JOIN eg_tests AS L5 ON L5.ID=EFTI.l5_id
                    INNER JOIN eg_sections AS L4 ON L4.ID=L5.section_id
                    INNER JOIN eg_exams AS L2 ON L2.ID=L4.exam_id
                    WHERE L2.ID=$1 AND EFTI.freshdesk_ticket_status=2;
                    '''
                response_ds['open_freshdesk_tickets'] = await connection.fetchval(q, l2_id)

                ###############################################
                # Get total app installs & total app uninstalls
                q = '''
                    SELECT SUM(APPI.daily_user_installs)::INTEGER AS total_installs, SUM(APPI.uninstall_events)::INTEGER AS total_uninstalls
                    FROM eg_analytics_android_app_installs AS APPI
                    INNER JOIN eg_android_app_packages AS APP ON APP.ID=APPI.app_package_id
                    WHERE APP.l2_id=$1;
                    '''
                res = await connection.fetchrow(q, l2_id)
                response_ds['total_installs'] = res['total_installs']
                response_ds['total_uninstalls'] = res['total_uninstalls']

                ###############################################
                # Get total app crash
                q = '''
                    SELECT SUM(daily_crash_count)::INTEGER AS total_app_crash
                    FROM eg_analytics_android_app_crashes AS APPC
                    INNER JOIN eg_android_app_packages AS APP ON APP.ID=APPC.app_package_id
                    WHERE APP.l2_id=$1; 
                '''
                response_ds['total_app_crash'] = await connection.fetchval(q, l2_id)

                ###############################################
                # Get android app average rating
                q = '''
                    SELECT APPR.total_average_rating::FLOAT
                    FROM eg_analytics_android_app_rating AS APPR
                    INNER JOIN eg_android_app_packages AS APP ON APP.ID=APPR.app_package_id
                    WHERE APP.l2_id=$1
                    ORDER BY date_created DESC LIMIT 1;
                    '''
                response_ds['app_store_rating'] = await connection.fetchval(q, l2_id)

                ###############################################
                # Get total payment transaction
                q = '''
                    SELECT COUNT(1) AS transaction_count, SUM(amount)::FLOAT AS total_earnings
                    FROM eg_%s_payment_transactions AS PT
                    INNER JOIN eg_android_app_package_versions AS APPV ON APPV.ID=PT.android_app_package_version_id
                    INNER JOIN eg_android_app_packages AS APP ON APP.ID=APPV.app_package_id
                    WHERE APP.l2_id=$1;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, l2_id)
                response_ds['total_earnings'] = res['total_earnings'] if res['total_earnings'] is not None else 0
                response_ds['transaction_count'] = res['transaction_count']

                ###############################################
                # Get total free tests
                q = '''
                    SELECT COUNT(DISTINCT ER.user_id) AS total_users
                    FROM eg_%s_ranker AS ER
                    INNER JOIN eg_%s_users AS EU ON EU.ID=ER.user_id
                    INNER JOIN eg_tests AS L5 ON L5.ID=ER.test_id
                    INNER JOIN eg_sections AS L4 ON L4.ID=L5.section_id
                    INNER JOIN eg_exams AS L2 ON L2.ID=L4.exam_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=L5.ID
                    WHERE L2.ID=$1 AND ETM.test_free=true;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                response_ds['users_attempted_free_tests'] = await connection.fetchval(q, l2_id)

                ###############################################
                #Get Language Table Data 
                q = '''
                    SELECT L3.ID as id, L3.section_name as section_name, MAX(ETM.lang_supported) AS lang_supported, COUNT(1) AS test_count, SUM(ETM.qc_completed)::INTEGER AS qc_completed
                    FROM eg_tests AS L5
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=L5.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID=L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID=L3.exam_id
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID=L3.ID
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID=L2.ID
                    WHERE L2.ID=$1 AND ETM.origin_wl_id=$2 AND ETM.visibility=9
                    GROUP BY L3.ID, LL4.popularity
                    ORDER BY LL4.popularity;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                results = await connection.fetch(q, l2_id, self.eg_hosttable_prefix)
                        
                response_ds['language_breakdown'] = [[res['id'], res['section_name'], res['lang_supported'], res['test_count'], res['qc_completed']] for res in results]
                
                optional_q, optional_q_args = [], []
                # CASE: Date
                if from_date:
                    q = 'EALER.date_created >= $%s' % str(len(optional_q)+2)
                    from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                    optional_q.append(q); optional_q_args.append(from_date)
                if to_date:
                    q = 'EALER.date_created <= $%s' % str(len(optional_q)+2)
                    to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                    optional_q.append(q); optional_q_args.append(to_date)
                # Merge the cases
                optional_q = ' AND '.join(optional_q)
                mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
                ###################################################

                # Get rating given by user
                q = "SELECT last_update_date::TEXT FROM eg_analytics_l2_exam_rating ORDER BY ID DESC LIMIT 1;"
                last_update_date = await connection.fetchval(q)
                q = '''
                    SELECT MIN(EALER.date_created) AS from_date, MAX(EALER.date_created) AS to_date
                    FROM eg_analytics_l2_exam_rating AS EALER
                    WHERE l2_id=$1 %s;
                    ''' % mod_optional_q
                result_daterange = await connection.fetchrow(q, l2_id, *optional_q_args)

                if result_daterange['from_date'] and result_daterange['to_date']:
                    # Get date unit
                    date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])
                    q = '''
                        SELECT DATE_TRUNC('%s', EALER.date_created at time zone '-05:30')::TEXT AS truncated_date, AVG(EALER.user_rating)::FLOAT AS avg_rating, SUM(EALER.user_count) AS total_user
                        FROM eg_analytics_l2_exam_rating AS EALER
                        WHERE EALER.date_created BETWEEN $1 AND $2 AND EALER.l2_id=$3
                        GROUP BY truncated_date
                        ORDER BY truncated_date;
                        ''' % date_unit
                    result_dataset = await connection.fetch(q, result_daterange['from_date'], result_daterange['to_date'], l2_id)
                    result_dataset= [(_['truncated_date'], _['avg_rating'], _['total_user']) for _ in result_dataset]
                else:
                    date_unit, result_dataset = None, []

                response_ds['user_rating'] = {
                    'data': result_dataset,
                    'date_unit': date_unit,
                    'last_update_date': last_update_date
                }

                ##################################################

                #App Rating Graph Data 
                optional_q, optional_q_args = [], []
                # CASE: Date
                if from_date:
                    q = 'AAAR.date_created >= $%s' % str(len(optional_q)+2)
                    optional_q.append(q); optional_q_args.append(from_date)
                if to_date:
                    q = 'AAAR.date_created <= $%s' % str(len(optional_q)+2)
                    optional_q.append(q); optional_q_args.append(to_date)
                # Merge the cases
                optional_q = ' AND '.join(optional_q)
                mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
                
                ###################################################
                # Get App Store Rating Graph

                q = "SELECT AAAR.last_update_date::TEXT FROM eg_analytics_android_app_rating AS AAAR ORDER BY ID DESC LIMIT 1;"
                last_update_date = await connection.fetchval(q)
                q = '''
                    SELECT MIN(AAAR.date_created) AS from_date, MAX(AAAR.date_created) AS to_date
                    FROM eg_analytics_android_app_rating AS AAAR
                    INNER JOIN eg_android_app_packages AS APP ON APP.ID=AAAR.app_package_id
                    WHERE APP.l2_id=$1
                    %s
                    '''% mod_optional_q
                result_daterange = await connection.fetchrow(q, l2_id, *optional_q_args)
                if result_daterange['from_date'] and result_daterange['to_date']:
                    # Get date unit
                    date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])
                    # Get App Rating  Data
                    q = '''
                        SELECT DATE_TRUNC('%s',AAAR.date_created  at time zone '-05:30')::TEXT AS trunc_date_created, AVG(daily_average_rating)::FLOAT  AS avg_app_rating
                        FROM eg_analytics_android_app_rating AS AAAR
                        INNER JOIN eg_android_app_packages AS AAP ON AAP.ID=AAAR.app_package_id
                        WHERE AAP.l2_id=$1 AND daily_average_rating is not NULL
                        %s
                        GROUP BY trunc_date_created
                        ORDER BY trunc_date_created
                        '''% (date_unit, mod_optional_q)
                    result_dataset = await connection.fetch(q, l2_id, *optional_q_args)
                    result_dataset = [(_['trunc_date_created'], _['avg_app_rating']) for _ in result_dataset]
                else:
                    date_unit, result_dataset = None, []

                response_ds['app_rating_graph'] = {
                    'data': result_dataset,
                    'date_unit': date_unit,
                    'last_update_date': last_update_date
                }
                
                ###################################################
                optional_q, optional_q_args = [], []
                # CASE: Date
                if from_date:
                    q = 'EAFTS.last_update_date >= $%s' % str(len(optional_q)+2)
                    optional_q.append(q); optional_q_args.append(from_date)
                if to_date:
                    q = 'EAFTS.last_update_date <= $%s' % str(len(optional_q)+2)
                    optional_q.append(q); optional_q_args.append(to_date)
                # Merge the cases
                optional_q = ' AND '.join(optional_q)
                mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
                ###################################################
                # Get Freshdesk ticket status data
                q = "SELECT last_update_date::TEXT FROM eg_analytics_freshdesk_ticket_status ORDER BY ID DESC LIMIT 1;"
                last_update_date = await connection.fetchval(q)
                q = '''
                    SELECT MIN(EAFTS.last_update_date) AS from_date, MAX(EAFTS.last_update_date) AS to_date
                    FROM eg_analytics_freshdesk_ticket_status AS EAFTS
                    INNER JOIN eg_freshdesk_ticket_insight AS EFTI ON EFTI.freshdesk_ticket_id=EAFTS.freshdesk_ticket_id
                    INNER JOIN eg_tests AS L5 ON L5.ID=EFTI.l5_id
                    INNER JOIN eg_sections AS L4 ON L4.ID=L5.section_id
                    INNER JOIN eg_exams AS L2 ON L2.ID=L4.exam_id
                    WHERE L2.ID=$1 %s;
                    ''' % mod_optional_q
                result_daterange = await connection.fetchrow(q, l2_id, *optional_q_args)

                if result_daterange['from_date'] and result_daterange['to_date']:
                    # Get date unit
                    date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])
                    # Get freshdesk ticket data
                    q = '''
                        SELECT DATE_TRUNC('%s', EAFTS.last_update_date at time zone '-05:30')::TEXT AS truncated_date, SUM(open) AS total_open,
                            SUM(closed) AS total_closed, SUM(pending) AS total_pending, SUM(resolved) AS total_resolved
                        FROM eg_analytics_freshdesk_ticket_status AS EAFTS
                        INNER JOIN eg_freshdesk_ticket_insight AS EFTI ON EFTI.freshdesk_ticket_id=EAFTS.freshdesk_ticket_id
                        INNER JOIN eg_tests AS L5 ON L5.ID=EFTI.l5_id
                        INNER JOIN eg_sections AS L4 ON L4.ID=L5.section_id
                        INNER JOIN eg_exams AS L2 ON L2.ID=L4.exam_id
                        WHERE L2.ID=$1 %s
                        GROUP BY truncated_date
                        ORDER BY truncated_date;
                        ''' % (date_unit, mod_optional_q)
                    result_dataset = await connection.fetch(q, l2_id, *optional_q_args)
                    result_dataset = [(_['truncated_date'], _['total_open'], _['total_closed'], _['total_pending'], _['total_resolved']) for _ in result_dataset]
                else:
                    date_unit, result_dataset = None, []

                response_ds['ticket_status'] = {
                    'data': result_dataset,
                    'date_unit': date_unit,
                    'last_update_date': last_update_date
                }
                
                ###################################################
                optional_q, optional_q_args = [], []
                #Get Revenue Data
                # CASE: Date
                q = '''SELECT date_created::TEXT FROM eg_%s_payment_transactions ORDER BY ID DESC LIMIT 1;'''% (self.eg_hosttable_prefix)
                last_update_date = await connection.fetchval(q)
                if from_date:
                    q = 'PT.date_created >= $%s' % str(len(optional_q)+2)
                    optional_q.append(q); optional_q_args.append(from_date)
                if to_date:
                    q = 'PT.date_created <= $%s' % str(len(optional_q)+2)
                    optional_q.append(q); optional_q_args.append(to_date)
                optional_q = ' AND '.join(optional_q)
                mod_optional_q = " AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
                ##################################################
                # Get from_date and to_date from the server and aggregate data according to date_unit
                # which is calculated from days_gap between from_date and to_date
                q = '''
                    SELECT MIN(PT.date_created) as from_date, MAX(PT.date_created) AS to_date
                    FROM eg_%s_payment_transactions AS PT
                    INNER JOIN eg_android_app_package_versions AS AAPV ON AAPV.ID=PT.android_app_package_version_id
                    INNER JOIN eg_android_app_packages AS AAP ON AAP.ID=AAPV.app_package_id
                    WHERE AAP.l2_id=$1
                    %s
                    ''' % (self.eg_hosttable_prefix, mod_optional_q)
                results = await connection.fetchrow(q,l2_id,*optional_q_args)

                if results['from_date'] and results['to_date']:
                    # Get payment data in required timeframe
                    date_unit = getDateUnitUsingDaysgap(None, [results['from_date'], results['to_date']])
                    q = '''
                        SELECT date_trunc('%s', PT.date_created at time zone '-05:30')::TEXT AS truncated_date, SUM(PT.amount)::FLOAT AS amount, COUNT(1) AS count
                        FROM eg_%s_payment_transactions AS PT
                        INNER JOIN  eg_android_app_package_versions AS AAPV ON AAPV.ID=PT.android_app_package_version_id
                        INNER JOIN eg_android_app_packages AS AAP ON AAP.ID=AAPV.app_package_id
                        WHERE AAP.l2_id=$1
                        %s
                        GROUP BY truncated_date ORDER BY truncated_date;
                        ''' % (date_unit, self.eg_hosttable_prefix, mod_optional_q)
                    results = await connection.fetch(q,l2_id, *optional_q_args)
                    result_dataset = [(res['truncated_date'], res['amount'], res['count']) for res in results]
                else:
                    date_unit, result_dataset = None, []
                
                response_ds['revenue_data']={
                    'data': result_dataset,
                    'date_unit': date_unit,
                    'last_update_date': last_update_date
                }
                
            return self.write_api_response(response_ds)

        if action == 'get_user_reviews':
            l2_id = int(self.get_argument('l2_id'))
            page = int(self.get_argument('page'))
            from_date = self.get_argument('from_date', None)
            to_date = self.get_argument('to_date', None)
            
            optional_q, optional_q_args = list(), list()
            start_idx_optional_arguments = 4
            if from_date:
                q = 'UR.date_submitted >= $%s' % str(len(optional_q) + start_idx_optional_arguments)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'UR.date_submitted <= $%s' % str(len(optional_q) + start_idx_optional_arguments)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""
            max_rows_per_page = 10
            offset = (page - 1) * 10

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EU.user_name, L3.section_name AS l3_name, L4.section_name AS l4_name, COALESCE(LL5.test_name, L5.test_name) AS test_name, UR.test_comment, UR.date_submitted::TEXT, COUNT(1) OVER() AS total_row_count, UR.test_difficulty::INT, UR.test_rating::INT
                    FROM eg_%s_user_report AS UR
                    INNER JOIN eg_%s_users AS EU ON EU.ID = UR.user_id
                    INNER JOIN eg_tests AS L5 ON L5.ID = UR.test_id
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    WHERE L2.ID = $1 AND UR.test_comment IS NOT NULL %s
                    ORDER BY UR.ID DESC LIMIT $2 OFFSET $3;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q)
                res = await connection.fetch(q, l2_id, max_rows_per_page, offset, *optional_q_args)

            response_ds = {
                'max_rows_per_page': max_rows_per_page,
                'count': res[0]['total_row_count'] if res else 0,
                'data': [(_['user_name'], _['test_comment'], _['date_submitted'], _['l3_name'],_['l4_name'], _['test_name'], _['test_difficulty'], _['test_rating']) for _ in res]
            }
            
            return self.write_api_response(response_ds)

class FreeTestUserDetails(BaseHandler):
    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("wl_admin/analytics/free_test_user_details.html", rdata=self.eg_hosttable_meta)

        if action == 'get_user_details':
            from_date = self.get_argument('from_date')
            to_date = self.get_argument('to_date')
            exam_name = self.get_argument('exam_name')
            page = int(self.get_argument('page'))
            offset = (page - 1) * 50

            ###################################################
            optional_q = []
            optional_q_args = []
            # CASE: Date
            if from_date:
                q = 'UR.date_submitted >= $%s' % str(len(optional_q)+2)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'UR.date_submitted <= $%s' % str(len(optional_q)+2)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EU.ID, EU.user_name, EU.user_phone, EU.user_email, EU.date_created::TEXT, COUNT(1) AS total_free_test_count, COUNT(1) OVER() AS total_row_count
                    FROM eg_%s_ranker AS UR
                    INNER JOIN eg_%s_users AS EU ON EU.ID=UR.user_id
                    INNER JOIN eg_tests AS L5 ON L5.ID=UR.test_id
                    INNER JOIN eg_sections AS L4 ON L4.ID=L5.section_id
                    INNER JOIN eg_exams AS L2 ON L2.ID=L4.exam_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=L5.ID
                    LEFT JOIN (
                        SELECT user_id, COUNT(1) AS pack_count
                        FROM eg_%s_payment_transactions
                        GROUP BY user_id
                    ) AS purchases ON purchases.user_id = EU.ID
                    WHERE L2.exam_name=$1 AND ETM.test_free=true AND purchases.pack_count IS NULL %s
                    GROUP BY EU.ID
                    ORDER BY EU.ID DESC LIMIT %s OFFSET %s;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q, 50, offset)

                res = await connection.fetch(q, exam_name, *optional_q_args)
                count = res[0]['total_row_count'] if res else 0
            response_ds = dict()
            response_ds['paged_results'] = [(_['user_name'], _['user_phone'], _['user_email'], _['date_created'], _['total_free_test_count'], _['id']) for _ in res]
            response_ds['count'] = count
            self.write_api_response(response_ds)
            
            
class Support(BaseHandler):
    @userAccessByRole
    async def get(self):
        return self.render('wl_admin/support.html', rdata=self.eg_hosttable_meta)

    @userAccessByRole
    async def post(self):
        action = self.get_argument('action')
        
        if action == "submit_ticket":
            data = escape.json_decode(self.request.body)
            comment = data['message']
            comment += '<br /><br /><a href="http://testseries.edugorilla.com/admin/freshdesk_get_client_details?client_id=%s">Open Client Details</a>' % (self.eg_hosttable_meta['id'])
            url = os.getenv('FRESHDESK_URL')+ "/api/v2/tickets"
            headers = {'Content-Type':'application/json'}
            
            freshdesk_ticket_id = None
            freshdesk_ticket_status = 2
            freshdesk_ticket_source = None
            freshdesk_ticket_type ='WL Client Query'
            freshdesk_ticket_type_id = None
            
            ticket = {
                'subject': data['subject'],
                'description' : comment,
                'email': self.eg_hosttable_meta['contact_email'],
                'type': freshdesk_ticket_type,
                'priority': 4,
                'status': freshdesk_ticket_status
            }
            

            async with aiohttp.ClientSession() as session:
                res = await session.post(url, auth = aiohttp.helpers.BasicAuth(os.getenv('FRESHDESK_API_KEY'), 'x'), headers = headers, data = escape.json_encode(ticket))
                response_data = await res.json()
                if res.status == 201:
                    freshdesk_ticket_id = response_data['id']
                    freshdesk_ticket_source = response_data['source']
                    
            if freshdesk_ticket_id:
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = 'SELECT id FROM eg_freshdesk_ticket_types WHERE ticket_type=$1;'
                        freshdesk_ticket_type_id = await connection.fetchval(q, freshdesk_ticket_type)
                        
                        if not freshdesk_ticket_type_id:
                            q = 'INSERT INTO eg_freshdesk_ticket_types (ticket_type) VALUES ($1) RETURNING ID;'
                            freshdesk_ticket_type_id = await connection.fetchval(q, freshdesk_ticket_type)
                                    
                        q = '''
                            INSERT INTO eg_freshdesk_ticket_insight
                            (freshdesk_ticket_id, freshdesk_ticket_type_id, freshdesk_ticket_source, freshdesk_ticket_status,last_update_date)
                            VALUES ($1, $2, $3, $4, $5);
                            '''
                        await connection.execute(q, freshdesk_ticket_id, freshdesk_ticket_type_id, freshdesk_ticket_source, freshdesk_ticket_status, datetime.utcnow().replace(tzinfo=timezone.utc))
                return self.write_api_response(1)
            else:
                return self.write_api_response("", False, "Failed to submit your issue!")
        else:
            return self.write_api_response("", False, "Invalid request!")


class LiveClasses(BaseHandler):
    async def checkIfLiveClassEnabled(self):
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT COUNT(1)
                FROM eg_whitelabel_client_features
                WHERE client_id = $1 AND meta_key = $2;
                '''
            feature_key_count = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_live_classes')
        return feature_key_count == 1

    @userAccessByRole
    async def get(self):
        if not (await self.checkIfLiveClassEnabled()):
            return self.write_api_response("", False, "Access Denied: Feature not enabled")

        # If the request came from the WebView then the Webpage needs to be rendered differently.
        # Currently for such cases we are hiding the header, footer and sidebar.
        sso_webview_device = self.request.headers.get('X-Device-WebView-Identifier', None)
        if sso_webview_device is None:
            sso_webview_device = self.get_argument('x_device_webview_identifier', None)
        if sso_webview_device is not None:
            r_data = {**self.eg_hosttable_meta, **{'hide_header_footer_sidebar': True, 'android_webview': True}}
        else:
            r_data = self.eg_hosttable_meta
        return self.render('wl_admin/live_classes_home.html',  rdata=r_data)

    @userAccessByRole
    async def post(self):
        def getSignature(api_key, api_secret, meeting_id, role):
            payload = {
                'sdkKey': api_key,
                'appKey': api_key,
                'mn': meeting_id,
                'role': role,
                "iat": round(datetime.utcnow().timestamp()),
                "exp": round(datetime.utcnow().timestamp()) + 24*60*60
            }
            return jwt.encode(payload, api_secret, algorithm='HS256').decode(encoding="utf-8")

        async def assaignZoomAccountToScheduleAndGetMeetingDetails(schedule_id, course_id, lecture_name=None, recording_enabled=None, recording_type=None):
            '''
            • The function's main idea is to  assaign zoom account to an existing schedule and return meeting details in a fixed format.
              While assigning a zoom account it does below checks:
                1. Check if live class feature is enabled
                2. Check if the quota is available to schedule a new meeting

            • When the argument "schedule_id" is None, then a new schedule is created in table "eg_zoom_scheduled_live_classes" based on the values passed in other arguments "lecture_name" and "recording_enabled".
              In other cases, when "schedule_id" is not None, then we dont need any other data to be passed to this function. This design is inherent to the function.

            • In some case, when "schedule_id" is not None, and zoom account has already been assaigned then we directly return meeting details.

            • Function's return is a tuple of following form: (status, error_msg, meeting_details)
              Their datatypes are mentined below:
                • status: Boolean,
                • error_msg: String
                • meeting_details: {
                    'schedule_id': Integer,                         # We are considering to add this for cases when originally it was "None" and a new schedule got created in this function
                    'meeting_id': String,
                    'password': String,
                    'host_email': String,
                    'start_url': String,
                    'recording_enabled': True / None,
                    'recording_type': 1/2 or None,
                    'lecture_name': String,
                    'zoom_account_email': String,
                    'zoom_account_password': String,
                    'zoom_sdk_client_id': String,
                    'zoom_sdk_client_secret': String
                 }
              When "status" is false, then "meeting_details" becomes "None", and an accurate meesage is present in "error_msg" describing the issue.
              And when "status" is true, then "error_msg" is None.
            '''
            async with self.settings['pool'].acquire() as connection:
                # Return immediately if zoom account is already assaigned to the schedule.
                # This can happen, when host might have exited the session by mistake and now trying to log back into it.
                if schedule_id is not None:
                    # Checking if live class started only 10 min before scheduled time.
                    q = '''
                        SELECT meeting_scheduled_date - INTERVAL '15 min' < NOW()
                        FROM eg_zoom_scheduled_live_classes
                        WHERE ID = $1;
                        '''
                    starting_at_scheduled_time = await connection.fetchval(q, schedule_id)
                    if not starting_at_scheduled_time:
                        msg = "Allowed to start class only 15 minutes before the scheduled time."
                        return False, msg, None

                    q = '''
                        SELECT COUNT(1) > 0 AS recording_enabled_at_website_level
                        FROM eg_whitelabel_client_features
                        WHERE client_id = $1 AND meta_key = 'ft_allow_live_class_recording';
                        '''
                    recording_enabled_at_website_level = await connection.fetchval(q, self.eg_hosttable_prefix)
                    q = '''
                        SELECT SLC.zoom_meeting_id, SLC.zoom_meeting_password, SLC.zoom_meeting_host_email, SLC.zoom_meeting_start_url, SLC.lecture_name, SLC.recording_enabled, SLC.recording_type::INTEGER,
                               ZAP.account_email AS zoom_account_email, ZAP.account_password AS zoom_account_password, ZAP.zoom_sdk_client_id, ZAP.zoom_sdk_client_secret
                        FROM eg_zoom_scheduled_live_classes AS SLC
                        INNER JOIN eg_zoom_accounts_pool AS ZAP ON ZAP.ID = SLC.zoom_account_id
                        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                        WHERE SLC.ID = $1 AND LCC.origin_wl_id = $2;
                        '''
                    db_result_zoom_assigned_schedule_details = await connection.fetchrow(q, schedule_id, self.eg_hosttable_prefix)
                    if db_result_zoom_assigned_schedule_details:
                        if not recording_enabled_at_website_level and db_result_zoom_assigned_schedule_details['recording_enabled']:
                            msg = "Recording feature is not enabled for your website, but current schedule is marked to do recording."
                            return False, msg, None

                        meeting_details = {
                            'schedule_id': schedule_id,
                            'course_id': course_id,
                            'meeting_id': db_result_zoom_assigned_schedule_details['zoom_meeting_id'],
                            'password': db_result_zoom_assigned_schedule_details['zoom_meeting_password'],
                            'host_email': db_result_zoom_assigned_schedule_details['zoom_meeting_host_email'],
                            'start_url': db_result_zoom_assigned_schedule_details['zoom_meeting_start_url'],
                            'recording_enabled': db_result_zoom_assigned_schedule_details['recording_enabled'],
                            'recording_type': db_result_zoom_assigned_schedule_details['recording_type'],
                            'lecture_name': db_result_zoom_assigned_schedule_details['lecture_name'],
                            'zoom_account_email': db_result_zoom_assigned_schedule_details['zoom_account_email'],
                            'zoom_account_password': db_result_zoom_assigned_schedule_details['zoom_account_password'],
                            'zoom_sdk_client_id': db_result_zoom_assigned_schedule_details['zoom_sdk_client_id'],
                            'zoom_sdk_client_secret': db_result_zoom_assigned_schedule_details['zoom_sdk_client_secret']
                        }
                        return True, None, meeting_details

                async with connection.transaction():
                    # STEP 1: Check if client has quota to host live class
                    q = '''
                        SELECT x2.max_allowed_schedules, x1.total_active_schedules >= x2.max_allowed_schedules AS live_class_quota_exhausted, x3.recording_enabled_at_website_level
                        FROM (
                            SELECT COUNT(1) AS total_active_schedules
                            FROM eg_zoom_scheduled_live_classes AS SLC
                            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                            WHERE LCC.origin_wl_id = $1 AND SLC.zoom_account_id IS NOT NULL
                        ) AS x1, (
                            SELECT meta_value::INTEGER AS max_allowed_schedules
                            FROM eg_whitelabel_client_features
                            WHERE client_id = $1 AND meta_key = 'ft_allow_live_classes'
                        ) AS x2, (
                            SELECT COUNT(1) > 0 AS recording_enabled_at_website_level
                            FROM eg_whitelabel_client_features
                            WHERE client_id = $1 AND meta_key = 'ft_allow_live_class_recording'
                        ) AS x3;
                        '''
                    db_result_live_class_client_config = await connection.fetchrow(q, self.eg_hosttable_prefix)
                    if db_result_live_class_client_config is None:
                        # We get "None" only when the subquery "x2" has no rows due to which the overall query "q" returns "None"
                        # The subquery "x1" in the worst case will return 0, which will not contribute to overall query "q" returning "None"
                        msg = "Live class is not enabled for your portal."
                        return False, msg, None
                    if db_result_live_class_client_config['live_class_quota_exhausted']:
                        msg = "Your plan allows having only %s active live class at a time. Contact your support representative to increase this quota." % db_result_live_class_client_config["max_allowed_schedules"]
                        return False, msg, None
                    if not db_result_live_class_client_config['recording_enabled_at_website_level'] and recording_enabled:
                        msg = "Recording feature is not enabled for your website, but current schedule is marked to do recording."
                        return False, msg, None

                    # STEP 2: Get details of the schedule in order to pass genuine values to Zoom API as it will get reflected in host's browser, and attendees android apps.
                    if schedule_id is None:
                        # Control coming here implies that its a direct go live case
                        if not lecture_name:
                            msg = "For direct go live cases, it is mandatory to pass lecture_name"
                            return False, msg, None
                        meeting_schedule_date = getCurrentTime()
                        q = '''
                            INSERT INTO eg_zoom_scheduled_live_classes(origin_wl_id, scheduler_user_id, course_id, lecture_name, meeting_scheduled_date, recording_enabled, recording_type)
                            VALUES($1, $2, $3, $4, $5, $6, $7)
                            RETURNING ID;
                            '''
                        schedule_id = await connection.fetchval(q, self.eg_hosttable_prefix, self.current_user, course_id, lecture_name, meeting_schedule_date, recording_enabled, recording_type)
                        # The DS of "db_result_schedule_details" has to be of same form as returned by DB query for case when "schedule_id" is not None, just few lines below.
                        db_result_schedule_details = {
                            'course_id': course_id,
                            'lecture_name': lecture_name,
                            'meeting_scheduled_date': meeting_schedule_date,
                            'duration_minutes': None,
                            'recording_enabled': recording_enabled,
                            'recording_type': recording_type,
                        }
                    else:
                        q = '''
                            SELECT SLC.course_id AS course_id, SLC.lecture_name, SLC.meeting_scheduled_date, SLC.duration_minutes, SLC.recording_enabled, SLC.recording_type::INTEGER,
                                (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW()))) AS is_schedule_active
                            FROM eg_zoom_scheduled_live_classes AS SLC
                            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                            WHERE SLC.ID = $1 AND LCC.origin_wl_id = $2;
                            '''
                        db_result_schedule_details = await connection.fetchrow(q, schedule_id, self.eg_hosttable_prefix)
                        if db_result_schedule_details is None:
                            msg = "Invalid schedule_id"
                            return False, msg, None

                        if not db_result_schedule_details['is_schedule_active']:
                            msg = "Cannot start meeting as the schedule has expired"
                            return False, msg, None

                    '''
                    STEP 3: Get the next available zoom account from pool to host the live class and reserve it until details are updated back into "eg_zoom_scheduled_live_classes"
                            We are reserving it so that during the time details are being procured, no other process hijacks it in between.

                            Extra points to note:
                                > When a client has been given access to paid account, allot only paid zoom account.
                                > Also when picking up the paid account, pick the one as per the client's "max_participants" requirement.
                    '''
                    q = "SELECT meta_value::INT FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                    paid_zoom_account_participants = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_paid_zoom_account_live_class')
                    if paid_zoom_account_participants is None:
                        # Control here implies that client is not configured to use paid account. Hence we pick one from the free accounts pool.
                        q = '''
                            SELECT ID AS zoom_account_id, account_email AS zoom_account_email, account_password AS zoom_account_password, zoom_sdk_client_id , zoom_sdk_client_secret, zoom_s2s_oauth_access_token
                            FROM eg_zoom_accounts_pool
                            WHERE is_meeting_active IS NOT TRUE AND is_account_paid IS NOT TRUE
                            ORDER BY available_zoom_cloud_space_in_mb DESC
                            LIMIT 1;
                            '''
                        db_result_zoom_account = await connection.fetchrow(q)
                    else:
                        # Control here implies that client is configured to use paid account with a specific max participant size.
                        q = '''
                            SELECT ID AS zoom_account_id, account_email AS zoom_account_email, account_password AS zoom_account_password, zoom_sdk_client_id , zoom_sdk_client_secret, zoom_s2s_oauth_access_token
                            FROM eg_zoom_accounts_pool
                            WHERE is_meeting_active IS NOT TRUE AND is_account_paid IS TRUE AND max_participants = $1
                            ORDER BY available_zoom_cloud_space_in_mb DESC
                            LIMIT 1;
                            '''
                        db_result_zoom_account = await connection.fetchrow(q, paid_zoom_account_participants)

                    if not db_result_zoom_account:
                        msg = "No active account available in the pool to schedule class"
                        return False, msg, None

                    q = "UPDATE eg_zoom_accounts_pool SET is_meeting_active = true WHERE ID = $1;"
                    await connection.execute(q, db_result_zoom_account['zoom_account_id'])

                    # Update the pool usage into "eg_zoom_accounts_pool_usage" table.
                    # Our interest is to check the usage of the paid pools only at the moment.
                    q = '''
                        SELECT COUNT(1) AS total_zoom_accounts, COUNT(1) FILTER (WHERE is_meeting_active IS TRUE) AS active_zoom_accounts, COUNT(1) FILTER (WHERE max_participants = 100 AND is_meeting_active IS NOT TRUE) AS available_zoom_accounts_100_participants, COUNT(1) FILTER (WHERE max_participants = 500 AND is_meeting_active IS NOT TRUE) AS available_zoom_accounts_500_participants
                        FROM eg_zoom_accounts_pool
                        WHERE is_account_paid IS TRUE;
                        '''
                    db_zoom_accounts_data = await connection.fetchrow(q)
                    q = "INSERT INTO eg_zoom_accounts_pool_usage(active_zoom_accounts, total_zoom_accounts) VALUES ($1, $2);"
                    await connection.execute(q, db_zoom_accounts_data['active_zoom_accounts'], db_zoom_accounts_data['total_zoom_accounts'])

                    # Get the zoom_pool_usage_mail_push_threshold value from DB
                    q = '''
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'zoom_pool_usage_mail_push_threshold';
                        '''
                    zoom_pool_usage_mail_push_threshold = int(await connection.fetchval(q))

                    '''
                    Send a mail notification to below mentioned team members when the number of available paid Zoom accounts in pool reaches at or below 'zoom_pool_usage_mail_push_threshold'.
                    1           - Shashwat Vikram
                    901         - Kshitij Srivastava
                    4370791     - Shivam Singh
                    '''
                    available_zoom_accounts = None
                    if paid_zoom_account_participants == 100 and db_zoom_accounts_data['available_zoom_accounts_100_participants'] <= zoom_pool_usage_mail_push_threshold:
                        available_zoom_accounts = db_zoom_accounts_data['available_zoom_accounts_100_participants']
                    elif paid_zoom_account_participants == 500 and db_zoom_accounts_data['available_zoom_accounts_500_participants'] <= zoom_pool_usage_mail_push_threshold:
                        available_zoom_accounts = db_zoom_accounts_data['available_zoom_accounts_500_participants']
                    if available_zoom_accounts is not None:
                        for team_member_id in [1, 901, 4370791]:
                            ds_userdetails = {
                            'generic_mail_subject': "Alert: Only %s Paid Zoom Accounts Available in %s participants Pool" % (available_zoom_accounts, paid_zoom_account_participants),
                            'generic_mail_body': "Only %s Paid Zoom Accounts Available in %s participants Pool. Please do the needful." % (available_zoom_accounts, paid_zoom_account_participants),
                            'user_id': team_member_id
                            }
                            await sendMailNotification(self.settings['pool'], self.settings['whitelabel_priviledge_client_id'], "GENERIC_MAIL", "USER", ds_userdetails)
            req_headers = {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer %s' % db_result_zoom_account['zoom_s2s_oauth_access_token']
            }
            req_body = {
                "type": 2,              # 2 implies "Scheduled Meeting"
                "topic": db_result_schedule_details['lecture_name'],
                "timezone": "Asia/Calcutta",
                "start_time": db_result_schedule_details['meeting_scheduled_date'].astimezone(tz.gettz('Asia/Kolkata')).strftime("%Y-%m-%dT%H:%M:00"),
                "duration": db_result_schedule_details['duration_minutes'],
                "default_password": True
            }
            url = "https://api.zoom.us/v2/users/me/meetings"
            async with aiohttp.ClientSession() as session:
                resp = await session.post(url, headers=req_headers, json=req_body)
                resp_json = await resp.json()

            meeting_details = {
                'schedule_id': schedule_id,
                'meeting_id': str(resp_json['id']),
                'password': resp_json['password'],
                'host_email': resp_json['host_email'],
                'start_url': resp_json['start_url'],
                'recording_enabled': db_result_schedule_details['recording_enabled'],
                'recording_type': db_result_schedule_details['recording_type'],
                'lecture_name': db_result_schedule_details['lecture_name'],
                'course_id': db_result_schedule_details['course_id'],
                'zoom_account_email': db_result_zoom_account['zoom_account_email'],
                'zoom_account_password': db_result_zoom_account['zoom_account_password'],
                'zoom_sdk_client_id': db_result_zoom_account['zoom_sdk_client_id'],
                'zoom_sdk_client_secret': db_result_zoom_account['zoom_sdk_client_secret']
            }

            # Update the procured meeting details in table "eg_zoom_scheduled_live_classes" as well
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_zoom_scheduled_live_classes
                        SET zoom_account_id = $1, zoom_meeting_id = $2, zoom_meeting_password = $3, zoom_meeting_host_email = $4, zoom_meeting_start_url = $5
                        WHERE ID = $6;
                        '''
                    await connection.execute(q, db_result_zoom_account['zoom_account_id'], meeting_details['meeting_id'], meeting_details['password'], meeting_details['host_email'], meeting_details['start_url'], schedule_id)

            return True, None, meeting_details

        async def sendNotificationToClassroom(pool, live_class_course_id, notification_title, notification_body, eg_activity_code, extra_data=dict()):
            async with pool.acquire() as connection:
                q = '''
                    SELECT ISKM.server_key AS fcm_server_key, FTM.fcm_token AS user_fcm_token
                    FROM eg_%s_payment_transactions AS PT
                    INNER JOIN eg_%s_user_fcm_token_mapping AS FTM ON FTM.user_id = PT.user_id
                    INNER JOIN eg_fcm_project_id_server_key_mapping AS ISKM ON ISKM.fcm_project_id = FTM.fcm_project_id
                    WHERE PT.live_class_course_id = $1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                db_result_data = await connection.fetch(q, live_class_course_id)

            fcm_send_url = "https://fcm.googleapis.com/fcm/send"
            async with aiohttp.ClientSession() as session:
                for db_result_user in db_result_data:
                    headers = {
                        'Authorization': "key=%s" % db_result_user['fcm_server_key'],
                    }
                    '''
                    Code and their corresponding activites:
                        • 1 - Scheduled meeting activity
                        • 2 - LiveClass activity
                    '''
                    body = {
                        "to": db_result_user['user_fcm_token'],
                        "notification" : {
                            "title": notification_title,
                            "body" : notification_body,
                        },
                        "data": {
                            "eg_notif_type": "eg_x",    # This parameter decides a new set of event completely independent of any old architecture and its baggage.
                            "eg_activity_code": eg_activity_code,    # This is the code of activity (we are keeping codes instead of actual activity name in order to keep payload size less)
                            **extra_data
                        }
                    }
                    await session.post(fcm_send_url, headers=headers, json=body)

        if not (await self.checkIfLiveClassEnabled()):
            return self.write_api_response("", False, "Access Denied: Feature not enabled")

        action = self.get_body_argument('action', None)

        restricted_action_for_access_level_10 = ['delete_recorded_class', 'delete_scheduled_live_class', 'add_new_live_class_course', 'save_edited_live_class_course_details', 'delete_live_class_course', 'change_live_class_schedule_free_status']    # These actions are resrticted if access level is 10
        if self.access_level == 10 and action in restricted_action_for_access_level_10:
            raise HTTPError(403, "Not admin authenticated")

        if action == "get_live_class_url":
            '''
            This action can accept maximum 3 body arguments: live_class_schedule_id, course_id, lecture_name
                • When "live_class_schedule_id" is available, it implies that we are openeing an existing scghedule and we don't expect arguments "lecture_name" and "recording_enabled"
                • When "live_class_schedule_id" is not available it implies that we are directly going live, and therefore we look forward to arguments "lecture_name" and "recording_enabled"
            '''
            course_id = self.get_body_argument("course_id", None)
            course_id = int(course_id) if course_id else None
            live_class_schedule_id = self.get_body_argument("live_class_schedule_id", None)
            live_class_schedule_id = int(live_class_schedule_id) if live_class_schedule_id else None

            # Retrieve live class URL
            if live_class_schedule_id is None:
                # Control here implies that we are directly going live
                lecture_name = self.get_body_argument("lecture_name")
                recording_enabled = self.get_body_argument("recording_enabled", None)
                recording_type = self.get_body_argument("recording_type", None)

                # Format procured data
                recording_enabled = True if recording_enabled is not None else None
                recording_type = int(recording_type) if recording_type is not None else None

                # Get live class URL
                status, error_msg, meeting_details = await assaignZoomAccountToScheduleAndGetMeetingDetails(None, course_id, lecture_name, recording_enabled, recording_type)
                if not status:
                    return self.write_api_response("", False, error_msg)
            else:
                status, error_msg, meeting_details = await assaignZoomAccountToScheduleAndGetMeetingDetails(live_class_schedule_id, course_id)
                if not status:
                    return self.write_api_response("", False, error_msg)

            # Encode details and send back in URL for desktop browsers, as they it will be conducetd from the browser itself.
            role = "1"                      # 1 stands for "Host"
            signature = await IOLoop.current().run_in_executor(None, getSignature, meeting_details['zoom_sdk_client_id'], meeting_details['zoom_sdk_client_secret'], meeting_details['meeting_id'], role)
            url_info = {
                'zoom_sdk_client_id': meeting_details['zoom_sdk_client_id'],
                'signature': signature,
                'zoom_meeting_id': meeting_details['meeting_id'],
                'user_name': self.current_user_name,
                'zoom_meeting_password': meeting_details['password'],
                'zoom_start_url': meeting_details['start_url'],
                'live_class_schedule_id': meeting_details['schedule_id'],
                'course_id': meeting_details['course_id'],
                'lecture_name': meeting_details['lecture_name'],
                'recording_enabled': meeting_details['recording_enabled'],
                'recording_type': meeting_details['recording_type'],
                'host_ping_duration_second': int(os.getenv('ZOOM_HOST_PING_DURATION_SECONDS')),
                'role': role
            }
            encoded_info = base64.b64encode(escape.json_encode(url_info).encode("utf-8")).decode("utf-8")
            response_ds = "/api/v1/generic_handler?action=live_class&sub_action=host_live_class&digest=%s" % encoded_info

            # Send notification to users that class has started
            async def slave():
                notification_title = "🔴 %s" % meeting_details['lecture_name']
                notification_body = "Your class is live. Click to join now."
                await sendNotificationToClassroom(
                    self.settings['pool'],
                    course_id,
                    notification_title,
                    notification_body,
                    "2",
                    {
                        'zoom_meeting_id': meeting_details['meeting_id'],
                        'zoom_meeting_password': meeting_details['password'],
                        'schedule_id': meeting_details['schedule_id'],
                        'schedule_name': meeting_details['lecture_name']
                    }
                )
            asyncio.ensure_future(slave())

            return self.write_api_response(response_ds)

        elif action == "schedule_new_meeting":
            course_id = int(self.get_body_argument('course_id'))
            scheduled_live_classes_data = escape.json_decode(self.get_body_argument('scheduled_live_classes_form_data'))

            # Converting DS from list of objects to list of list
            scheduled_live_classes_data_list, scheduled_week_days = [], set()
            for cur_live_class_data in scheduled_live_classes_data:
                schedule_live_class_data = [
                    self.current_user,
                    cur_live_class_data.get('lecture_name'),
                    datetime.strptime(cur_live_class_data.get('schedule_date'), "%Y-%m-%dT%H:%M%z"),
                    int(cur_live_class_data.get('duration_minutes')) if cur_live_class_data.get('duration_minutes') else None,
                    True if cur_live_class_data.get('recording_enabled') else None,
                    int(cur_live_class_data['recording_type']) if cur_live_class_data.get('recording_type') else None,
                    course_id,
                    cur_live_class_data.get('subject_id'),
                    cur_live_class_data.get('live_stream_id') if cur_live_class_data.get('live_stream_id') else None
                ]
                # Required to schedule multiple classes if weekly schedule live class available.
                if cur_live_class_data.get('weekly_schedule_live_class_days'):
                    for weekday in cur_live_class_data.get('weekly_schedule_live_class_days'):
                        schedule_date = datetime.strptime(cur_live_class_data.get('schedule_date'), "%Y-%m-%dT%H:%M%z")
                        days_to_get_next_week_day = (weekday - schedule_date.weekday() + 7) % 7 
                        next_schedule_date = schedule_date + timedelta(days=days_to_get_next_week_day)
                        end_date = datetime.strptime(cur_live_class_data.get('end_date'), "%Y-%m-%dT%H:%M%z")
                        while end_date > next_schedule_date:
                            scheduled_week_days.add(weekday)
                            schedule_live_class_data[2] = next_schedule_date
                            scheduled_live_classes_data_list.append(schedule_live_class_data.copy())
                            next_schedule_date += timedelta(days=7)
                else:
                    scheduled_live_classes_data_list.append(schedule_live_class_data)

            # Update DB with scheduled classes
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_zoom_scheduled_live_classes(scheduler_user_id, lecture_name, meeting_scheduled_date, duration_minutes, recording_enabled, recording_type, course_id, subject_id, live_stream_id)
                        VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9);
                        '''
                    await connection.executemany(q, scheduled_live_classes_data_list)

                q = "SELECT COUNT(1) FROM eg_whitelabel_client_meta WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;"
                check_email_provider_configuration = (await connection.fetchval(q, ['notif_email', 'notif_delivery_agent'], self.eg_hosttable_prefix)) == 2

                q = "SELECT active FROM eg_live_class_courses WHERE ID = $1;"
                check_course_is_active = await connection.fetchval(q, course_id)

            if check_course_is_active:
                # Mail and android notification is sent only when live class course is active.
                if check_email_provider_configuration:
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                            SELECT EGPT.user_id, EU.user_name, LCC.description, LCC.course_name
                            FROM eg_%s_payment_transactions AS EGPT
                            INNER JOIN eg_%s_users AS EU ON EU.ID = EGPT.user_id
                            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = EGPT.live_class_course_id
                            WHERE EGPT.live_class_course_id = $1;
                            ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                        db_result_live_class_user_details = await connection.fetch(q, course_id)

                    subject = 'Alert! Live Class Scheduled'
                    class_no = 'Class has'
                    if len(scheduled_live_classes_data_list) > 1:
                        subject = 'Alert! Live Classes Scheduled'
                        class_no = 'Classes have'

                    scheduled_live_classes, serial_element, subject_and_teacher_element, day_header, subject_data = '', '', '', '', ''
                    index = 1
                    weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
                    if db_result_live_class_user_details:
                        subject_data = escape.json_decode(db_result_live_class_user_details[0]['description'])['subjects']
                    for cur_live_class_data in scheduled_live_classes_data:
                        schedule_date = datetime.strptime(cur_live_class_data.get('schedule_date'), "%Y-%m-%dT%H:%M%z")
                        if len(scheduled_live_classes_data) > 1:
                            serial_element = '<td>%s</td>' % index
                        if subject_data:
                            subject_name, teacher_name = subject_data[cur_live_class_data['subject_id']]
                            subject_and_teacher_element = '''
                                <td>%s</td>
                                <td>%s</td>
                                ''' % (subject_name, teacher_name)
                        if scheduled_week_days:
                            day_header = '''
                                <th style="white-space:nowrap; background-color:#DDDDE3;">Time Period</th>
                                <th style="white-space:nowrap; background-color:#DDDDE3;">Weekdays</th>
                                '''
                            schedule_end_date = datetime.strptime(cur_live_class_data.get('end_date'), "%Y-%m-%dT%H:%M%z").strftime("%d %b %Y")
                            scheduled_week_days = list(scheduled_week_days)
                            if len(scheduled_week_days) == 7:
                                weekdays_string = 'Everyday'
                            else:
                                weekdays_string = weekdays[scheduled_week_days[0]]
                                for weekday_index in range(1,len(scheduled_week_days)):
                                    weekdays_string += ', %s' % weekdays[scheduled_week_days[weekday_index]]
                            date_element = '''
                                <td>%s to %s</td>
                                <td>%s</td>
                                ''' % (schedule_date.strftime("%d %b %Y"), schedule_end_date, weekdays_string)
                        else:
                            day_header = '<th style="white-space:nowrap; background-color:#DDDDE3;">Schedule Date</th>'
                            date_element = '<td>%s</td>' % schedule_date.strftime("%d %b %Y")
                        scheduled_live_classes += '''
                            <tr>
                                %s
                                <td>%s</td>
                                %s
                                %s
                                <td>%s</td>
                            </tr>''' % (serial_element, cur_live_class_data.get('lecture_name'), subject_and_teacher_element, date_element, schedule_date.strftime("%I:%M %p"))
                        index += 1

                    for live_class_user_detail in db_result_live_class_user_details:
                        serial_header = '<th style="white-space:nowrap; background-color:#DDDDE3;">S.No.</th>' if serial_element else ''
                        subject_and_teacher_header = '<th style="white-space:nowrap; background-color:#DDDDE3;">Subject</th><th style="white-space:nowrap; background-color:#DDDDE3;">Teacher</th>' if subject_and_teacher_element else ''
                        body = '''
                            <p>Dear %s,</p><br>
                            <p>We hope this email finds you well.</p>
                            <p>We are pleased to inform you that Live %s been scheduled in the Course "%s".</p>
                            <p> Please find the details below:</p><br>
                            <table border="1" cellspacing="0" cellpadding="5" style="width:100%%;">
                                <thead>
                                    <tr>
                                        %s
                                        <th style="white-space:nowrap; background-color:#DDDDE3;">Class Name</th>
                                        %s
                                        %s
                                        <th style="white-space:nowrap; background-color:#DDDDE3;">Time</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    %s
                                </tbody>
                            </table><br>
                            <p>Please mark your calendars and ensure that you are ready to join the session at the specified time. Your mentor is looking forward to engaging with you and facilitating an enriching learning experience.</p>
                            <br>
                            <p>Best Regards,</p>
                            <p>%s Team</p>
                            ''' % (live_class_user_detail['user_name'], class_no, live_class_user_detail['course_name'], serial_header, subject_and_teacher_header, day_header, scheduled_live_classes, self.eg_hosttable_meta['name_brand'])

                        ds_userdetails = {
                            'generic_mail_subject': subject,
                            'generic_mail_body': body,
                            'user_id': live_class_user_detail['user_id']
                        }
                        await sendMailNotification( self.settings['pool'], self.eg_hosttable_prefix, "GENERIC_MAIL", "USER", ds_userdetails)

                if len(scheduled_live_classes_data) == 1:
                    # Notification is sent only when a single live class is scheduled
                    cur_live_class_data = scheduled_live_classes_data[0]
                    # Send notification to users in background
                    async def slave():
                        notification_title = '📢 Your Class Scheduled: %s' % cur_live_class_data.get('lecture_name')
                        notification_body = '📅 Date: %s\n⏰ Duration: %s minute%s' % (datetime.strptime(cur_live_class_data.get('schedule_date'), "%Y-%m-%dT%H:%M%z").strftime("%d %b, %I:%M %p"), cur_live_class_data.get('duration_minutes'), 's' if int(cur_live_class_data.get('duration_minutes')) > 1 else '')
                        await sendNotificationToClassroom(self.settings['pool'], course_id, notification_title, notification_body, '1')
                    asyncio.ensure_future(slave())

            # Return API response
            return self.write_api_response(1)

        elif action == "get_scheduled_classes_data":
            course_id = int(self.get_body_argument('course_id'))
            page = int(self.get_argument('page_id', 1))
            max_rows_per_page = 20
            offset = (page - 1) * max_rows_per_page
            '''
            DB query requirements: Deciding whether a schedule should be considered active
            ------------------------------------------------------------------------------
            The query should return an attribute "is_schedule_active", which will affect the behaviour of applications consuming this API.
            A schedule kept in table "eg_zoom_scheduled_live_classes" is considered active only under 2 situations:
                1. If the value of table column "zoom_account_id" of that schedule in not NULL.
                    This situation implies that the a class is going on, and hence we can directly conclude that the schedule as active.

                2. If the value of table column "zoom_account_id" of that schedule in NULL, but the table column "meeting_scheduled_date" along with the "duration_minutes" of the meeting is greater than current time.
                    This situation implies that the schedule's last moment belongs to a future time which is yet to come.

                3. If the value of "host_explicitly_ended_meeting" is null.
                    This situation implies that the meeting is not ended by the host and hence we consider meeting as active.

            Note: Same logic has been used when schedules are being retuned to general user in "api.py" class "GenericHandler" for action "get_scheduled_live_classes_for_user" in
            '''

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT description, course_start_date::TEXT, course_end_date::TEXT FROM eg_live_class_courses WHERE ID = $1 AND origin_wl_id = $2;"
                db_result_course_data = await connection.fetchrow(q, course_id, self.eg_hosttable_prefix)

                # Get scheduled classes data
                q = '''
                    SELECT SLC.ID, SLC.lecture_name, SLC.meeting_scheduled_date::TEXT, SLC.date_created::TEXT, EU.user_name, SLC.subject_id, SLC.is_free, SLC.recording_type::INT, SLC.live_stream_id,
                        (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW()))) AS is_schedule_active,
                        SLC.duration_minutes, SLC.recording_enabled, SLC.dropbox_recorded_video_id IS NOT NULL AS dropbox_video_available, COUNT(1) OVER() AS total_row_count
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    INNER JOIN eg_%s_users AS EU ON EU.ID = SLC.scheduler_user_id
                    WHERE LCC.origin_wl_id = $1 AND SLC.course_id = $2
                    ORDER BY meeting_scheduled_date DESC
                    LIMIT $3 OFFSET $4;
                    ''' % self.eg_hosttable_prefix
                db_result_scheduled_classes = await connection.fetch(q, self.eg_hosttable_prefix, course_id, max_rows_per_page, offset)

            response_ds = {
                'max_row_per_page' : max_rows_per_page,
                'course_description': db_result_course_data['description'],
                'course_start_date': db_result_course_data['course_start_date'],
                'course_end_date': db_result_course_data['course_end_date'],
                'count' : db_result_scheduled_classes[0]['total_row_count'] if db_result_scheduled_classes else 0,
                'scheduled_live_classes_data' : [
                    [
                        _['id'],
                        _['lecture_name'],
                        _['meeting_scheduled_date'],
                        _['duration_minutes'],
                        _['date_created'],
                        _['dropbox_video_available'],
                        _['recording_enabled'],
                        _['is_schedule_active'],
                        _['user_name'],
                        _['subject_id'],
                        _['is_free'],
                        _['recording_type'],
                        _['live_stream_id']
                    ] for _ in db_result_scheduled_classes
                ]
            }
            return self.write_api_response(response_ds)

        elif action == "get_scheduled_classes_for_calendar_view":
            start_date = parser.isoparse(self.get_body_argument('start_date'))
            end_date = parser.isoparse(self.get_body_argument('end_date'))
            async with self.settings['pool'].acquire() as connection:
                # Get scheduled classes data
                q = '''
                    SELECT SLC.ID, SLC.lecture_name, SLC.meeting_scheduled_date::TEXT, SLC.date_created::TEXT, EU.user_name, SLC.subject_id, SLC.is_free, SLC.recording_type::INT, SLC.live_stream_id, meeting_scheduled_date + (duration_minutes || 'MINUTES')::INTERVAL AS calculated_end_date,
                        (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW()))) AS is_schedule_active,
                        SLC.duration_minutes, SLC.recording_enabled, SLC.dropbox_recorded_video_id IS NOT NULL AS dropbox_video_available, LCC.course_name, SLC.course_id, LCC.description, LCC.course_start_date::TEXT, LCC.course_end_date::TEXT
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    INNER JOIN eg_%s_users AS EU ON EU.ID = SLC.scheduler_user_id
                    WHERE LCC.origin_wl_id = $1 AND SLC.scheduler_user_id = $2 AND SLC.meeting_scheduled_date BETWEEN $3 AND $4
                    ORDER BY SLC.meeting_scheduled_date DESC;
                    ''' % self.eg_hosttable_prefix
                db_result_scheduled_classes = await connection.fetch(q, self.eg_hosttable_prefix, self.current_user, start_date, end_date)

            # We are sending the response in a format list of dictionary because FullCalendar.js need this format.
            response_ds = {
                'scheduled_live_classes_data' : [
                    {
                        'slc_id' : _['id'],
                        'title' : _['lecture_name'],
                        'start' : _['meeting_scheduled_date'],
                        'end' : str(_['calculated_end_date']),
                        'duration_minutes' : _['duration_minutes'],
                        'date_created' : _['date_created'],
                        'dropbox_video_available' : _['dropbox_video_available'],
                        'recording_enabled' : _['recording_enabled'],
                        'is_schedule_active' : _['is_schedule_active'],
                        'user_name' : _['user_name'],
                        'subject_id' : _['subject_id'],
                        'is_free' : _['is_free'],
                        'recording_type' : _['recording_type'],
                        'live_stream_id' : _['live_stream_id'],
                        'course_name' : _['course_name'],
                        'course_id' : _['course_id'],
                        'description' : _['description'],
                        'course_start_date' : _['course_start_date'],
                        'course_end_date' : _['course_end_date']
                    } for _ in db_result_scheduled_classes
                ]
            }
            return self.write_api_response(response_ds)
        
        elif action == "get_schedulable_live_class_courses":
            scheduling_date = parser.isoparse(self.get_body_argument('scheduling_date'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT id, course_name, description, course_start_date::TEXT, course_end_date::TEXT
                    FROM eg_live_class_courses 
                    WHERE origin_wl_id = $1 AND course_end_date > $2
                    ORDER BY date_created DESC;
                    '''
                db_result_live_class_courses = await connection.fetch(q, self.eg_hosttable_prefix, scheduling_date)

            response_ds = {
                _['id'] : [
                    _['course_name'],
                    _['description'],
                    _['course_start_date'],
                    _['course_end_date'],
                ] for _ in db_result_live_class_courses
            }
            return self.write_api_response(response_ds)

        elif action == "check_if_recording_feature_enabled":
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COUNT(1) > 0 AS recording_enabled_at_website_level
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = 'ft_allow_live_class_recording'
                    '''
                recording_enabled_at_website_level = await connection.fetchval(q, self.eg_hosttable_prefix)
                return self.write_api_response(recording_enabled_at_website_level)

        elif action == "get_temp_dropbox_upload_config":
            async with self.settings['pool'].acquire() as connection:
                # Check if recording enabled, and get dropbox token data
                q = '''
                    SELECT x1.meta_value AS dropbox_temp_data_upload_access_token, x2.recording_ft_enabled
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_temp_data_upload_access_token'
                    ) AS x1, (
                        SELECT COUNT(1) > 0 AS recording_ft_enabled
                        FROM eg_whitelabel_client_features
                        WHERE client_id = $1 AND meta_key = 'ft_allow_live_class_recording'
                    ) AS x2;
                    '''
                # Below query result can be "None" in cases when the meta key "dropbox_temp_data_upload_access_token" is not set
                # Hence do a None is check before accessing this variable.
                db_result_class_recording_feature = await connection.fetchrow(q, self.eg_hosttable_prefix)
            if db_result_class_recording_feature:
                if db_result_class_recording_feature['recording_ft_enabled']:
                    response_ds = {
                        'media_dump_path': getWhitelabelClientMediaLocation('dropbox_live_class_video', self.eg_hosttable_prefix),
                        'dropbox_access_token': db_result_class_recording_feature['dropbox_temp_data_upload_access_token']
                    }
                    return self.write_api_response(response_ds)
                else:
                    return self.write_api_response("", False, "Recoding feature not enabled. Cannot get uploading server config.")
            else:
                return self.write_api_response("", False, "Recording cannot be done as uploading server config not set.")

        elif action == "update_host_last_ping":
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            updated_connection_speed_in_megabits = self.get_body_argument('updated_connection_speed_in_megabits', None)
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # This query is written with much extra "WHERE" argument than just "ID" because it serves as
                    # an extra security measure from exploits happening from API
                    q = '''
                        UPDATE eg_zoom_scheduled_live_classes AS SLC
                        SET last_ping_from_host = NOW() AT TIME ZONE 'UTC'
                        FROM eg_live_class_courses AS LCC
                        WHERE LCC.ID = SLC.course_id AND SLC.ID = $1 AND LCC.origin_wl_id = $2
                        RETURNING SLC.zoom_meeting_id;
                        '''
                    current_zoom_meeting_id = await connection.fetchval(q, live_class_schedule_id, self.eg_hosttable_prefix)
                    if current_zoom_meeting_id and updated_connection_speed_in_megabits is not None:
                        q = '''
                            INSERT INTO eg_scheduled_live_class_network_data (updated_connection_speed_in_megabits, zoom_schedule_id)
                            VALUES($1, $2);
                            '''
                        await connection.execute(q, updated_connection_speed_in_megabits, live_class_schedule_id)
            return self.write_api_response(current_zoom_meeting_id)

        elif action == "update_host_join_time":
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # The query is written with much extra "WHERE" arguments than just "ID" because it serves as
                    # an extra security measure from exploits happening from API
                    q = '''
                        UPDATE eg_zoom_scheduled_live_classes
                        SET host_join_time = NOW() AT TIME ZONE 'UTC'
                        WHERE ID = $1 AND host_join_time IS NULL;
                        '''
                    await connection.execute(q, live_class_schedule_id)
                    q = '''
                        INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value)
                        VALUES ($1, $2, $3);
                        ''' % self.eg_hosttable_prefix
                    await connection.execute(q, self.current_user, 'hosting_live_class', str(live_class_schedule_id))   
            return self.write_api_response(1)

        elif action == "update_dropbox_file_upload_data":
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            dropbox_recorded_video_path = self.get_body_argument('dropbox_file_path')
            dropbox_recorded_video_id = self.get_body_argument('dropbox_file_id')

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = ANY($1::TEXT[]);
                    '''
                db_row_dropbox_data = await connection.fetch(q, ['dropbox_live_class_video_upload_access_token', 'dropbox_move_data_from_temp_to_live_video_folder_access_token', 'multi_video_quality_helper_service_config'])
            dropbox_data_dict = {_['meta_key']:_['meta_value'] for _ in db_row_dropbox_data}
            dropbox_move_data_from_temp_to_live_video_folder_access_token = dropbox_data_dict.get('dropbox_move_data_from_temp_to_live_video_folder_access_token')
            if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                return self.write_api_response("", False, "Upload video configuration not set")

            # Move files to permanent dropbox location. For security reasons we never expose the live folder access token.
            # Hence on server side we need to do the movements, after uploading to the temp folder on client side.
            async with aiohttp.ClientSession() as session:
                dropbox_path_config = getDropboxAppsBasePaths()
                url = "https://api.dropboxapi.com/2/files/move_v2"
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                data = {
                    "from_path": dropbox_path_config["dropbox_base_path_temp_folder"] + dropbox_recorded_video_path,
                    "to_path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_recorded_video_path
                }
                resp = await session.post(url, json=data, headers=req_headers)
                resp_json = await resp.json()

            # Update the recording data in server
            async with self.settings['pool'].acquire() as connection:
                # Added query to serves as an extra security measure from exploits happening from API
                q = '''
                    SELECT COUNT(1)
                    FROM eg_live_class_courses AS LCC
                    INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                    WHERE SLC.ID = $1 AND LCC.origin_wl_id = $2;
                    '''
                course_owned_by_domain = (await connection.fetchval(q, live_class_schedule_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Video uploading is not allowed as this course is not owned by you.")
                
                async with connection.transaction():
                    q = '''
                        UPDATE eg_zoom_scheduled_live_classes
                        SET dropbox_recorded_video_path = $2, dropbox_recorded_video_id = $3
                        WHERE ID = $1;
                        '''
                    await connection.execute(q, live_class_schedule_id, dropbox_recorded_video_path, dropbox_recorded_video_id)
            return self.write_api_response(1)

        elif action == "get_dropbox_recorded_video_data":
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.dropbox_recorded_video_path, x2.dropbox_video_thumbnail_preview_url, x2.multi_quality_data
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT SLC.dropbox_recorded_video_path, SLC.dropbox_video_thumbnail_preview_url, multi_quality_data
                        FROM eg_zoom_scheduled_live_classes AS SLC
                        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                        WHERE SLC.ID = $1 AND LCC.origin_wl_id = $2
                    ) AS x2;
                    '''
                db_row_dropbox_data = await connection.fetchrow(q, live_class_schedule_id, self.eg_hosttable_prefix)
            if db_row_dropbox_data is None:
                return self.write_api_response("", False, "Invalid schedule")
            else:
                if db_row_dropbox_data['dropbox_recorded_video_path'] is None:
                    return self.write_api_response("", False, "Video not recorded for this class")
                # Extract information encoded in filename
                file_name_properties = re.search("- ([0-9.]+)\.([a-zA-Z0-9]+)", db_row_dropbox_data['dropbox_recorded_video_path'])
                video_duration_seconds = float(file_name_properties.group(1))
                video_container_format = file_name_properties.group(2)
                # Get temporary share link for the video
                dropbox_temp_link = await getDropboxTempLink(db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], db_row_dropbox_data['dropbox_recorded_video_path'])
                if not dropbox_temp_link:
                    return self.write_api_response('', False, 'Something Went Wrong')

                response_ds = {
                    'dropbox_file_path': db_row_dropbox_data['dropbox_recorded_video_path'],                            # This data is not needed at the moment in live class wl_admin UI, but needed in video course UI which uses this API
                    'dropbox_video_thumbnail_preview_url': db_row_dropbox_data['dropbox_video_thumbnail_preview_url'],  # This data is not needed at the moment in live class wl_admin UI, but needed in video course UI which uses this API
                    'duration_seconds': video_duration_seconds,
                    'container_format': video_container_format,
                    'temp_link': dropbox_temp_link
                }

                if db_row_dropbox_data['multi_quality_data'] is not None:
                    # Get multi quality links for the video
                    response_ds['multi_temp_links_ds'], multi_quality_data = [], escape.json_decode(db_row_dropbox_data['multi_quality_data'])
                    async with aiohttp.ClientSession() as session:
                        for video_data in multi_quality_data:
                            # 480p was not working for live class recorded videos on mobile devices
                            if video_data[0] == 480:
                                continue
                            # 540p video will be the source for the player when 480p is selected by the user
                            if video_data[0] == 540:
                                video_data[0] = 480
                            dropbox_temp_link = await getDropboxTempLink(db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], video_data[2])
                            if not dropbox_temp_link:
                                return self.write_api_response('', False, 'Something Went Wrong')
                            response_ds['multi_temp_links_ds'].append([video_data[0], dropbox_temp_link])
                return self.write_api_response(response_ds)

        elif action == "class_explicitly_ended_by_user":
            live_class_schedule_id = int(self.get_argument('live_class_schedule_id'))
            # Update 'host_explicitly_ended_meeting' to true when meeting is ended by the user.
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_zoom_scheduled_live_classes SET host_explicitly_ended_meeting = TRUE WHERE ID = $1;"
                    if await connection.execute(q, live_class_schedule_id):
                        q = '''
                            DELETE FROM eg_%s_usermeta
                            WHERE user_id = $1 AND meta_key = 'hosting_live_class' AND meta_value = $2;
                            ''' % self.eg_hosttable_prefix
                        await connection.execute(q, self.current_user, str(live_class_schedule_id))
                        return self.write_api_response(1)
            return self.write_api_response("", False, "Something went wrong!")

        elif action == 'delete_recorded_class':
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT x1.meta_value AS dropbox_move_data_from_temp_to_live_video_folder_access_token, x2.dropbox_recorded_video_path, x2.scheduler_user_id, x2.dropbox_video_thumbnail_path, x2.multi_quality_data, x3.video_course_linked_with_live_class_schedule
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token'
                    ) AS x1, (
                        SELECT SLC.dropbox_recorded_video_path, SLC.scheduler_user_id, SLC.dropbox_video_thumbnail_path, SLC.multi_quality_data
                        FROM eg_zoom_scheduled_live_classes AS SLC
                        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                        WHERE SLC.ID = $1 AND LCC.origin_wl_id = $2
                    ) AS x2, (
                        SELECT COUNT(1) AS video_course_linked_with_live_class_schedule FROM eg_video_courses_dropbox_videos WHERE linked_live_class_schedule_id = $1
                    ) AS x3
                    '''
                db_result_dropbox_data = await connection.fetchrow(q, live_class_schedule_id, self.eg_hosttable_prefix)
            if db_result_dropbox_data is None:
                return self.write_api_response("", False, "Invalid schedule")
            elif db_result_dropbox_data['scheduler_user_id'] != self.current_user:
                return self.write_api_response("", False, "You are not allowed to delete recorded video.")
            elif db_result_dropbox_data['video_course_linked_with_live_class_schedule']:
                return self.write_api_response("", False, "Can't be deleted. This video is getting used in video course.")
            else:
                if db_result_dropbox_data['dropbox_recorded_video_path'] is None:
                    return self.write_api_response("", False, "Video not recorded for this class")

                dropbox_files_to_delete, dropbox_path_config = set(), getDropboxAppsBasePaths()
                dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + db_result_dropbox_data['dropbox_recorded_video_path'])
                if db_result_dropbox_data['dropbox_video_thumbnail_path']:
                    dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + db_result_dropbox_data['dropbox_video_thumbnail_path'])
                if db_result_dropbox_data['multi_quality_data']:
                    # Delete multiple quality videos from dropbox as well if available
                    multi_quality_data = escape.json_decode(db_result_dropbox_data["multi_quality_data"])
                    for video_data in multi_quality_data:
                        dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + video_data[2])
                
                # Delete video files and thumbnails from dropbox
                async with aiohttp.ClientSession() as session:
                    url = "https://api.dropboxapi.com/2/files/delete_batch"
                    req_headers = {
                        'Authorization': 'Bearer %s' % db_result_dropbox_data['dropbox_move_data_from_temp_to_live_video_folder_access_token']
                    }
                    data = {
                        "entries": [
                            {
                                "path": file_path
                            }
                            for file_path in dropbox_files_to_delete
                        ]
                    }
                    resp = await session.post(url, json=data, headers=req_headers)
                    resp_json = await resp.json()
                    if "error" in resp_json:
                        raise Exception("Unknown delete error")

                if resp.status == 200:
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                            UPDATE eg_zoom_scheduled_live_classes
                            SET
                                dropbox_recorded_video_path = NULL,
                                dropbox_recorded_video_id = NULL,
                                multi_quality_data = NULL,
                                dropbox_video_thumbnail_path = NULL,
                                dropbox_video_thumbnail_file_id = NULL, 
                                dropbox_video_thumbnail_preview_url = NULL
                            WHERE ID = $1;
                            '''
                        if await connection.execute(q, live_class_schedule_id):
                            return self.write_api_response('', True, "Successfully removed!")
                self.write_api_response("", False, "Something went wrong!")

        elif action == 'edit_scheduled_classes':
            live_class_schedule_id = int(self.get_body_argument('live_class_id'))
            live_class_name = self.get_body_argument('live_class_name')
            live_class_start_date = datetime.strptime(self.get_body_argument('live_class_start_date'), "%Y-%m-%dT%H:%M%z")
            time_durations = int(self.get_body_argument('time_durations'))
            subject_id = self.get_body_argument('subject_id', None)
            scheduled_date_changed = int(self.get_body_argument('scheduled_date_changed'))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Update course details
                    q = '''
                        UPDATE eg_zoom_scheduled_live_classes
                        SET lecture_name = $1, meeting_scheduled_date = $2, duration_minutes = $3, subject_id = $4
                        WHERE ID = $5
                        RETURNING course_id;
                        '''
                    course_id = await connection.fetchval(q, live_class_name, live_class_start_date, time_durations, subject_id, live_class_schedule_id)

                q = "SELECT COUNT(1) FROM eg_whitelabel_client_meta WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;"
                check_email_provider_configuration = (await connection.fetchval(q, ['notif_email', 'notif_delivery_agent'], self.eg_hosttable_prefix)) == 2

                q = "SELECT active FROM eg_live_class_courses WHERE ID = $1;"
                check_course_is_active = await connection.fetchval(q, course_id)
            if course_id and scheduled_date_changed and check_course_is_active:
                if check_email_provider_configuration:
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                        SELECT EGPT.user_id, EU.user_name
                        FROM eg_%s_payment_transactions AS EGPT
                        INNER JOIN eg_%s_users AS EU ON EU.ID = EGPT.user_id
                        WHERE EGPT.live_class_course_id = $1;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                        db_result_live_class_user_details = await connection.fetch(q, course_id)

                    for live_class_user_detail in db_result_live_class_user_details:
                        body = '''
                            <p>Dear %s,</p><br>
                            <p>We hope this email finds you well.</p>
                            <p>We are writing to inform you that the following Live Class has been rescheduled:</p><br>
                            <table border="1" cellspacing="0" cellpadding="5">
                                <thead>
                                    <tr>
                                        <th>S.No.</th>
                                        <th>Class Name</th>
                                        <th>Scheduled Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>1</td>
                                        <td>%s</td>
                                        <td>%s</td>
                                    </tr>
                                </tbody>
                            </table><br>
                            <p>Happy Learning!</p>
                            <p>Best Regards,</p>
                            <p>%s Team</p>
                            ''' % (live_class_user_detail['user_name'], live_class_name, live_class_start_date.strftime("%d %B %Y, %I:%M %p"), self.eg_hosttable_meta['name_brand'])

                        ds_userdetails = {
                            'generic_mail_subject': 'Alert! Live Class rescheduled',
                            'generic_mail_body': body,
                            'user_id': live_class_user_detail['user_id']
                        }
                        await sendMailNotification( self.settings['pool'], self.eg_hosttable_prefix, "GENERIC_MAIL", "USER", ds_userdetails)

                # Send notification to users in background
                async def slave():
                    notification_title = '📢 Your Class (%s) Re-scheduled' % live_class_name
                    notification_body = '📅 To Date: %s\n⏰ Duration: %s minute%s' % (live_class_start_date.strftime("%d %b, %I:%M %p"), time_durations, 's' if int(time_durations) > 1 else '')
                    await sendNotificationToClassroom(self.settings['pool'], course_id, notification_title, notification_body, '1')
                asyncio.ensure_future(slave())
            return self.write_api_response(1)


        elif action == 'get_attendee_students_data':
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EU.user_name, EU.user_email, SCAD.date_created::TEXT
                    FROM eg_zoom_scheduled_class_attendee_data AS SCAD
                    INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.ID = SCAD.zoom_schedule_id
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    INNER JOIN eg_%s_users AS EU ON EU.ID = SCAD.attendee_user_id
                    WHERE SLC.ID = $1 AND LCC.origin_wl_id = $2;
                    ''' % self.eg_hosttable_prefix
                db_result_attendee_data = await connection.fetch(q, live_class_schedule_id, self.eg_hosttable_prefix)
            response_attendee_data = [[_['user_name'], _['user_email'], _['date_created']] for _ in db_result_attendee_data]
            return self.write_api_response(response_attendee_data)

        elif action == 'add_new_live_class_course':
            course_name = self.get_body_argument('course_name')
            original_price = int(self.get_body_argument('original_price'))
            current_price = int(self.get_body_argument('current_price'))
            lang_code = int(self.get_body_argument('lang_code'))
            l2_id = int(self.get_body_argument('l2_id'))
            start_date = self.get_body_argument('start_date')
            end_date = self.get_body_argument('end_date')
            about_course = self.get_body_argument('about_course')
            total_subjects_count = int(self.get_body_argument('total_subjects_count'))
            enable_disable_subjects = int(self.get_body_argument('enable_disable_subjects'))
            raw_file_course_image = self.request.files.get("course_image_mobile", None)
            raw_file_course_desktop_image = self.request.files.get("course_image_desktop", None)


            # Convert date_start and date_end into a format acceptable by postgresql
            start_date = parser.parse(start_date)
            end_date = parser.parse(end_date)

            course_desc = {
                'subjects': dict(),
                'about': about_course
            }
            if enable_disable_subjects:
                for subject_idx in range(total_subjects_count):
                    subject_id = uuid4().hex
                    course_desc['subjects'][subject_id] = [self.get_body_argument('subject_name_%s' % str(subject_idx + 1)), self.get_body_argument('teacher_name_%s' % str(subject_idx + 1))]

            if raw_file_course_image is not None:
                file_path_course_image = saveImageFileUsingFileHandle("live_class_course_images", self.eg_hosttable_prefix, raw_file_course_image[0])

            if raw_file_course_desktop_image is not None:
                file_path_course_desktop_image = saveImageFileUsingFileHandle("live_class_course_images", self.eg_hosttable_prefix, raw_file_course_desktop_image[0])

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_live_class_courses (course_name, description, origin_wl_id, scheduler_user_id, l2_id, lang_code, course_logo_mobile, orig_price, curr_price, active, course_start_date, course_end_date, course_logo_desktop)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13);
                        '''
                    if await connection.execute(q, course_name, escape.json_encode(course_desc), self.eg_hosttable_prefix, self.current_user, l2_id, lang_code, file_path_course_image, original_price, current_price, False, start_date, end_date, file_path_course_desktop_image):
                        return self.write_api_response(1)
            return self.write_api_response("", False, "Something went wrong!")

        elif action == "get_existing_courses":
            page = int(self.get_body_argument('page_id', 1))
            max_rows_per_page = 15
            offset = (page - 1) * max_rows_per_page
            # Get exam filter args
            exam_filter_level = self.get_body_argument('exam_filter_level', None)
            if exam_filter_level is not None:
                exam_filter_level = int(exam_filter_level)
                exam_filter_level_id = int(self.get_body_argument("exam_filter_level_id"))
            # Get video name args
            course_name = self.get_body_argument('course_name', None)

            # Start preparing the optional query args structure
            optional_argument_start_idx = 4
            optional_q, optional_q_args = [], []
            # Add optional fiter "exam_filter_level"
            if exam_filter_level is not None:
                q = "L%s.ID = $%s" % (exam_filter_level, len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append(exam_filter_level_id)
            # Add optional fiter "course_name"
            if course_name is not None:
                q = "LCC.course_name ILIKE $%s" % (len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append("%%%s%%" % course_name.strip())

            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT LCC.ID, LCC.course_name, LCC.l2_id, LCC.orig_price::FLOAT, LCC.curr_price::FLOAT, LCC.active, LCC.date_created::TEXT, LCC.course_start_date::TEXT, LCC.course_end_date::TEXT, LCC.course_logo_mobile, LCC.course_logo_desktop, LCC.demo_video_thumbnail_preview_url, LCC.lang_code, (ARRAY_AGG(COALESCE(LL2.exam_name, L2.exam_name)))[1] AS l2_name, COUNT(1) OVER() AS total_row_count, COUNT(SLC.ID) AS live_classes_count
                    FROM eg_live_class_courses AS LCC
                    LEFT JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                    INNER JOIN eg_exams AS L2 ON L2.ID = LCC.l2_id
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE LCC.origin_wl_id = $1 %s
                    GROUP BY LCC.ID
                    ORDER BY date_created DESC
                    LIMIT $2 OFFSET $3;
                    ''' % (self.eg_hosttable_prefix, mod_optional_q)
                db_result_courses = await connection.fetch(q, self.eg_hosttable_prefix, max_rows_per_page, offset, *optional_q_args)
            response_ds = {
                'lcco_base_price' : float(os.getenv('LIVE_CLASS_COURE_BASE_PRICE')),
                'max_row_per_page' : max_rows_per_page,
                'count': db_result_courses[0]['total_row_count'] if db_result_courses else 0,
                'courses_data': [
                    [
                        row['id'],
                        row['course_name'],
                        row['orig_price'],
                        row['curr_price'],
                        row['active'],
                        row['l2_name'],
                        "/tests/%s/%s" % (row['l2_id'], seo_transform(row['l2_name'])),
                        row['date_created'],
                        row['course_logo_mobile'],
                        row['demo_video_thumbnail_preview_url'],
                        row['lang_code'],
                        row['course_start_date'],
                        row['course_end_date'],
                        row['live_classes_count'],
                        row['course_logo_desktop']
                    ] for row in db_result_courses
                ],
            }
            return self.write_api_response(response_ds)

        elif action == "get_course_details":
            course_id = int(self.get_body_argument('course_id'))

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT description FROM eg_live_class_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_description = await connection.fetchval(q, course_id, self.eg_hosttable_prefix)

                # Get scheduled classes data
                q = '''
                    SELECT SLC.ID, SLC.lecture_name, SLC.meeting_scheduled_date::TEXT, SLC.date_created::TEXT, EU.user_name, SLC.subject_id,
                        (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW()))) AS is_schedule_active,
                        SLC.duration_minutes, SLC.recording_enabled, SLC.dropbox_recorded_video_id IS NOT NULL AS dropbox_video_available, COUNT(1) OVER() AS total_row_count
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    INNER JOIN eg_%s_users AS EU ON EU.ID = SLC.scheduler_user_id
                    WHERE LCC.origin_wl_id = $1 AND SLC.course_id = $2
                    ORDER BY date_created DESC;
                    ''' % self.eg_hosttable_prefix
                db_result_scheduled_classes = await connection.fetch(q, self.eg_hosttable_prefix, course_id)

            response_ds = {
                'course_description': course_description,
                'count' : db_result_scheduled_classes[0]['total_row_count'] if db_result_scheduled_classes else 0,
                'scheduled_live_classes_data' : [
                    [
                        _['id'],
                        _['lecture_name'],
                        _['meeting_scheduled_date'],
                        _['duration_minutes'],
                        _['date_created'],
                        _['dropbox_video_available'],
                        _['recording_enabled'],
                        _['is_schedule_active'],
                        _['user_name'],
                        _['subject_id']
                    ] for _ in db_result_scheduled_classes
                ]
            }
            return self.write_api_response(response_ds)

        elif action == 'save_edited_live_class_course_details':
            course_id   = int(self.get_body_argument("course_id"))
            course_name = self.get_body_argument("course_name")
            curr_price  = float(self.get_body_argument("curr_price"))
            orig_price  = float(self.get_body_argument("orig_price"))
            is_active   = self.get_body_argument("is_active") == "1"
            previous_course_banner_img_path = self.get_body_argument("previous_course_banner_img_path", None)
            raw_file_course_image = self.request.files.get("course_banner_image", None)
            previous_course_desktop_banner_img_path = self.get_body_argument("previous_course_desktop_banner_img_path", None)
            raw_file_course_desktop_image = self.request.files.get("course_banner_desktop_image", None)
            additional_q = ""
            arguments_list = [course_name, curr_price, orig_price, is_active, self.eg_hosttable_prefix, course_id]
            query_argument_count = 6
            response_file_path = dict()

            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_live_class_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Editing not allowed as this course is not owned by you.")

                if course_name == 'Previous scheduled classes':
                    return self.write_api_response("", False, "You are not allowed to rename this course.")

                if raw_file_course_image is not None:
                    query_argument_count += 1
                    file_path_course_image = saveImageFileUsingFileHandle("live_class_course_images", self.eg_hosttable_prefix, raw_file_course_image[0])
                    additional_q += ", course_logo_mobile = $%s" % query_argument_count
                    arguments_list.append(file_path_course_image)
                    response_file_path['mobile_logo'] = file_path_course_image
                    if previous_course_banner_img_path:
                        image_file_name = previous_course_banner_img_path.split("/")[-1]
                        if image_file_name != "null":
                            deleteImageFileUsingIdFilename('live_class_course_images', self.eg_hosttable_prefix, image_file_name)

                if raw_file_course_desktop_image is not None:
                    query_argument_count += 1
                    file_path_course_image = saveImageFileUsingFileHandle("live_class_course_images", self.eg_hosttable_prefix, raw_file_course_desktop_image[0])
                    additional_q += ", course_logo_desktop = $%s" % query_argument_count
                    arguments_list.append(file_path_course_image)
                    response_file_path['desktop_logo'] = file_path_course_image
                    if previous_course_desktop_banner_img_path:
                        image_file_name = previous_course_desktop_banner_img_path.split("/")[-1]
                        if image_file_name != "null":
                            deleteImageFileUsingIdFilename('live_class_course_images', self.eg_hosttable_prefix, image_file_name)

                # Update course details
                async with connection.transaction():
                    q = '''
                        UPDATE eg_live_class_courses
                        SET course_name = $1, curr_price =  $2, orig_price = $3, active = $4 %s
                        WHERE origin_wl_id = $5 AND ID = $6;
                        ''' % additional_q
                    await connection.execute(q, *arguments_list)
            if raw_file_course_image is not None or raw_file_course_desktop_image is not None:
                return self.write_api_response(response_file_path)
            return self.write_api_response(1)

        elif action == 'delete_live_class_course':
            async def getRecordedVideosUsageInVideoCourse(connection, course_id, scheduled_live_class_id):
                '''
                Check if the included live class videos are used in any video course.
                    We don't do a check of "origin_wl_id" on table "eg_video_courses" because there can be courses created by other client where current client's videos are getting used, which we wouldn't want to miss out in the usage details.
                    And no need to worry about the case of security because before passing "course_id" to "getOwnedVideosUsageInVideoCourse()" we have already verified that the "course_id" is owned by the current client.

                Also do note that we will be directly basing our live class video delete queries from the ids received in this query.
                Therefore be very careful while updating this query in future.

                Disclaimer: The query was originally written to delete the Live Class course directly. Then we later modified to delete only the live class that is available in the live class course.
                            So we added the concept of 2 variables "q_args" and "live_class_id_sub_query".
                            We tried to include the logic in this only because it was similar to deleting the course and would prevent repeating the code.

                '''
                q_args, dropbox_video_id_sub_query = [course_id, self.eg_hosttable_prefix], '''
                    SELECT SLC.ID
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    WHERE SLC.course_id = $1 AND LCC.origin_wl_id = $2
                    '''
                if scheduled_live_class_id is not None:
                    dropbox_video_id_sub_query += " AND SLC.ID = $3"
                    q_args.append(scheduled_live_class_id)
                q = '''
                    SELECT VC.ID AS course_id, VC.course_name, ARRAY_AGG(CDV.linked_live_class_schedule_id) AS scheduled_live_class_ids
                    FROM eg_video_courses AS VC
                    INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                    INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                    WHERE CDV.linked_live_class_schedule_id IN (%s)
                    GROUP BY VC.ID;
                    ''' % dropbox_video_id_sub_query
                db_result_video_in_courses_usage = await connection.fetch(q, *q_args)
                videos_usage_insight = dict()
                for video_course_data in db_result_video_in_courses_usage:
                    videos_usage_insight[video_course_data['course_id']] = {
                        "course_name": video_course_data['course_name'],
                        "scheduled_live_class_ids": video_course_data['scheduled_live_class_ids']
                    }
                return videos_usage_insight
            sub_action = self.get_body_argument("sub_action")
            delete_course_id = int(self.get_body_argument("course_id"))
            # "scheduled_live_class_id" is an optional field in POST. When its not present it implies that course deletion is happening and later we will selectively pick live class ids in the course id using "getRecordedVideosUsageInVideoCourse()".
            # And when "scheduled_live_class_id" is present, it implies that only a particular video deletion is happening.
            no_course_deletion_only_selected_live_class_id_to_delete = self.get_body_argument("scheduled_live_class_id", None)
            if no_course_deletion_only_selected_live_class_id_to_delete is not None:
                no_course_deletion_only_selected_live_class_id_to_delete = int(no_course_deletion_only_selected_live_class_id_to_delete)
            # Basic checks to be done independant of delete "sub_action". That is why we are doing it here.
            async with self.settings['pool'].acquire() as connection:

                if no_course_deletion_only_selected_live_class_id_to_delete:
                    q = '''
                        SELECT SCAD.attendee_user_id, SLC.is_free, SLC.scheduler_user_id, (SLC.zoom_account_id IS NOT NULL AND SLC.host_explicitly_ended_meeting IS NULL) AS is_meeting_active
                        FROM eg_zoom_scheduled_live_classes AS SLC
                        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                        LEFT JOIN eg_zoom_scheduled_class_attendee_data AS SCAD ON SCAD.zoom_schedule_id = SLC.ID
                        WHERE SLC.ID = $1 AND LCC.origin_wl_id = $2;
                        '''
                    db_result_schedule_class_data = await connection.fetchrow(q, no_course_deletion_only_selected_live_class_id_to_delete, self.eg_hosttable_prefix)
                    if not db_result_schedule_class_data:
                        return self.write_api_response('', False, "Invalid Schedule!")
                    if db_result_schedule_class_data['is_free'] and db_result_schedule_class_data['attendee_user_id'] is not None:
                        return self.write_api_response('', False, "You are not authorized to delete a free class that students have attended!")
                    if self.access_level == 7 and db_result_schedule_class_data['scheduler_user_id'] != self.current_user:
                        return self.write_api_response('', False, "You are not authorized to delete this class!")
                    if db_result_schedule_class_data['is_meeting_active']:
                        return self.write_api_response('', False, "You can't delete this class, class is active now!")
                else:
                    # Check if the course id is owned by the user. This is important from the API security point of view.
                    q = "SELECT COUNT(1) FROM eg_live_class_courses WHERE ID = $1 AND origin_wl_id = $2;"
                    course_owned_by_domain = (await connection.fetchval(q, delete_course_id, self.eg_hosttable_prefix)) == 1
                    if not course_owned_by_domain:
                        return self.write_api_response("", False, "This course cannot be deleted as it is not owned by you.")
                    # Make sure that no-user has purchased the course.
                    q = "SELECT COUNT(1) FROM eg_%s_payment_transactions WHERE live_class_course_id = $1;" % self.eg_hosttable_prefix
                    course_purchased_by_user = (await connection.fetchval(q, delete_course_id)) >= 1
                    if course_purchased_by_user:
                        return self.write_api_response("", False, "This course cannot be deleted as it has been purchased by a user.")

                    q = "SELECT COUNT(1) FROM eg_live_class_courses WHERE ID = $1 AND course_name = $2 AND origin_wl_id = $3;"
                    check_default_course = await connection.fetchval(q, delete_course_id, 'Previous scheduled classes', self.eg_hosttable_prefix)
                    if check_default_course:
                        return self.write_api_response("", False, "You are not allowed to delete this course.")
                # Get course usage insight
                videos_usage_insight = await getRecordedVideosUsageInVideoCourse(connection, delete_course_id, no_course_deletion_only_selected_live_class_id_to_delete)
            if sub_action == "step_1_check_usage_in_video_course":
                # We need to filter the current course id from the obtained one before sending back the response, as the front-end will be making
                # decisions based on the length of array being sent back in this response.
                response_ds = [course_details['course_name'] for course_id, course_details in videos_usage_insight.items()]
                return self.write_api_response(response_ds)
            elif sub_action == 'step_2_delete_live_class_course':
                '''
                Deletion is performed in 3 steps:
                    1. Delete entries from DB in below tables:
                        > eg_zoom_scheduled_class_attendee_data     : Relevant for both course deletion and "live class only" deletion
                        > eg_scheduled_live_class_network_data      : Relevant for both course deletion and "live class only" deletion
                        > eg_zoom_scheduled_live_classes            : Relevant for both course deletion and "live class only" deletion
                        > eg_live_class_courses                     : Relevant for only course deletion
                        > eg_payment_temp_session                   : Relevant for only course deletion
                        > eg_video_course_and_video_mapping         : Relevant for both course deletion and "live class only" deletion
                        > eg_video_courses_dropbox_videos           : Relevant for both course deletion and "live class only" deletion

                    2. Delete files from Dropbox. It should be noted that if recorded video was a linked video from table "eg_video_courses_dropbox_videos", we will only delete file from dropboxn if user allow and we would delete its entry from table "eg_video_courses_dropbox_videos".

                    3. Remove the dumped course images on server (Relevant for only course deletion)

                It is safest to delete in the above mentioned order because if you choose to delete from dropbox first and after that
                goto the internal database to delete the entries and in case any error comes then we will end up having references for deleted videos from dropbox in our database.
                '''
                skip_deleting_recorded_video_if_used_in_video_course = self.get_body_argument("skip_deleting_recorded_video_if_used_in_video_course", None)
                '''
                It is very important to understand the idea of variable "delete_recorded_video_ids_from_dropbox":
                    • Any id present in it will be deleted from table "eg_zoom_scheduled_live_classes" and "eg_video_courses_dropbox_videos" as well as from Dropbox, which means permanent irrecoverable deletion.

                    • This is different than normal case deletions, because situations can come when we are deleting video from only table "eg_zoom_scheduled_live_classes",
                      whereas the actual video will still remain in table "eg_video_courses_dropbox_videos" and Dropbox. This situation normally happens when the same video
                      is being used in video courses and user chooses to delete it only from current course.

                    • Its for this reason only that when we are only deleting a specific live class and recorded video (when "no_course_deletion_only_selected_live_class_id_to_delete" is not None),
                      the selected recorded video might not necessarily be present in variable "delete_video_ids_from_dropbox", because if it occured in video course
                      we wouldn't want to delete the actual physical copy from "eg_video_courses_dropbox_videos" and Dropbox.
                      Therefore for such cases of explicit single live class and recorded video deleteion we rely on combination of "live_class_id" and "course_id" when deleting from table "eg_zoom_scheduled_live_classes".
                '''
                
                live_class_ids_used_in_video_courses = set()
                for video_course_id in videos_usage_insight:
                    live_class_ids_used_in_video_courses.update(videos_usage_insight[video_course_id]['scheduled_live_class_ids'])

                # STEP 1: Delete entries from database. This is relevant even when "delete_live_class_ids_from_dropbox" is empty.
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                    '''
                    dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
                    if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                        return self.write_api_response("", False, "Dropbox delete configuration not set")

                    # When "no_course_deletion_only_selected_live_class_id_to_delete" is None, it implies that user had selected the course for deletion, and the SQL query for such cases is slighlty different as documented below.
                    async with connection.transaction():
                        # delete video details from video course or related tables, if "skip_deleting_recorded_video_if_used_in_video_course" is None otherwise we will remove live class ids from linked_live_class_schedule_id from table "eg_video_courses_dropbox_videos".
                        if live_class_ids_used_in_video_courses:
                            if skip_deleting_recorded_video_if_used_in_video_course:
                                q = '''
                                    UPDATE eg_video_courses_dropbox_videos
                                    SET linked_live_class_schedule_id = NULL
                                    WHERE linked_live_class_schedule_id = ANY($1::INT[]);
                                    '''
                                await connection.execute(q, live_class_ids_used_in_video_courses)
                            else:
                                q = '''
                                    DELETE FROM eg_video_course_and_video_mapping AS CVM
                                    USING eg_video_courses_dropbox_videos AS CDV
                                    WHERE CDV.ID = CVM.video_id AND CDV.linked_live_class_schedule_id = ANY($1::INT[]);
                                    '''
                                await connection.execute(q, live_class_ids_used_in_video_courses)
                                
                                # Deleting video from analytics table
                                q = '''
                                    DELETE FROM eg_dropbox_video_play_analytics AS DVA
                                    USING eg_video_courses_dropbox_videos AS CDV
                                    WHERE CDV.ID = DVA.video_id AND DVA.origin_wl_id = %s AND CDV.linked_live_class_schedule_id = ANY($1::INT[]);
                                    ''' % self.eg_hosttable_prefix
                                await connection.execute(q, live_class_ids_used_in_video_courses)
                                
                                q = '''
                                    DELETE FROM eg_video_id_global_question_tags_mapping AS VTM
                                    USING eg_video_courses_dropbox_videos AS CDV
                                    WHERE CDV.ID = VTM.video_id AND CDV.linked_live_class_schedule_id = ANY($1::INT[]);
                                    '''
                                await connection.fetch(q, live_class_ids_used_in_video_courses)
                                
                                # In the below query we can directly reference using "delete_video_ids_from_dropbox"
                                q = '''
                                    DELETE FROM eg_video_courses_dropbox_videos
                                    WHERE linked_live_class_schedule_id = ANY($1::INT[]);
                                    '''
                                await connection.execute(q, live_class_ids_used_in_video_courses)
                                
                                # "live_class_ids_used_in_video_courses" data used to allow deleting video from drop box.
                                live_class_ids_used_in_video_courses = set()
                        if no_course_deletion_only_selected_live_class_id_to_delete:
                            # Deleting reference of scheduled live class if exists in attendee table.
                            q = "DELETE FROM eg_zoom_scheduled_class_attendee_data WHERE zoom_schedule_id = $1;"
                            await connection.execute(q, no_course_deletion_only_selected_live_class_id_to_delete)

                            # Deleting reference of scheduled live class if exist in network data table.
                            q = "DELETE FROM eg_scheduled_live_class_network_data WHERE zoom_schedule_id = $1;"
                            await connection.execute(q, no_course_deletion_only_selected_live_class_id_to_delete)

                            q = '''
                                DELETE FROM eg_zoom_scheduled_live_classes WHERE ID = $1
                                RETURNING ID, dropbox_recorded_video_path, dropbox_video_thumbnail_path, multi_quality_data;
                                '''
                            db_result_array_dropbox_video_id_files_info = await connection.fetch(q, no_course_deletion_only_selected_live_class_id_to_delete)

                            # Delete active live class meta value data to free from prevent user login 
                            q = '''
                                DELETE FROM eg_%s_usermeta
                                WHERE meta_key = 'hosting_live_class' 
                                AND meta_value = $1;
                                ''' % self.eg_hosttable_prefix
                            await connection.execute(q, str(no_course_deletion_only_selected_live_class_id_to_delete))
                        else:
                            # Deleting reference of live class course if exist in payment temp session table.
                            q = "DELETE FROM eg_%s_payment_temp_session WHERE live_class_course_id = $1;" % self.eg_hosttable_prefix
                            await connection.execute(q, delete_course_id)

                            # Deleting reference of scheduled classes if exist in attendees data table.
                            q = '''
                                DELETE FROM eg_zoom_scheduled_class_attendee_data AS SCAD
                                USING eg_zoom_scheduled_live_classes AS SLC
                                WHERE SLC.ID = SCAD.zoom_schedule_id AND course_id = $1;
                                '''
                            await connection.execute(q, delete_course_id)
                            
                            # Deleting reference of scheduled classes if exist in network data table.
                            q = '''
                                DELETE FROM eg_scheduled_live_class_network_data AS SCAD
                                USING eg_zoom_scheduled_live_classes AS SLC
                                WHERE SLC.ID = SCAD.zoom_schedule_id AND course_id = $1;
                                '''
                            await connection.execute(q, delete_course_id)

                            # Delete active live classes meta value data to free from prevent user login 
                            q = '''
                                DELETE FROM eg_%s_usermeta
                                WHERE meta_key = 'hosting_live_class' 
                                AND meta_value IN 
                                    (SELECT SLC.ID::TEXT
                                    FROM eg_zoom_scheduled_live_classes AS SLC
                                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                                    WHERE LCC.ID = $1 AND LCC.origin_wl_id = $2);
                                ''' % self.eg_hosttable_prefix
                            await connection.execute(q, delete_course_id, self.eg_hosttable_prefix)


                            # Remove classes scheduled in a course.
                            q = '''
                                DELETE FROM eg_zoom_scheduled_live_classes WHERE course_id = $1
                                RETURNING ID, dropbox_recorded_video_path, dropbox_video_thumbnail_path, multi_quality_data;
                                '''
                            db_result_array_dropbox_video_id_files_info = await connection.fetch(q, delete_course_id)

                            # Finally delete the course entry from main table
                            q = '''
                                DELETE FROM eg_live_class_courses 
                                WHERE ID = $1 AND  origin_wl_id = $2
                                RETURNING course_logo_desktop, course_logo_mobile;
                                '''
                            course_logo = await connection.fetchrow(q, delete_course_id, self.eg_hosttable_prefix)


                # STEP 2: Delete files from Dropbox if "db_result_array_dropbox_video_id_files_info" is not empty.
                if len(db_result_array_dropbox_video_id_files_info):
                    '''
                    Prepare the paths to delete. Also we are pre-pending the dropbox app root path to the paths obtained from
                    DB as the app responsible for deleting the file is folder independant.
                    '''
                    dropbox_files_to_delete, dropbox_path_config = set(), getDropboxAppsBasePaths()
                    for db_row in db_result_array_dropbox_video_id_files_info:
                        # used to prevent delete recording video if "skip_deleting_recorded_video_if_used_in_video_course" is not True.
                        if db_row['id'] not in live_class_ids_used_in_video_courses:
                            if db_row['dropbox_recorded_video_path']:
                                dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + db_row['dropbox_recorded_video_path'])
                            if db_row['dropbox_video_thumbnail_path']:
                                dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + db_row['dropbox_video_thumbnail_path'])
                            if db_row['multi_quality_data']:
                                # Delete multiple quality videos from dropbox as well if available
                                multi_quality_data = escape.json_decode(db_row["multi_quality_data"])
                                for video_data in multi_quality_data:
                                    dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + video_data[2])
                    if dropbox_files_to_delete:
                        # Delete video files and thumbnails from dropbox
                        async with aiohttp.ClientSession() as session:
                            url = "https://api.dropboxapi.com/2/files/delete_batch"
                            req_headers = {
                                'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                            }
                            data = {
                                "entries": [
                                    {
                                        "path": file_path
                                    }
                                    for file_path in dropbox_files_to_delete
                                ]
                            }
                            resp = await session.post(url, json=data, headers=req_headers)
                            resp_json = await resp.json()
                            if "error" in resp_json:
                                raise Exception("Unknown delete error")
                    # Again course image should only be deleted when its the case of course deletion that gets decided by "no_course_deletion_only_selected_live_class_id_to_delete"
                    if no_course_deletion_only_selected_live_class_id_to_delete is None:
                        # STEP 3: Remove the dumped course images on server (Remove the starting slash in image path when making OS calls from DB image paths)
                        if course_logo['course_logo_desktop']:
                            # We are checking for existence becasue desktop image is optional right now
                            course_logo_desktop = course_logo['course_logo_desktop'].lstrip("/")
                            os.remove(course_logo_desktop)
                        course_logo_mobile = course_logo['course_logo_mobile'].lstrip("/")
                        os.remove(course_logo_mobile)
            return self.write_api_response(1)

        elif action == 'finalize_temp_uploaded_demo_video':
            course_id = int(self.get_body_argument("course_id"))
            demo_video_data = escape.json_decode(self.get_body_argument("demo_video_data"))
            video_duration = float(demo_video_data['video_duration'])
            dropbox_video_file_path = demo_video_data['dropbox_video_file_path']
            dropbox_video_file_id = demo_video_data['dropbox_video_file_id']
            dropbox_thumbnail_file_path = demo_video_data['dropbox_thumbnail_file_path']
            dropbox_thumbnail_file_id = demo_video_data['dropbox_thumbnail_file_id']
            demo_video_title = demo_video_data['demo_video_title']

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                    '''
                dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
            if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                return self.write_api_response("", False, "Upload video configuration not set")

            # Move files to permanent dropbox location and return thumbnail preview URL
            dropbox_video_thumbnail_preview_url = None
            async with aiohttp.ClientSession() as session:
                dropbox_path_config = getDropboxAppsBasePaths()
                for dropbox_file_path in [dropbox_video_file_path, dropbox_thumbnail_file_path]:
                    url = "https://api.dropboxapi.com/2/files/move_v2"
                    req_headers = {
                        'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                    }
                    data = {
                        "from_path": dropbox_path_config["dropbox_base_path_temp_folder"] + dropbox_file_path,
                        "to_path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_file_path
                    }
                    resp = await session.post(url, json=data, headers=req_headers)
                    resp_json = await resp.json()
                # Create thumbnail preview URL
                url = "https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings"
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                data = {
                    "path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_thumbnail_file_path
                }
                async with session.post(url, json=data, headers=req_headers) as resp:
                    resp_json = await resp.json()
                    if "error" in resp_json:
                        if "shared_link_already_exists" in resp_json["error"]:
                            dropbox_video_thumbnail_preview_url = resp_json["error"]["shared_link_already_exists"]["metadata"]["url"].replace("?dl=0", "?dl=1")
                        else:
                            raise Exception("Unknown file sharing error")
                    else:
                        dropbox_video_thumbnail_preview_url = resp_json["url"].replace("?dl=0", "?dl=1")

            demo_video_file_ds = [demo_video_title, video_duration]
            demo_video_thumbnail_ds = [dropbox_thumbnail_file_id, dropbox_thumbnail_file_path]

            # Update the demo video in DB
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_live_class_courses
                        SET dropbox_demo_video_file_path = $1, dropbox_demo_video_file_id = $2, demo_video_file_ds = $3, demo_video_thumbnail_preview_url = $4, demo_video_thumbnail_ds = $5
                        WHERE ID = $6 AND origin_wl_id = $7;
                        '''
                    await connection.fetchval(q, dropbox_video_file_path, dropbox_video_file_id, escape.json_encode(demo_video_file_ds), dropbox_video_thumbnail_preview_url, escape.json_encode(demo_video_thumbnail_ds), course_id, self.eg_hosttable_prefix)
                return self.write_api_response(dropbox_video_thumbnail_preview_url)

        elif action == 'get_demo_video_data_by_course_id':
            course_id = int(self.get_body_argument('course_id'))
            # In the below query a given video can only be accessed if its owned by the domain.
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.demo_video_file_ds, x2.dropbox_demo_video_file_path
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT demo_video_file_ds, dropbox_demo_video_file_path
                        FROM eg_live_class_courses
                        WHERE ID = $1 AND origin_wl_id = $2
                    ) AS x2;
                    '''
                db_row_dropbox_data = await connection.fetchrow(q, course_id, self.eg_hosttable_prefix)
            if db_row_dropbox_data is None:
                return self.write_api_response("", False, "Invalid course id")

            demo_video_file_data = escape.json_decode(db_row_dropbox_data['demo_video_file_ds'])
            # Get temporary share link for the video
            dropbox_temp_link = await getDropboxTempLink(db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], db_row_dropbox_data['dropbox_demo_video_file_path'])
            if not dropbox_temp_link:
                return self.write_api_response('', False, 'Something Went Wrong')

            response_ds = {
                'duration_seconds': demo_video_file_data[1],
                'container_format': db_row_dropbox_data['dropbox_demo_video_file_path'].rsplit(".", 1)[1],
                'temp_link': dropbox_temp_link
            }
            return self.write_api_response(response_ds)

        elif action == 'change_live_class_schedule_free_status':
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            course_id = int(self.get_body_argument('course_id'))
            updated_live_class_status = True if self.get_body_argument('updated_live_class_status', None) == 'true' else None

            async with self.settings['pool'].acquire() as connection:
                # Checking if course is owned by the client.
                q = "SELECT COUNT(1) FROM eg_live_class_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Updation not allowed as this course is not owned by you.")

                max_allowed_classes = 2    # Number classes allowed to mark free in per course.
                if self.eg_hosttable_prefix not in [2469] and updated_live_class_status:
                    # Maximum free classes in single course limit removed as per request from client socialwelfare.teachpro.live (2469)
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_zoom_scheduled_live_classes
                        WHERE course_id = $1 AND is_free;
                        '''
                    classes_allowed_in_course_or_subject = await connection.fetchval(q, course_id)
                    if classes_allowed_in_course_or_subject >= max_allowed_classes:
                        return self.write_api_response("", False, "Maximum %s classes are allowed to mark free in a course." % max_allowed_classes)

                async with connection.transaction():
                    q = "UPDATE eg_zoom_scheduled_live_classes SET is_free = $1 WHERE ID = $2;"
                    await connection.execute(q, updated_live_class_status, live_class_schedule_id)
            return self.write_api_response(1)

        else:
            return self.write_api_response("", False, "Invalid action")


class CustomizeWebPages(BaseHandler):
    def initialize(self):
        # Below dicitionay does the task of converting incoming values of visibility from frontend
        # To internally used DB values. It is to make sure that no incoming integer directly gets updated into the database.
        self.article_visibility_name_value_mapping = {
            'published': 9,
            'in_review': 7,
            'archived': 5
        }

    @userAccessByRole
    async def get(self):
        action = self.get_argument("action")
        sub_action = self.get_argument("sub_action", None)

        if action == 'render_customize_homepage':
            if self.access_level < 6:
                return self.render("wl_admin/customize_website/homepage.html", rdata=self.eg_hosttable_meta)
            else:
                raise HTTPError(403, "Not admin authenticated")

        elif action == 'render_customize_exampage':
            return self.render("wl_admin/customize_website/l2_singlepage.html", rdata = self.eg_hosttable_meta)

        elif action == 'render_customize_login_signup_page':
            return self.render("wl_admin/customize_website/customize_login_signup.html", rdata=self.eg_hosttable_meta)
        
        elif action == 'render_app_customization_page':
            return self.render("wl_admin/customize_website/app_customization.html", rdata=self.eg_hosttable_meta)


        ##################### Customize Exampage #####################
        if action == "customize_exampage":
            if sub_action == "get_l2_single_desc":
                exam_name = self.get_argument('exam_name', None)
                page = int(self.get_argument('page'))
                max_items_per_page = 20
                offset = (page - 1) * max_items_per_page
                optional_q, optional_q_args = list(), list()
                optional_argument_start_idx = 1 if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id'] else 2
                response_ds = {
                    'count':0,
                    'l2_info': [],          # [[l0_name, l1_name, l2_name, l2_id], ...]
                    'base_folder': None     # Base folder path. This is sent so that the client app can automatically form the URL of the JSON
                }

                ###################################################
                # CASE: exam_name
                if exam_name:
                    q = "(L0.exam_name ILIKE ${0} OR L1.exam_name ILIKE ${0} OR L2.exam_name ILIKE ${0})".format(len(optional_q_args) + optional_argument_start_idx)
                    exam_name = '%'+exam_name+'%'
                    optional_q.append(q); optional_q_args.append(exam_name)

                # Merge the cases
                optional_q = ' AND '.join(optional_q)
                mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
                ###################################################

                if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                    # This code block executes in case of priviledge client and sends data of all the L2s
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                            SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L2.ID AS l2_id, COUNT(1) OVER() AS total_count, COUNT(EEAD.ID) AS article_count, L2.show_article_individually, MAX(EEAD.last_update::TEXT) AS last_update, L2.extra_exam_data
                            FROM eg_exams AS L2
                            INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                            INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                            LEFT JOIN eg_l2_exam_article_data AS EEAD ON EEAD.l2_id = L2.ID
                            %s
                            GROUP BY L2.ID, L1.ID, L0.ID
                            ORDER BY last_update DESC NULLS LAST
                            LIMIT %s OFFSET %s;
                            ''' % (mod_optional_q, max_items_per_page, offset)
                        res = await connection.fetch(q, *optional_q_args)

                    response_ds['priviledge_client'] =  True
                    response_ds['l2_info'] = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l2_id'], _['article_count'], _['show_article_individually'], _['last_update'], _['extra_exam_data']] for _ in res]

                else:
                    # Below code block executes in case of other WL clients and follows old convention of sending JSON files location.
                    # For filling existing L2 Single Description
                    # Get all the json files in the folder

                    folder_name = "%s/%s" % (os.getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH"), self.eg_hosttable_prefix)
                    response_ds['base_folder'] = "/" + folder_name   # Baclslask is appended to conform with URL standards

                    if os.path.exists(folder_name):
                        l2_files = os.listdir(folder_name)
                        l2_ids = [int(l2f.split('.')[0]) for l2f in l2_files]
                        async with self.settings['pool'].acquire() as connection:
                            async with connection.transaction():
                                q = '''
                                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L2.ID AS l2_id, COUNT(1) OVER() AS total_count
                                    FROM eg_exams AS L2
                                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                                    %s AND L2.id = ANY($1::int[])
                                    LIMIT %s OFFSET %s;
                                    ''' % (mod_optional_q, max_items_per_page, offset)
                                res = await connection.fetch(q, l2_ids, *optional_q_args)

                        response_ds['priviledge_client'] =  False
                        response_ds['l2_info'] = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l2_id']] for _ in res]

                response_ds['count'] = res[0]['total_count'] if res else 0
                return self.write_api_response(response_ds)

            elif sub_action == "get_l2_single_page_url":
                # When user clicks to show the existing L@ single page, this function returns the L2 page URL
                # after applying the SEO transform
                l2_id = self.get_argument('l2_id')
                l2_name = self.get_argument('l2_name')
                return self.write_api_response("/tests/%s/%s" % (l2_id, seo_transform(l2_name)))

            elif sub_action == "get_articles_data":
                # This sub_action gets all the articles in current
                l2_id = self.get_argument('l2_id', None)
                article_id = self.get_argument('article_id', None)

                if l2_id:
                    l2_id = int(l2_id)

                    async with self.settings['pool'].acquire() as connection:
                        # Get all articles available in the L2
                        q = '''
                            SELECT ID, post_title, visibility::INT, last_update::TEXT, COUNT(1) OVER() AS total_row_count, post_url_slug
                            FROM eg_l2_exam_article_data
                            WHERE l2_id = $1 AND visibility != 3
                            ORDER BY popularity;
                            '''
                        db_result_articles_data = await connection.fetch(q, l2_id)

                    response_ds = dict()
                    response_ds['paged_results'] = [[_['id'], _['post_title'], _['visibility'], _['last_update'], _['post_url_slug']] for _ in db_result_articles_data]

                if article_id:
                    article_id = int(article_id)
                    async with self.settings['pool'].acquire() as connection:
                        # Get details of the article
                        q = '''
                            SELECT post_title, post_sidebar_title, post_body, meta_tags_data, post_url_slug, seo_post_title
                            FROM eg_l2_exam_article_data
                            WHERE ID = $1;
                            '''
                        db_result_articles_data = await connection.fetchrow(q, article_id)

                    response_ds = [db_result_articles_data['post_title'], db_result_articles_data['post_sidebar_title'], db_result_articles_data['post_body'], db_result_articles_data['meta_tags_data'], db_result_articles_data['post_url_slug'], db_result_articles_data['seo_post_title']]
                return self.write_api_response(response_ds)

            elif sub_action == 'get_faq_data':
                if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                    raise HTTPError(403, "Not priviledged domain authenticated")

                # This action gets all the faq data in current l2
                l2_id = int(self.get_argument('l2_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT faq_data FROM eg_exams WHERE ID = $1;"
                    faq_data = await connection.fetchval(q, l2_id)
                return self.write_api_response(faq_data)
                      
            elif sub_action == 'get_meta_tag_data_for_client':
                l2_id = int(self.get_argument('l2_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT meta_tag_data FROM eg_%s_exam_subscription WHERE ID = $1;" % self.eg_hosttable_prefix
                    meta_tag_data = await connection.fetchval(q, l2_id)
                return self.write_api_response(meta_tag_data)
        ##################### Customize Homepage #####################
        elif action == "customize_homepage":
            if sub_action == 'banner':
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='homepage_banner';"
                        res = await connection.fetchval(q, self.eg_hosttable_prefix)
                return self.write(res)

            elif sub_action == 'homepage_title':
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='homepage_title';"
                    homepage_title = await connection.fetchval(q, self.eg_hosttable_prefix)
                    response_ds = {
                        'homepage_title': homepage_title
                    }
                return self.write_api_response(response_ds)

            elif sub_action == 'slider':
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='homepage_slider';"
                        res = await connection.fetchval(q, self.eg_hosttable_prefix)
                return self.write(res)

            elif sub_action == 'masthead':
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='homepage_masthead';"
                        res = await connection.fetchval(q, self.eg_hosttable_prefix)
                        res = {'meta': res, 'eg_uc': self.settings['homepage_masthead_users_count']}
                return self.write(res)

            elif sub_action == 'background_color':
                meta_keys = ['custom_header_color_code', 'custom_footer_color_code']
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT meta_key, meta_value
                        FROM eg_whitelabel_client_meta
                        WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                        ''' 
                    color_meta_data = await connection.fetch(q, self.eg_hosttable_prefix, meta_keys)
                    response_ds = {_['meta_key'] : _['meta_value'] for _ in color_meta_data}
                return self.write_api_response(response_ds)

            elif sub_action == 'homepage_black_strip':
                # Single Handle for Homapage black strip
                if self.get_argument('get_data', None) is not None:
                    # Used to get the json file_name if exists
                    file_path ="%s.json" % self.eg_hosttable_prefix
                    if os.path.exists("%s/%s" % (os.getenv("HOMEPAGE_BLACK_STRIP_PATH"), file_path) ):
                        return self.write_api_response( file_path )
                    else:
                        return self.write_api_response( "", False, "No Json Exists")
                if self.get_argument('add_exam_card', None) is not None:
                    # Used to give info about name, url and tests_count for each exam
                    exam_id = int(self.get_argument('exam_id'))
                    level = int(self.get_argument('level'))
                    async with self.settings['pool'].acquire() as connection:
                        q = "SELECT exam_name FROM eg_exams WHERE ID=$1"
                        name = await connection.fetchval(q, exam_id)
                        q = "SELECT image_url FROM eg_exams WHERE ID=$1;"
                        image_url = await connection.fetchval(q, exam_id)
                    if not image_url:
                        image_url = '/static/images/default_exam.png'       # Set default image

                    if level == 1:
                        url = '/ecatalog/%s/%s' % ( exam_id, seo_transform(name) )
                        data = await L2Details(self.settings['pool'], self.eg_hosttable_prefix, self.current_user, exam_id )
                        tests_count = sum([res[2] for res in data])
                    elif level == 2:
                        url = '/tests/%s/%s' % ( exam_id, seo_transform(name) )
                        async with self.settings['pool'].acquire() as connection:
                            q = '''
                                SELECT COALESCE(
                                    (
                                        SELECT SUM(L5.total) AS tests_available
                                        FROM eg_sections AS L4
                                        INNER JOIN eg_%s_section_subscription AS SS ON SS.ID = L4.ID
                                        INNER JOIN(
                                            SELECT ET.section_id, COUNT(*) AS total
                                            FROM eg_tests AS ET
                                            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                                            WHERE ETM.visibility = 9
                                            GROUP BY ET.section_id
                                        ) AS L5 ON L4.ID = L5.section_id
                                        WHERE L4.exam_id = $1
                                        GROUP BY L4.exam_id
                                    ),
                                    0 )
                                ''' % self.eg_hosttable_prefix
                            tests_count = int(await connection.fetchval(q, exam_id))

                    if not tests_count:
                        return self.write_api_response( "", False, "No Tests inside this Level")
                    return_ds = {
                        "name": name,
                        "url": url,
                        "tests_count": tests_count,
                        "image_url": image_url
                    }
                    return self.write_api_response(return_ds)
        
        ##################### Customize App #####################
        elif action == 'app_theme_color':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                    '''
                db_result_app_theme_custom = await connection.fetch(q, self.eg_hosttable_prefix, ['ft_allow_app_theme_customisation', 'ft_app_theme_color_codes'])
                app_theme_data = dict()
                if db_result_app_theme_custom:
                    app_theme_data = {row['meta_key'] : row['meta_value'] for row in db_result_app_theme_custom}
            return self.write_api_response(app_theme_data)


        ##################### Customize Login Signup Page #####################
        elif action == "customize_login_signup":
            if sub_action == 'get_login_signup_image':
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_login_signup_img_path';"
                    image_location = await connection.fetchval(q, self.eg_hosttable_prefix)
                if image_location is not None:
                    return self.write_api_response(image_location)
                return self.write_api_response('', False, "Image not found!")

            elif sub_action == 'get_login_signup_tag_line_heading':
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_login_signup_tag_line_heading';"
                    tag_line_and_headings = await connection.fetchval(q, self.eg_hosttable_prefix)
                if tag_line_and_headings is not None:
                    return self.write_api_response(tag_line_and_headings)
                return self.write_api_response('', False, "Tag line and Headings not found!")

            elif sub_action == 'get_disable_signup_status':
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_disable_signup';"
                    disable_signup_status = await connection.fetchval(q, self.eg_hosttable_prefix)
                    return self.write_api_response(disable_signup_status > 0)
            elif sub_action == 'customize_signup_form':
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);"
                    signup_fields = await connection.fetch(q, self.eg_hosttable_prefix, ['signup_form_fields', 'ft_allow_signup_customisation'])
                    if signup_fields is not None:
                        signup_data = {data['meta_key'] : data['meta_value'] for data in signup_fields}
                        if not signup_data.get('signup_form_fields'):
                            q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                            signup_fields_keys_data = await connection.fetchval(q,'default_signup_form_fields')
                            signup_data['signup_form_fields'] = signup_fields_keys_data
                        return self.write_api_response(signup_data)
                    else:
                        return self.write_api_response(0)

    @userAccessByRole
    async def post(self):
        def saveJSONFile(file_abspath, fl):
            with open(file_abspath, 'w', encoding='utf-8') as f:
                f.write(escape.json_encode(fl))

        action = self.get_argument('action')
        sub_action = self.get_argument("sub_action", None)

        ##################### Customize Exampage #####################
        if action == "customize_exampage":
            if sub_action == 'update_article_visibility':
                # This sub_action updates visibility for articles in database
                article_id = self.get_argument('article_id')
                article_visibility = self.get_argument('article_visibility')

                # Validate article_id for integer
                if not article_id.isdigit():
                    return self.write_api_response("", False, "Invalid Article ID")
                else:
                    article_id = int(article_id)

                # Validate add convert "article_visibility" for DB use
                if article_visibility not in self.article_visibility_name_value_mapping.keys():
                    return self.write_api_response("", False, "Invalid acticle visibility value")
                else:
                    article_visibility = self.article_visibility_name_value_mapping[article_visibility]

                # Update visibility in database
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_l2_exam_article_data SET visibility = $1, last_update = NOW() AT TIME ZONE 'UTC' WHERE ID = $2 RETURNING ID;"
                        updated = await connection.fetchval(q, article_visibility, article_id)
                    if updated is None:
                        return self.write_api_response("", False, "Something went wrong.")
                    else:
                        return self.write_api_response("", msg="Status Updated")

            elif  sub_action == 'delete_article':
                # delete article in database
                article_id = int(self.get_body_argument('article_id'))
                delete_visibility = 3

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_l2_exam_article_data SET visibility = $1, last_update = NOW() AT TIME ZONE 'UTC' WHERE ID = $2;"
                        await connection.execute(q, delete_visibility, article_id)
                        return self.write_api_response("", msg="Status Updated")

            elif sub_action == 'update_article_visibility_to_all':
                # This sub_action updates visibility for articles in database
                article_id_all = self.get_body_argument('article_id_all')
                article_ids = escape.json_decode(article_id_all)
                article_visibility = self.get_body_argument('article_visibility')

                # Validate add convert "article_visibility" for DB use
                if article_visibility not in self.article_visibility_name_value_mapping.keys():
                    return self.write_api_response("", False, "Invalid acticle visibility value")
                else:
                    article_visibility = self.article_visibility_name_value_mapping[article_visibility]

                # Update visibility in database
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_l2_exam_article_data
                            SET visibility = $1, last_update = NOW() AT TIME ZONE 'UTC'
                            WHERE ID = ANY($2::INT[]);
                            '''
                        updated = await connection.execute(q, article_visibility, article_ids)
                if updated is None:
                    return self.write_api_response("", False, "Something went wrong.")
                else:
                    return self.write_api_response(1)

            elif sub_action == 'update_exam_rating_and_student_count':
                l2_id = int(self.get_argument('l2_id'))
                extra_exam_details = self.get_body_argument('extra_exam_details')
                extra_exam_details = escape.json_decode(extra_exam_details)

                # Update exam rating and selected student count in database
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_exams SET extra_exam_data = $1 WHERE ID = $2;"
                        updated = await connection.execute(q, escape.json_encode(extra_exam_details), l2_id)
                if updated :
                    return self.write_api_response(1)
                else :
                    return self.write_api_response("", False, "Something went wrong.")

            elif sub_action == 'update_exampage_details':
                def saveFile(l2_id, l2_page_data):
                    path = "%s/%s" % (os.getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH"), self.eg_hosttable_prefix)
                    if not os.path.exists( path ):
                        # If folder doesn't exist then create new for this client
                        os.mkdir(path)
                    file_abspath = "%s/%s/%s.json" % (os.getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH"), self.eg_hosttable_prefix, l2_id)
                    with open(file_abspath, 'w', encoding='utf-8') as f:
                        f.write(escape.json_encode({"page_data":l2_page_data}))

                l2_id = int(self.get_body_argument('l2_id'))
                DS = {
                    'meta_data': None,
                    'page_data': []
                }

                slide_ids = escape.json_decode(self.get_body_argument('slide_ids'))
                for sid in slide_ids:
                    DS['page_data'].append({
                        'sidebar_title': self.get_body_argument('exam_sidebar_title_%s' % sid),
                        'card_title': self.get_body_argument('exam_title_%s' % sid),
                        'card_desc': self.get_body_argument('exam_desc_%s' % sid),
                        'seo_post_title': self.get_body_argument('seo_post_title_%s' % sid)
                    })

                seo_data = self.get_body_argument('seo_data', None)
                if seo_data:
                    seo_data = escape.json_decode(seo_data)
                    if seo_data.get('page_title'):
                        DS['page_title'] = seo_data['page_title']
                    if seo_data.get('hide_breadcrumb'):
                        DS['hide_breadcrumb'] = seo_data['hide_breadcrumb']

                DS['meta_data'] = self.get_body_argument('meta_data')

                if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                    # In case of priviledge client update article in database.
                    article_data = DS['page_data'][0]                            # We are taking index zero because in case of priviledge client only one article can be present.
                    article_id = self.get_body_argument('article_id')
                    async with self.settings['pool'].acquire() as connection:
                        async with connection.transaction():
                            if article_id:
                                if article_id.isdigit():
                                    article_id = int(article_id)
                                    # Check if Article_title already exists in the same L2
                                    q = "SELECT COUNT(1) FROM eg_l2_exam_article_data WHERE post_title = $1 AND l2_id = $2 AND ID != $3;"
                                    if await connection.fetchval(q, article_data['card_title'], l2_id, article_id):
                                        return self.write_api_response('', False, 'Article Title "%s" Already Exists' % article_data['card_title'])

                                    # We need to check article ID because it can be blank if new article is being created.
                                    q = '''
                                        UPDATE eg_l2_exam_article_data
                                        SET post_title = $1, post_sidebar_title = $2, post_body = $3, meta_tags_data = $4, seo_post_title = $5, last_update = NOW() AT TIME ZONE 'UTC'
                                        WHERE ID = $6 RETURNING ID;
                                        '''
                                    article_db_id = await connection.fetchval(q, article_data['card_title'], article_data['sidebar_title'], article_data['card_desc'], DS['meta_data'], article_data['seo_post_title'], article_id)

                                else:
                                    return self.write_api_response("", False, "Please provide valid article ID.")

                            else:
                                url_slug = self.get_body_argument('url_slug')
                                # Check if url_slug already exists
                                q = "SELECT COUNT(1) FROM eg_l2_exam_article_data WHERE post_url_slug = $1;"
                                if await connection.fetchval(q, url_slug):
                                    return self.write_api_response('', False, "Article Link Already Exists")

                                # Check if Article_title already exists in the same L2
                                q = "SELECT COUNT(1) FROM eg_l2_exam_article_data WHERE post_title = $1 AND l2_id = $2;"
                                if await connection.fetchval(q, article_data['card_title'], l2_id):
                                    return self.write_api_response('', False, 'Article Title "%s" Already Exists' % article_data['card_title'])

                                q = "SELECT popularity FROM eg_exams WHERE ID = $1;"
                                popularity = await connection.fetchval(q, l2_id)
                                # If no article_id is recieved it means that a new article is being created. For the new article default visibility we are taking as in review.
                                q = '''
                                    INSERT INTO eg_l2_exam_article_data (l2_id, post_title, post_sidebar_title, post_body, meta_tags_data, visibility, popularity, post_url_slug, seo_post_title, last_update)
                                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now() AT TIME ZONE 'UTC')
                                    RETURNING ID;
                                    '''
                                article_db_id = await connection.fetchval(q, l2_id, article_data['card_title'], article_data['sidebar_title'], article_data['card_desc'], DS['meta_data'], 7, popularity, url_slug, article_data['seo_post_title'])

                            if not article_db_id:
                                return self.write_api_response("", False, "Something went wrong, please try again later.")

                            update_type = int(self.get_body_argument('update_type'))
                            # Create a record of user who add/edit the meta_data, page_data and seo_data of the L2 Single Page .
                            q = "INSERT INTO eg_tracking_l2_single_page_details (l2_id, user_id, update_type) VALUES ($1, $2, $3);"
                            await connection.execute(q, l2_id, self.current_user, update_type)

                else:
                    # Update the JSON file in case of other clients.
                    saveFile(l2_id, DS['page_data'])
                    
                    # Update the DataBase column meta_tag_data in case of other clients.
                    if DS['meta_data']:
                        async with self.settings['pool'].acquire() as connection:
                            q = 'SELECT COUNT(1) FROM eg_%s_exam_subscription WHERE ID = $1;' % self.eg_hosttable_prefix
                            db_result = await connection.fetchrow(q, l2_id)
                            if not db_result:
                                return self.write_api_response("", False, "Invalid L2 Id.")
                            async with connection.transaction():
                                q = 'UPDATE eg_%s_exam_subscription SET meta_tag_data = $2 WHERE ID = $1;' % self.eg_hosttable_prefix
                                await connection.execute(q, l2_id, DS['meta_data'])
                return self.write_api_response(1)

            elif sub_action == "update_exam_show_article_individually":
                # Update slide show article toggle value
                l2_id = int(self.get_argument('l2_id'))
                show_article_individually = bool(int(self.get_argument('show_article_individually', 0)))

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_exams SET show_article_individually = $1 WHERE ID = $2;"
                        await connection.execute(q, show_article_individually, l2_id)

                        return self.write_api_response('', True, "Successfully Updated")

            elif sub_action == 'update_article_order':
                article_ordering_data = escape.json_decode(self.get_body_argument('article_ordering_data'))

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_l2_exam_article_data SET popularity = $2, last_update = NOW() AT TIME ZONE 'UTC' WHERE ID = $1;"
                        await connection.executemany(q, article_ordering_data)

                self.write_api_response(1)

            elif sub_action == 'update_faq':
                if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                    raise HTTPError(403, "Not priviledged domain authenticated")

                l2_id = int(self.get_body_argument('l2_id'))
                faq_data = self.get_body_argument('faq_data')

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_exams SET faq_data = $2 WHERE ID = $1 AND level = 2;"
                        if await connection.execute(q, l2_id, faq_data):
                            return self.write_api_response(1)
                return self.write_api_response("", False, "Something went wrong, Try again later!")

        ##################### Customize Homepage #####################
        elif action == "customize_homepage":
            if sub_action == 'banner':
                file_key = WEBSITE_CUSTOMIZATION_META_KEYS['homepage']['file_meta_keys']
                non_file_keys = WEBSITE_CUSTOMIZATION_META_KEYS['homepage']['card_slider_banner']
                # Aggregate data
                data = dict()
                for key in non_file_keys:
                    data[key] = self.get_body_argument('%s_%s' % (sub_action, key))
                form_file = self.request.files.get('%s_%s' % (sub_action, file_key))
                if form_file:
                    # If file is uploaded then old url has to be overwritten
                    data[file_key] = saveFileUsingFileHandle(form_file[0])
                else:
                    # If no file is uploaded, use the old data that came back
                    data[file_key] = self.get_body_argument('%s_%s' % (sub_action, file_key))
                # Update DB
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_whitelabel_client_meta SET meta_value=$1 WHERE client_id=$2 AND meta_key='homepage_banner';"
                        await connection.execute(q, escape.json_encode(data), self.eg_hosttable_prefix)
                await broadcastUpdate(self.settings['log'], self.eg_hosttable_prefix)

            elif sub_action == 'homepage_title':
                non_file_keys = WEBSITE_CUSTOMIZATION_META_KEYS['homepage']['meta']
                homepage_title = self.get_body_argument(non_file_keys)
                # Update DB
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_whitelabel_client_meta SET meta_value=$1 WHERE client_id=$2 AND meta_key='homepage_title';"
                        await connection.execute(q, homepage_title, self.eg_hosttable_prefix)
                await broadcastUpdate(self.settings['log'], self.eg_hosttable_prefix)

            elif sub_action == 'slider':
                file_key = WEBSITE_CUSTOMIZATION_META_KEYS['homepage']['file_meta_keys']
                non_file_keys = WEBSITE_CUSTOMIZATION_META_KEYS['homepage']['card_slider_banner']
                # Aggregate data
                data = []
                indexes_present = self.get_body_argument('indexes_present')
                # Keep max 10 slides
                indexes_present = escape.json_decode(indexes_present)[:10]
                # Aggregate data for these indexes
                for idx_slider in indexes_present:
                    temp = dict()
                    for key in non_file_keys:
                        temp[key] = self.get_body_argument('%s_%s_%s' % (sub_action, idx_slider, key))
                    form_file = self.request.files.get('%s_%s_%s' % (sub_action, idx_slider, file_key))
                    if form_file:
                        # If file is uploaded then old url has to be overwritten
                        temp[file_key] = saveFileUsingFileHandle(form_file[0])
                    else:
                        # If no file is uploaded, use the old data that came back
                        temp[file_key] = self.get_body_argument('%s_%s_%s' % (sub_action, idx_slider, file_key))
                    data.append(temp)
                # Update DB
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_whitelabel_client_meta SET meta_value=$1 WHERE client_id=$2 AND meta_key='homepage_slider';"
                        await connection.execute(q, escape.json_encode(data), self.eg_hosttable_prefix)
                await broadcastUpdate(self.settings['log'], self.eg_hosttable_prefix)

            elif sub_action == 'masthead':
                non_file_keys = WEBSITE_CUSTOMIZATION_META_KEYS['homepage']['masthead']
                # Aggregate data
                data = dict()
                for key in non_file_keys:
                    if key == 'background':
                        val = [self.get_body_argument('masthead_background_shade1'), self.get_body_argument('masthead_background_shade2')]
                    elif key == 'usm_cceg':
                        val = round((self.settings['homepage_masthead_users_count']*float(self.get_body_argument('%s_%s' % (sub_action, key))))/100)
                    else:
                        val = self.get_body_argument('%s_%s' % (sub_action, key))
                    data[key] = val
                if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                    data['tagline'] = self.get_body_argument('masthead_tagline')
                # Update DB
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_whitelabel_client_meta SET meta_value=$1 WHERE client_id=$2 AND meta_key='homepage_masthead';"
                        await connection.execute(q, escape.json_encode(data), self.eg_hosttable_prefix)
                self.clear_cookie(name="client_meta", domain=self.eg_hosttable_meta['cookie_domain'], path="/")
                await broadcastUpdate(self.settings['log'], self.eg_hosttable_prefix)

            elif sub_action == 'background_color':
                #getting data from frontend
                color_list = [[self.eg_hosttable_prefix, 'custom_header_color_code', self.get_body_argument('header_background_color')]]
                if self.eg_hosttable_prefix != 1:
                    color_list.append([self.eg_hosttable_prefix, 'custom_footer_color_code', self.get_body_argument('footer_background_color')])
                # Update DB
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_whitelabel_client_meta(client_id, meta_key, meta_value)
                            VALUES($1, $2, $3)
                            ON CONFLICT(client_id, meta_key) 
                            DO UPDATE SET meta_value = $3;
                            '''
                        await connection.executemany(q, color_list)
                self.clear_cookie(name="client_meta", domain=self.eg_hosttable_meta['cookie_domain'], path="/")
                await broadcastUpdate(self.settings['log'], self.eg_hosttable_prefix)

            elif sub_action == 'homepage_black_strip':
                if self.get_argument('save_final_json', None) is not None:
                    # save the final json for homepage black strip
                    exam_card_count = int(self.get_argument('exam_card_count'))
                    data = []
                    for idx in range(exam_card_count):
                        url = self.get_body_argument("%s_url" % idx)
                        name = self.get_body_argument("%s_name" % idx)
                        tests_count = self.get_body_argument("%s_tests_count" % idx)
                        image_url = self.get_body_argument("%s_image_url" % idx)
                        ds = {
                            "name": name,
                            "url": url,
                            "tests_count": tests_count,
                            "image_url": image_url
                        }
                        data.append(ds)
                    file_abspath = os.getenv("HOMEPAGE_BLACK_STRIP_PATH") + "/%s.json" % self.eg_hosttable_prefix
                    saveJSONFile(file_abspath, data)
                    return self.write_api_response(1)
        
        ##################### Customize App #####################
        elif action == 'app_theme_color':
            # Update DB
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                        VALUES($1, $2, $3)
                        ON CONFLICT(client_id, meta_key) 
                        DO UPDATE SET meta_value = $3;
                        '''
                    await connection.execute(q, self.eg_hosttable_prefix, 'ft_app_theme_color_codes', self.get_body_argument('app_theme_color_codes'))
            return self.write_api_response(1)

        ##################### Customize Login Signup Page #####################
        elif action == "customize_login_signup":
            if sub_action == 'login_signup_img':
                directory_location = saveImageFileUsingFileHandle('login_signup_images', self.eg_hosttable_prefix, self.request.files["login_signup_img"][0])
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2"
                    previous_image_path = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_login_signup_img_path')

                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                            VALUES($1, 'ft_login_signup_img_path', $2)
                            ON CONFLICT(client_id, meta_key) DO UPDATE SET meta_value = $2;
                            '''
                        if await connection.execute(q, self.eg_hosttable_prefix, directory_location):
                            if previous_image_path:
                                image_file_name = previous_image_path.split("/")[-1]
                                deleteImageFileUsingIdFilename('login_signup_images', self.eg_hosttable_prefix, image_file_name)
                            return self.write_api_response("", True, "Successfully Updated!")
                    return self.write_api_response("", False, "Something went wrong, Try again later!")

            elif sub_action == 'login_signup_tag_line_heading':
                login_signup_tag_line_heading_ds = dict()
                tag_line = self.get_body_argument('login_signup_tag_line')
                heading_1 = self.get_body_argument('login_signup_heading_1')
                heading_2 = self.get_body_argument('login_signup_heading_2')
                # Only those keys should be saved that have value
                if (tag_line != ''):
                    login_signup_tag_line_heading_ds['tag_line'] = tag_line
                if (heading_1 != ''):
                    login_signup_tag_line_heading_ds['heading_1'] = heading_1
                if (heading_2 != ''):
                    login_signup_tag_line_heading_ds['heading_2'] = heading_2
                login_signup_tag_line_heading_ds = escape.json_encode(login_signup_tag_line_heading_ds)
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                            VALUES($1, 'ft_login_signup_tag_line_heading', $2)
                            ON CONFLICT(client_id, meta_key) DO UPDATE SET meta_value = $2;
                            '''
                        if await connection.execute(q, self.eg_hosttable_prefix, login_signup_tag_line_heading_ds):
                            return self.write_api_response("", True, "Successfully Updated!")
                    self.clear_cookie(name="client_meta", domain=self.eg_hosttable_meta['cookie_domain'], path="/")
                    return self.write_api_response("", False, "Something went wrong, Try again later!")

            elif sub_action == 'disable_signup':
                disable_signup = self.get_body_argument('disable_signup')
                arguements_list = [self.eg_hosttable_prefix, 'ft_disable_signup']
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        if disable_signup == 'true':
                            q = 'INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3);'
                            arguements_list.append('1')     # Added to insert meta value
                        else:
                            q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"

                        if await connection.execute(q, *arguements_list):
                            self.clear_cookie("client_meta")
                            return self.write_api_response("", True, "Successfully Updated!")
                    return self.write_api_response("", False, "Something went wrong, Try again later!")
            
            elif sub_action == 'customize_signup_form':
                signup_custom_fields_data  = self.get_body_argument('signup_custom_field_ds') 
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                            VALUES($1, $2, $3)
                            ON CONFLICT(client_id, meta_key)
                            DO UPDATE SET meta_value = $3;
                            '''
                        if await connection.execute(q, self.eg_hosttable_prefix, 'signup_form_fields', signup_custom_fields_data):
                            return self.write_api_response("", True, "Signup Form Successfully Customized")
                    return self.write_api_response("", False, "Something went wrong, Try again later!")
            
            elif sub_action == 'delete_signup_form_field':
                signup_field_key = self.get_body_argument('signup_field_key')
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT meta_value FROM eg_whitelabel_client_features
                        WHERE meta_key = $1 AND client_id = $2; 
                        '''
                    signup_form_fileds = await connection.fetchval(q, 'signup_form_fields', self.eg_hosttable_prefix)
                    signup_form_fields_json = escape.json_decode(signup_form_fileds)
                    for signup_field in signup_form_fields_json:
                        if signup_field_key in signup_field:
                            signup_field_index = signup_form_fields_json.index(signup_field)
                            signup_form_fields_json.pop(signup_field_index)
                            break
                    
                    async with connection.transaction():
                        if signup_field_key not in ['city', 'state', 'qualification', 'coi', 'profile_pic']:
                            q = "DELETE FROM eg_%s_usermeta WHERE meta_key = $1;" % self.eg_hosttable_prefix
                            await connection.execute(q, signup_field_key)
                        
                        if not signup_form_fields_json:
                            q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                            await connection.execute(q, self.eg_hosttable_prefix, 'signup_form_fields')
                        else:
                            q = '''
                                UPDATE eg_whitelabel_client_features
                                SET meta_value = $1
                                WHERE client_id = $2 AND meta_key = $3;
                                '''
                            await connection.execute(q, escape.json_encode(signup_form_fields_json), self.eg_hosttable_prefix, 'signup_form_fields')
                return self.write_api_response("", True, "Signup form field deleted successfully")

class VideoCoursePackages(BaseHandler):
    @userAccessByRole
    def get(self):
        return self.render("wl_admin/packages/video_course_packages.html", rdata=self.eg_hosttable_meta)

    @userAccessByRole
    async def post(self):
        action = self.get_body_argument('action')
        
        if action == "get_uploaded_videos":
            page = int(self.get_body_argument('page_id', 1))
            max_rows_per_page = 15
            offset = (page - 1) * max_rows_per_page
            # Get exam filter args
            exam_filter_level = self.get_body_argument('exam_filter_level', None)
            if exam_filter_level is not None:
                exam_filter_level = int(exam_filter_level)
                exam_filter_level_id = int(self.get_body_argument("exam_filter_level_id"))
            # Get video name args
            video_name = self.get_body_argument('video_name', None)
            
            # Start preparing the optional query args structure
            optional_argument_start_idx = 4
            optional_q, optional_q_args = [], []
            # Add optional fiter "exam_filter_level"
            if exam_filter_level is not None:
                q = "L%s.ID = $%s" % (exam_filter_level, len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append(exam_filter_level_id)
            # Add optional fiter "video_name"
            if video_name is not None:
                q = "RCV.video_name ILIKE $%s" % (len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append("%%%s%%" % video_name.strip())

            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT RCV.ID, RCV.video_name, RCV.dropbox_video_thumbnail_preview_url, RCV.duration::FLOAT, RCV.date_created::TEXT, COUNT(1) OVER() AS total_row_count
                    FROM eg_video_courses_dropbox_videos AS RCV
                    INNER JOIN eg_video_course_and_video_mapping AS VCVM ON VCVM.video_id = RCV.ID
                    INNER JOIN eg_video_courses AS EGVC ON EGVC.ID = VCVM.course_id
                    LEFT JOIN eg_exams AS L2 ON L2.ID = EGVC.l2_id
                    LEFT JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    LEFT JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE EGVC.origin_wl_id = $1 %s
                    GROUP BY RCV.ID
                    ORDER BY date_created DESC
                    LIMIT $2 OFFSET $3;
                    ''' % mod_optional_q
                db_result_videos = await connection.fetch(q, self.eg_hosttable_prefix, max_rows_per_page, offset, *optional_q_args)
            response_ds = {
                'max_row_per_page' : max_rows_per_page,
                'count': db_result_videos[0]['total_row_count'] if db_result_videos else 0,
                'videos_data': [
                    [
                        row['id'],
                        row['video_name'],
                        row['dropbox_video_thumbnail_preview_url'],
                        row['duration'],
                        row['date_created']
                    ] for row in db_result_videos
                ],
            }
            return self.write_api_response(response_ds)

        if action == "get_live_class_recorded_videos":
            page = int(self.get_body_argument('page_id', 1))
            max_rows_per_page = 15
            offset = (page - 1) * max_rows_per_page

            def extractLiveClassVideoDurationFromFilePath(file_path):
                # For live classes our format for dumping duration in filename is fixed, and we are relying on that formatting below
                file_name_properties = re.search("- ([0-9.]+)\.([a-zA-Z0-9]+)", file_path)
                video_duration_seconds = float(file_name_properties.group(1))
                return video_duration_seconds

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT SLC.ID, SLC.lecture_name, SLC.meeting_scheduled_date::TEXT, SLC.dropbox_recorded_video_path, SLC.dropbox_video_thumbnail_preview_url, COUNT(1) OVER() AS total_row_count
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    WHERE LCC.origin_wl_id = $1 AND SLC.dropbox_recorded_video_path IS NOT NULL
                    ORDER BY SLC.meeting_scheduled_date DESC
                    LIMIT $2 OFFSET $3;
                    '''
                db_result_videos = await connection.fetch(q, self.eg_hosttable_prefix, max_rows_per_page, offset)
            response_ds = {
                'max_row_per_page' : max_rows_per_page,
                'count': db_result_videos[0]['total_row_count'] if db_result_videos else 0,
                'videos_data': [
                    [
                        row['id'],
                        row['lecture_name'],
                        row['meeting_scheduled_date'],
                        extractLiveClassVideoDurationFromFilePath(row['dropbox_recorded_video_path']),
                        row['dropbox_video_thumbnail_preview_url']
                    ] for row in db_result_videos
                ],
            }
            return self.write_api_response(response_ds)

        elif action == "get_existing_courses":
            page = int(self.get_body_argument('page_id', 1))
            max_rows_per_page = 15
            offset = (page - 1) * max_rows_per_page
            # Get exam filter args
            exam_filter_level = self.get_body_argument('exam_filter_level', None)
            if exam_filter_level is not None:
                exam_filter_level = int(exam_filter_level)
                exam_filter_level_id = int(self.get_body_argument("exam_filter_level_id"))
            # Get video name args
            course_name = self.get_body_argument('course_name', None)

            # Start preparing the optional query args structure
            optional_argument_start_idx = 4
            optional_q, optional_q_args = [], []
            # Add optional fiter "exam_filter_level"
            if exam_filter_level is not None:
                q = "L%s.ID = $%s" % (exam_filter_level, len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append(exam_filter_level_id)
            # Add optional fiter "course_name"
            if course_name is not None:
                q = "VC.course_name ILIKE $%s" % (len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append("%%%s%%" % course_name.strip())

            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT VC.ID, VC.course_name, VC.l2_id, VC.orig_price::FLOAT, VC.curr_price::FLOAT, VC.active, VC.date_created::TEXT, VC.course_logo_mobile, VC.course_logo_desktop, (ARRAY_AGG(COALESCE(LL2.exam_name, L2.exam_name)))[1] AS l2_name, COUNT(CVM.ID) AS total_videos, COUNT(1) OVER() AS total_row_count, VC.validity
                    FROM eg_video_courses AS VC
                    LEFT JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                    INNER JOIN eg_exams AS L2 ON L2.ID = VC.l2_id
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE origin_wl_id = $1 %s
                    GROUP BY VC.ID
                    ORDER BY date_created DESC
                    LIMIT $2 OFFSET $3;
                    ''' % (self.eg_hosttable_prefix, mod_optional_q)
                db_result_courses = await connection.fetch(q, self.eg_hosttable_prefix, max_rows_per_page, offset, *optional_q_args)
            response_ds = {
                'vdco_base_price' : float(os.getenv('VIDEO_COURE_BASE_PRICE')),
                'max_row_per_page' : max_rows_per_page,
                'count': db_result_courses[0]['total_row_count'] if db_result_courses else 0,
                'courses_data': [
                    [
                        row['id'],
                        row['course_name'],
                        row['orig_price'],
                        row['curr_price'],
                        row['active'],
                        row['total_videos'],
                        row['l2_name'],
                        "/tests/%s/%s" % (row['l2_id'], seo_transform(row['l2_name'])),
                        row['date_created'],
                        row['course_logo_mobile'],
                        row['course_logo_desktop'],
                        row['validity']
                    ] for row in db_result_courses
                ],
            }
            return self.write_api_response(response_ds)

        elif action == "get_video_details_in_course":
            course_id = int(self.get_body_argument("course_id"))
            async with self.settings['pool'].acquire() as connection:
                additional_q_select_column = ""
                additional_q_joins = ""
                if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                    additional_q_select_column = ", ARRAY_AGG(ROW(QTM.que_tag_id, EGQT.tag_name)) AS tags_data"
                    additional_q_joins = '''
                        LEFT JOIN eg_video_id_global_question_tags_mapping AS QTM ON QTM.video_id = CDV.ID
                        LEFT JOIN eg_global_question_tags AS EGQT ON EGQT.ID = QTM.que_tag_id
                        '''
                q = '''
                    SELECT CDV.ID, CVM.parent_id, CVC.parent_name, CDV.video_name, CDV.dropbox_video_thumbnail_preview_url, CDV.duration::FLOAT, CDV.date_created::TEXT, CVM.is_free IS TRUE AS is_free, CDV.study_material, CDV.active %s
                    FROM eg_video_courses AS VC
                    INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                    INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                    LEFT JOIN eg_course_videos_classification AS CVC ON CVC.id = CVM.parent_id
                    %s
                    WHERE VC.origin_wl_id = $1 AND VC.ID = $2
                    GROUP BY CDV.ID, CVM.parent_id, CVC.parent_name, CDV.video_name, CDV.dropbox_video_thumbnail_preview_url, CDV.duration, CDV.date_created, CVM.is_free, CDV.study_material, CDV.active, CVM.popularity
                    ORDER BY CVM.popularity = 0, CVM.popularity, CDV.date_created;
                    ''' % (additional_q_select_column, additional_q_joins)
                db_result_videos = await connection.fetch(q, self.eg_hosttable_prefix, course_id)
            if len(db_result_videos) == 0:
                return self.write_api_response("", False, "Invalid Course ID")
            else:
                response_ds, folder_details = dict(), dict()
                # Create video course details with optional 'parent_id'
                response_ds['video_course_details'] = [[row['id'], row['video_name'], row['dropbox_video_thumbnail_preview_url'], row['duration'], row['date_created'], row['is_free'], row['study_material'], row['active'], row['parent_id'], row['tags_data'] if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id'] else None] for row in db_result_videos]
                # Create folder_details
                if db_result_videos[0]['parent_id'] is not None:
                    # If the first 'parent_id' is present then make and append 'folder_details' to 'response_ds'
                    for row in db_result_videos:
                        folder_details[row['parent_id']] = row['parent_name']
                    # Add key 'folder_details' if folders are present
                    response_ds['folder_details'] = folder_details
                return self.write_api_response(response_ds)

        elif action == "get_play_video_data_by_id":
            video_id = int(self.get_body_argument("video_id"))
            '''
            In the below query a given video can only be accessed if its owned by the domain,
            or when the video has been explicitly marked to be sharable with other domains.
            '''
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.dropbox_video_path, x2.duration, x2.multi_quality_data
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT dropbox_video_path, duration::FLOAT, multi_quality_data
                        FROM eg_video_courses_dropbox_videos
                        WHERE ID = $1 AND (origin_wl_id = $2 OR share_with_other_domains IS TRUE)
                    ) AS x2;
                    '''
                db_row_dropbox_data = await connection.fetchrow(q, video_id, self.eg_hosttable_prefix)
            if db_row_dropbox_data is None:
                return self.write_api_response("", False, "Invalid video id")

            # Get temporary share link for the video
            dropbox_temp_link = await getDropboxTempLink(db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], db_row_dropbox_data['dropbox_video_path'])
            if not dropbox_temp_link:
                return self.write_api_response('', False, 'Something Went Wrong')

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_dropbox_video_play_analytics (video_id, origin_wl_id, user_id)
                        VALUES ($1, $2, $3);
                        '''
                    await connection.execute(q, video_id, self.eg_hosttable_prefix, self.current_user)

            response_ds = {
                'duration_seconds': db_row_dropbox_data['duration'],
                'container_format': db_row_dropbox_data['dropbox_video_path'].rsplit(".", 1)[1],
                'temp_link': dropbox_temp_link
            }

            if db_row_dropbox_data['multi_quality_data'] is not None:
                # Get multi quality links for the video
                response_ds['multi_temp_links_ds'], multi_quality_data = [], escape.json_decode(db_row_dropbox_data['multi_quality_data'])
                async with aiohttp.ClientSession() as session:
                    for video_data in multi_quality_data:
                        # 480p was not working for live class recorded videos on mobile devices
                        if video_data[0] == 480:
                            continue
                        # 540p video will be the source for the player when 480p is selected by the user
                        if video_data[0] == 540:
                            video_data[0] = 480
                        dropbox_temp_link = await getDropboxTempLink(db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], video_data[2])
                        if not dropbox_temp_link:
                            return self.write_api_response('', False, 'Something Went Wrong')
                        response_ds['multi_temp_links_ds'].append([video_data[0], dropbox_temp_link])
            return self.write_api_response(response_ds)

        elif action == 'get_temp_dropbox_upload_config':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'dropbox_temp_data_upload_access_token';
                    '''
                dropbox_temp_data_upload_access_token = await connection.fetchval(q)
            if not dropbox_temp_data_upload_access_token:
                return self.write_api_response("", False, "Upload video configuration not set")

            response_ds = {
                'dropbox_access_token': dropbox_temp_data_upload_access_token,
                # In the below path we are adding current month as well to keep things more organized in dropbox
                'media_dump_path': getWhitelabelClientMediaLocation('dropbox_uploaded_video', self.eg_hosttable_prefix) + "/" + getCurrentTime().astimezone(tz.gettz('Asia/Kolkata')).strftime("%b-%Y")
            }
            return self.write_api_response(response_ds)

        elif action == 'finalize_temp_uploaded_video':
            video_title = self.get_body_argument("video_title")
            video_duration = float(self.get_body_argument("video_duration"))
            dropbox_video_file_path = self.get_body_argument("dropbox_video_file_path")
            dropbox_video_file_id = self.get_body_argument("dropbox_video_file_id")
            dropbox_thumbnail_file_path = self.get_body_argument("dropbox_thumbnail_file_path")
            dropbox_thumbnail_file_id = self.get_body_argument("dropbox_thumbnail_file_id")

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = ANY($1::TEXT[]);
                    '''
                db_row_dropbox_data = await connection.fetch(q, ['dropbox_live_class_video_upload_access_token', 'dropbox_move_data_from_temp_to_live_video_folder_access_token', 'multi_video_quality_helper_service_config'])
            dropbox_data_dict = {_['meta_key']:_['meta_value'] for _ in db_row_dropbox_data}
            dropbox_move_data_from_temp_to_live_video_folder_access_token = dropbox_data_dict.get('dropbox_move_data_from_temp_to_live_video_folder_access_token')
            if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                return self.write_api_response("", False, "Upload video configuration not set")

            # Move files to permanent dropbox location and return thumbnail preview URL
            dropbox_video_thumbnail_preview_url = None
            async with aiohttp.ClientSession() as session:
                dropbox_path_config = getDropboxAppsBasePaths()
                url = "https://api.dropboxapi.com/2/files/move_v2"
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                for dropbox_file_path in [dropbox_video_file_path, dropbox_thumbnail_file_path]:
                    data = {
                        "from_path": dropbox_path_config["dropbox_base_path_temp_folder"] + dropbox_file_path,
                        "to_path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_file_path
                    }
                    resp = await session.post(url, json=data, headers=req_headers)
                    if 'error' in await resp.json():
                        raise Exception('Unable to move files to Live Folder')
                # Create thumbnail preview URL
                url = "https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings"
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                data = {
                    "path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_thumbnail_file_path
                }
                resp = await session.post(url, json=data, headers=req_headers)
                resp_json = await resp.json()
                if "error" in resp_json:
                    if "shared_link_already_exists" in resp_json["error"]:
                        dropbox_video_thumbnail_preview_url = resp_json["error"]["shared_link_already_exists"]["metadata"]["url"].replace("?dl=0", "?dl=1")
                    else:
                        raise Exception("Unknown file sharing error")
                else:
                    dropbox_video_thumbnail_preview_url = resp_json["url"].replace("?dl=0", "?dl=1")

            # Insert the new video entry in DB
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_video_courses_dropbox_videos(origin_wl_id, user_id, video_name, dropbox_video_path, dropbox_video_file_id, dropbox_video_thumbnail_path, dropbox_video_thumbnail_file_id, dropbox_video_thumbnail_preview_url, duration)
                        VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9)
                        RETURNING ID;
                        '''
                    uploaded_video_id = await connection.fetchval(q, self.eg_hosttable_prefix, self.current_user, video_title, dropbox_video_file_path, dropbox_video_file_id, dropbox_thumbnail_file_path, dropbox_thumbnail_file_id, dropbox_video_thumbnail_preview_url, video_duration)
                response_ds = {
                    "video_id": uploaded_video_id,
                    "dropbox_video_thumbnail_preview_url": dropbox_video_thumbnail_preview_url,
                }
            return self.write_api_response(response_ds)

        elif action == 'update_live_class_thumbnail_from_temp_location':
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            dropbox_thumbnail_file_path = self.get_body_argument("dropbox_thumbnail_file_path")
            dropbox_thumbnail_file_id = self.get_body_argument("dropbox_thumbnail_file_id")

            async with self.settings['pool'].acquire() as connection:
                # Added query to serves as an extra security measure from exploits happening from API
                q = '''
                    SELECT COUNT(1)
                    FROM eg_live_class_courses AS LCC
                    INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                    WHERE SLC.ID = $1 AND LCC.origin_wl_id = $2;
                    '''
                course_owned_by_domain = (await connection.fetchval(q, live_class_schedule_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Not allowed to update as this course is not owned by you.")

                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                    '''
                dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
            if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                return self.write_api_response("", False, "Upload video configuration not set")

            # Move files to permanent dropbox location and return thumbnail preview URL
            dropbox_video_thumbnail_preview_url = None
            async with aiohttp.ClientSession() as session:
                dropbox_path_config = getDropboxAppsBasePaths()
                url = "https://api.dropboxapi.com/2/files/move_v2"
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                data = {
                    "from_path": dropbox_path_config["dropbox_base_path_temp_folder"] + dropbox_thumbnail_file_path,
                    "to_path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_thumbnail_file_path
                }
                resp = await session.post(url, json=data, headers=req_headers)
                resp_json = await resp.json()
                # Create thumbnail preview URL
                url = "https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings"
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                data = {
                    "path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_thumbnail_file_path
                }
                resp = await session.post(url, json=data, headers=req_headers)
                resp_json = await resp.json()
                if "error" in resp_json:
                    if "shared_link_already_exists" in resp_json["error"]:
                        dropbox_video_thumbnail_preview_url = resp_json["error"]["shared_link_already_exists"]["metadata"]["url"].replace("?dl=0", "?dl=1")
                    else:
                        raise Exception("Unknown file sharing error")
                else:
                    dropbox_video_thumbnail_preview_url = resp_json["url"].replace("?dl=0", "?dl=1")

            # Update live class thumbnail
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_zoom_scheduled_live_classes
                        SET dropbox_video_thumbnail_path = $1, dropbox_video_thumbnail_file_id = $2, dropbox_video_thumbnail_preview_url = $3
                        WHERE ID = $4;
                        '''
                    await connection.execute(q, dropbox_thumbnail_file_path, dropbox_thumbnail_file_id, dropbox_video_thumbnail_preview_url, live_class_schedule_id)
            return self.write_api_response(1)

        elif action == 'link_live_class_video_in_video_courses':
            def extractLiveClassVideoDurationFromFilePath(file_path):
                # For live classes our format for dumping duration in filename is fixed, and we are relying on that formatting below
                file_name_properties = re.search("- ([0-9.]+)\.([a-zA-Z0-9]+)", file_path)
                video_duration_seconds = float(file_name_properties.group(1))
                return video_duration_seconds

            video_title = self.get_body_argument("video_title")
            live_class_schedule_id = int(self.get_body_argument("live_class_schedule_id"))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT SLC.dropbox_recorded_video_path, SLC.dropbox_recorded_video_id, SLC.dropbox_video_thumbnail_path, SLC.dropbox_video_thumbnail_file_id, SLC.dropbox_video_thumbnail_preview_url, SLC.multi_quality_data
                        FROM eg_zoom_scheduled_live_classes AS SLC
                        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                        WHERE SLC.ID = $1 AND LCC.origin_wl_id = $2;
                        '''
                    db_row_live_class_data = await connection.fetchrow(q, live_class_schedule_id, self.eg_hosttable_prefix)
                    if db_row_live_class_data is None:
                        return self.write_api_response("", False, "Invalid live class id")

                    video_duration = extractLiveClassVideoDurationFromFilePath(db_row_live_class_data['dropbox_recorded_video_path'])
                    q = '''
                        INSERT INTO eg_video_courses_dropbox_videos(origin_wl_id, user_id, video_name, dropbox_video_path, dropbox_video_file_id, dropbox_video_thumbnail_path, dropbox_video_thumbnail_file_id, dropbox_video_thumbnail_preview_url, duration, linked_live_class_schedule_id, multi_quality_data)
                        VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                        RETURNING ID;
                        '''
                    uploaded_video_id = await connection.fetchval(q, self.eg_hosttable_prefix, self.current_user, video_title, db_row_live_class_data['dropbox_recorded_video_path'], db_row_live_class_data['dropbox_recorded_video_id'], db_row_live_class_data['dropbox_video_thumbnail_path'], db_row_live_class_data['dropbox_video_thumbnail_file_id'], db_row_live_class_data['dropbox_video_thumbnail_preview_url'], video_duration, live_class_schedule_id, db_row_live_class_data['multi_quality_data'])
            response_ds = {
                "video_id": uploaded_video_id,
                "video_duration": video_duration,
                "dropbox_video_thumbnail_preview_url": db_row_live_class_data['dropbox_video_thumbnail_preview_url'],
            }
            return self.write_api_response(response_ds)

        elif action == 'create_video_course':
            l2_id = int(self.get_body_argument("l2_id"))
            validity_duration = self.get_body_argument("validity_duration", None)
            course_name = self.get_body_argument("course_name")
            original_price = float(self.get_body_argument("original_price"))
            current_price = float(self.get_body_argument("current_price"))
            attached_video_data = escape.json_decode(self.get_body_argument("attached_video_data"))

            if validity_duration is not None:
                validity_duration = int(validity_duration)
            # As the desktop version of the video course is not ready, we are disabling making it desktop banner image mandatory in the request body
            # TODO: When the desktop version is ready, make sure to get the existing courses images uplaoded and make the column to have "NOT NULL" constarint.
            if self.request.files.get("course_image_desktop", None) is not None:
                raw_file_course_image_desktop = self.request.files.get("course_image_desktop")[0]
                file_path_course_image_desktop = saveImageFileUsingFileHandle("video_course_images", self.eg_hosttable_prefix, raw_file_course_image_desktop)
            else:
                file_path_course_image_desktop = None
            # Mobile image is mandatory
            raw_file_course_image_mobile = self.request.files.get("course_image_mobile")[0]
            file_path_course_image_mobile = saveImageFileUsingFileHandle("video_course_images", self.eg_hosttable_prefix, raw_file_course_image_mobile)

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_video_courses(origin_wl_id, user_id, l2_id, course_name, course_logo_desktop, course_logo_mobile, orig_price, curr_price, validity)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                        RETURNING ID;
                        '''
                    video_course_id = await connection.fetchval(q, self.eg_hosttable_prefix, self.current_user, l2_id, course_name, file_path_course_image_desktop, file_path_course_image_mobile, original_price, current_price, validity_duration)
                    if len(attached_video_data[0]) == 2:
                        # If only 'video_id' and 'is_free' is sent from front-end
                        q = '''
                            INSERT INTO eg_video_course_and_video_mapping (course_id, video_id, is_free)
                            VALUES ($1, $2, $3);
                            '''
                        await connection.executemany(q, [[video_course_id, row[0], row[1]] for row in attached_video_data])
                    elif len(attached_video_data[0]) == 4:
                        '''
                        If 'video_id', 'is_free', 'folder_name' and 'folder_index' is sent from front-end then:
                        Create entries in 'eg_course_videos_classification' and replace folder names with 'parent_id' in attached_video_data to enable writing 'parent_id' in 'eg_video_course_and_video_mapping'
                        '''
                        visited_folder_indexes, db_result_parent_id_in_current_course = [], None
                        for video_data in attached_video_data:
                            if video_data[3] not in visited_folder_indexes:
                                q = '''
                                    INSERT INTO eg_course_videos_classification (video_course_id, parent_name)
                                    VALUES ($1, $2)
                                    RETURNING ID;
                                    '''
                                db_result_parent_id_in_current_course = await connection.fetchval(q, video_course_id, video_data[2])
                                visited_folder_indexes.append(video_data[3])
                            q = '''
                                INSERT INTO eg_video_course_and_video_mapping (course_id, video_id, is_free, parent_id)
                                VALUES ($1, $2, $3, $4);
                                '''
                            await connection.execute(q, video_course_id, video_data[0], video_data[1], db_result_parent_id_in_current_course)
            return self.write_api_response(1)

        elif action == 'save_edited_video_course_details':
            course_id   = int(self.get_body_argument("course_id"))
            course_name = self.get_body_argument("course_name")
            curr_price  = float(self.get_body_argument("curr_price"))
            orig_price  = float(self.get_body_argument("orig_price"))
            is_active   = self.get_body_argument("is_active") == "1"
            previous_course_banner_img_path = self.get_body_argument("previous_course_banner_img_path", None)
            raw_file_course_image = self.request.files.get("course_banner_image", None)
            previous_course_desktop_banner_img_path = self.get_body_argument("previous_course_desktop_banner_img_path", None)
            raw_file_course_desktop_image = self.request.files.get("course_banner_desktop_image", None)
            validity = self.get_body_argument("validity", None)
            additional_q = ""
            if validity is not None:
                validity = int(validity)
            arguments_list = [course_name, curr_price, orig_price, is_active, self.eg_hosttable_prefix, course_id, validity]
            query_argument_count = 7

            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_video_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Editing not allowed as this course is not owned by you.")

                if raw_file_course_image is not None:
                    query_argument_count += 1
                    file_path_course_image = saveImageFileUsingFileHandle("video_course_images", self.eg_hosttable_prefix, raw_file_course_image[0])
                    additional_q += ", course_logo_mobile = $%s" % query_argument_count
                    arguments_list.append(file_path_course_image)
                    if previous_course_banner_img_path:
                        image_file_name = previous_course_banner_img_path.split("/")[-1]
                        if image_file_name != "null":
                            deleteImageFileUsingIdFilename('video_course_images', self.eg_hosttable_prefix, image_file_name)

                if raw_file_course_desktop_image is not None:
                    query_argument_count += 1
                    file_path_course_image = saveImageFileUsingFileHandle("video_course_images", self.eg_hosttable_prefix, raw_file_course_desktop_image[0])
                    additional_q += ", course_logo_desktop = $%s" % query_argument_count
                    arguments_list.append(file_path_course_image)
                    if previous_course_desktop_banner_img_path:
                        image_file_name = previous_course_desktop_banner_img_path.split("/")[-1]
                        if image_file_name != "null":
                            deleteImageFileUsingIdFilename('video_course_images', self.eg_hosttable_prefix, image_file_name)

                # Update course details
                async with connection.transaction():
                    q = '''
                        UPDATE eg_video_courses
                        SET course_name = $1, curr_price =  $2, orig_price = $3, active = $4, validity = $7 %s
                        WHERE origin_wl_id = $5 AND ID = $6;
                        ''' % additional_q
                    await connection.execute(q, *arguments_list)
            if raw_file_course_image is not None:
                return self.write_api_response(file_path_course_image)
            return self.write_api_response(1)

        elif action == 'delete_video_course':
            async def getOwnedVideosUsageInCurrentCourse(connection, course_id, video_id, parent_id):
                '''
                Check if the included videos are used in any other course.
                1. Now to do this we need to make sure that only those videos should be checked for deletion which were owned by the domain "origin_wl_id",
                   becase a client can be using videos from other clients.
                2. Also we don't do a check of "origin_wl_id" on table "eg_video_courses" because there can be courses created by other client where current client's videos are getting used, which we wouldn't want to miss out in the usage details.
                   And no need to worry about the case of security because before passing "course_id" to "getOwnedVideosUsageInCurrentCourse()" we have already verified that the "course_id" is owned by the current client.

                Also do note that we will be directly basing our video delete queries from the ids received in this query.
                Therefore be very careful while updating this query in future.

                Disclaimer: The query was originally written to delete video course directly. Then we later modified to delete only the video that is available in the video course.
                            So we added the concept of 2 variables "q_args" and "video_id_sub_query".
                            We tried to include the logic in this only because it was similar to deleting the course and would prevent repeating the code.
                '''
                q_args, video_id_sub_query = [course_id, self.eg_hosttable_prefix], '''
                    SELECT CDV.ID
                    FROM eg_video_course_and_video_mapping AS CVM
                    INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                    WHERE CVM.course_id = $1 AND CDV.origin_wl_id = $2
                    '''
                if video_id is not None:
                    video_id_sub_query += "AND CDV.ID = $3"
                    q_args.append(video_id)
                if parent_id is not None:
                    video_id_sub_query += "AND CVM.parent_id = $3"
                    q_args.append(parent_id)

                q = '''
                    SELECT VC.ID AS course_id, VC.course_name, VC.course_logo_desktop, VC.course_logo_mobile, ARRAY_AGG(CVM.video_id) AS video_ids
                    FROM eg_video_courses AS VC
                    INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                    WHERE CVM.video_id IN (%s)
                    GROUP BY VC.ID;
                    ''' % video_id_sub_query
                db_result_video_in_courses_usage = await connection.fetch(q, *q_args)
                if len(db_result_video_in_courses_usage) == 0:
                    # This condition is to make sure that even with 0 owned videos in the current course, we still get the current course information like name, logo, etc because it needs to be sent back by the function "getOwnedVideosUsageInCurrentCourse()"
                    q = '''
                        SELECT VC.ID AS course_id, VC.course_name, VC.course_logo_desktop, VC.course_logo_mobile, ARRAY[]::INT[] AS video_ids
                        FROM eg_video_courses AS VC
                        WHERE VC.ID = $1 AND VC.origin_wl_id = $2;
                        '''
                    db_result_video_in_courses_usage = await connection.fetch(q, course_id, self.eg_hosttable_prefix)
                videos_usage_insight = dict()
                for db_row in db_result_video_in_courses_usage:
                    videos_usage_insight[db_row['course_id']] = {
                        "course_name": db_row['course_name'],
                        "course_logo_desktop": db_row['course_logo_desktop'],
                        "course_logo_mobile": db_row['course_logo_mobile'],
                        "video_ids": db_row['video_ids']
                    }
                return videos_usage_insight

            sub_action = self.get_body_argument("sub_action")
            delete_course_id = int(self.get_body_argument("course_id"))
            # "video_id" is an optional field in POST. When its not present it implies that course deletion is happening and later we will selectively pick video ids in the course id using "getOwnedVideosUsageInCurrentCourse()".
            # And when "video_id" is present, it implies that only a particular video deletion is happening.
            no_course_deletion_only_selected_video_id_to_delete = self.get_body_argument("video_id", None)
            if no_course_deletion_only_selected_video_id_to_delete is not None:
                no_course_deletion_only_selected_video_id_to_delete = int(no_course_deletion_only_selected_video_id_to_delete)

            # "parent_id" is an optional field in POST. When its not present it implies that course deletion is happening and later we will selectively pick video ids in the course id using "getOwnedVideosUsageInCurrentCourse()".
            # And when "parent_id" is present, it implies that only a particular folder deletion is happening.
            no_course_deletion_only_selected_parent_id_to_delete = self.get_body_argument("folder_id", None)
            if no_course_deletion_only_selected_parent_id_to_delete is not None:
                no_course_deletion_only_selected_parent_id_to_delete = int(no_course_deletion_only_selected_parent_id_to_delete)

            # Basic checks to be done independant of delete "sub_action". That is why we are doing it here.
            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_video_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, delete_course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "This course cannot be deleted as it is not owned by you.")
                if no_course_deletion_only_selected_video_id_to_delete is not None:
                    # If "video_id" was passed in the request body, make sure to check if user has ownership on that video
                    q = "SELECT COUNT(1) FROM eg_video_courses_dropbox_videos WHERE ID = $1 AND origin_wl_id = $2;"
                    video_owned_by_domain = (await connection.fetchval(q, no_course_deletion_only_selected_video_id_to_delete, self.eg_hosttable_prefix)) == 1
                    if not video_owned_by_domain:
                        return self.write_api_response("", False, "This video cannot be deleted as it is not owned by you.")
                # Make sure that no-user has purchased the course.
                q = "SELECT COUNT(1) FROM eg_%s_payment_transactions WHERE video_course_id = $1;" % self.eg_hosttable_prefix
                course_purchased_by_user = await connection.fetchval(q, delete_course_id)
                if course_purchased_by_user:
                    return self.write_api_response("", False, "This %s cannot be deleted as this course has been purchased by a user." % ("folder" if no_course_deletion_only_selected_parent_id_to_delete else "course"))
                # Get course usage insight
                videos_usage_insight = await getOwnedVideosUsageInCurrentCourse(connection, delete_course_id, no_course_deletion_only_selected_video_id_to_delete, no_course_deletion_only_selected_parent_id_to_delete)

            if sub_action == "step_1_check_usage_in_other_course":
                # We need to filter the current course id from the obtained one before sending back the response, as the front-end will be making
                # decisions based on the length of array being sent back in this response.
                response_ds = [course_details['course_name'] for course_id, course_details in videos_usage_insight.items() if course_id != delete_course_id]
                return self.write_api_response(response_ds)

            elif sub_action == "step_2_delete_course":
                '''
                Deletion is performed in 3 steps:
                    1. Delete entries from DB in below tables:
                        > eg_video_course_and_video_mapping : Relevant for both course deletion and "video only" deletion
                        > eg_course_videos_classification   : Relevant for only course deletion
                        > eg_video_courses_dropbox_videos   : Relevant for both course deletion and "video only" deletion
                        > eg_payment_temp_session           : Relevant for only course deletion
                        > eg_video_courses                  : Relevant for only course deletion

                    2. Delete files from Dropbox. It should be noted that we don't delete file from dropbox if its was a linked video
                       from table "eg_zoom_scheduled_live_classes". However we would delete its entry from table "eg_video_courses_dropbox_videos".

                    3. Remove the dumped course images on server (Relevant for only course deletion)

                It is safest to delete in the above mentioned order because if you choose to delete from dropbox first and after that
                goto the internal database to delete the entries and in case any error comes then we will end up having references for deleted videos from dropbox in our database.
                '''
                skip_deleting_video_if_used_in_other_course = self.get_body_argument("skip_deleting_video_if_used_in_other_course", None) is not None

                '''
                It is very important to understand the idea of variable "delete_video_ids_from_dropbox":
                    • Any id present in it will be deleted from table "eg_video_courses_dropbox_videos" as well as from Dropbox, which means permanent irrecoverable deletion.

                    • This is different than normal case deletions, because situations can come when we are deleting video from only table "eg_video_course_and_video_mapping",
                      whereas the actual video will still remain in table "eg_video_courses_dropbox_videos" and Dropbox. This situation normally happens when the same video
                      is being used in multiple courses and user chooses to delete it only from current course.

                    • Its for this reason only that when we are only deleting a specific video (when "no_course_deletion_only_selected_video_id_to_delete" is not None),
                      the selected video might not necessarily be present in variable "delete_video_ids_from_dropbox", because if it occured in other course
                      we wouldn't want to delete the actual physical copy from "eg_video_courses_dropbox_videos" and Dropbox.
                      Therefore for such cases of explicit single video deleteion we rely on combination of "video_id" and "course_id" when deleting from table "eg_video_course_and_video_mapping".
                '''
                delete_video_ids_from_dropbox = set(videos_usage_insight[delete_course_id]['video_ids'])
                if skip_deleting_video_if_used_in_other_course:
                    video_ids_in_other_courses =  set()
                    for course_id, course_details in videos_usage_insight.items():
                        if course_id != delete_course_id:
                            video_ids_in_other_courses.update(course_details['video_ids'])
                    delete_video_ids_from_dropbox -= video_ids_in_other_courses

                # STEP 1: Delete entries from database. This is relevant even when "delete_video_ids_from_dropbox" is empty.
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            SELECT meta_value
                            FROM eg_general_configurations_data
                            WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                            '''
                        dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
                        if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                            return self.write_api_response("", False, "Dropbox delete configuration not set")

                        # When "no_course_deletion_only_selected_video_id_to_delete" is None, it implies that user had selected the course for deletion, and the SQL query for such cases is slighlty different as documented below.
                        if no_course_deletion_only_selected_video_id_to_delete is None:
                            if no_course_deletion_only_selected_parent_id_to_delete is None:
                                '''
                                In the below query we have intentionally used "course_id" and "video_id" for following reasons:
                                    • "course_id" is needed in "WHERE" to delete the video mapping for videos that are not owned by current client.
                                    Because if a course included videos uploaded by other client, then those video ids will not be present in "delete_video_ids_from_dropbox".

                                    • "video_id" is needed in "WHERE" to delete the mapping from other courses where the videos present in "delete_video_ids_from_dropbox" are being used.
                                    Not to worry for cases when it shouldn't be done, because when the user marked it not to be done in "skip_deleting_video_if_used_in_other_course", then those video ids will not be present in "delete_video_ids_from_dropbox"
                                '''
                                q = '''
                                    DELETE FROM eg_video_course_and_video_mapping 
                                    WHERE video_id = ANY($1::INT[]) OR course_id = $2;
                                    '''
                                await connection.execute(q, delete_video_ids_from_dropbox, delete_course_id)
                            else:
                                '''
                                In the below query we have intentionally used "parent_id" and "video_id" for following reasons:
                                    • "parent_id" is needed in "WHERE" to delete the video mapping for videos that are not owned by current client.
                                    Because if a folder included videos uploaded by other client, then those video ids will not be present in "delete_video_ids_from_dropbox".

                                    • "video_id" is needed in "WHERE" to delete the mapping from other courses where the videos present in "delete_video_ids_from_dropbox" are being used.
                                    Not to worry for cases when it shouldn't be done, because when the user marked it not to be done in "skip_deleting_video_if_used_in_other_course", then those video ids will not be present in "delete_video_ids_from_dropbox"
                                '''
                                q = '''
                                    DELETE FROM eg_video_course_and_video_mapping 
                                    WHERE video_id = ANY($1::INT[]) OR parent_id = $2;
                                    '''
                                await connection.execute(q, delete_video_ids_from_dropbox, no_course_deletion_only_selected_parent_id_to_delete)

                            # Deleting videos from analytics table
                            q = '''
                                DELETE FROM eg_dropbox_video_play_analytics 
                                WHERE video_id = ANY($1::INT[]) AND origin_wl_id = $2;
                                '''
                            await connection.execute(q, delete_video_ids_from_dropbox, self.eg_hosttable_prefix)
                        else:
                            # Here if the use selected to skip deleting from other course, we should limit the query to only current course.
                            # In the other case we can delete directly using "video_id". Also its ok that its not covered in the course delettion query covered in above "if".
                            if skip_deleting_video_if_used_in_other_course:
                                q = '''
                                    DELETE FROM eg_video_course_and_video_mapping 
                                    WHERE video_id = $1 AND course_id = $2;
                                    '''
                                await connection.execute(q, no_course_deletion_only_selected_video_id_to_delete, delete_course_id)
                            else:
                                q = '''
                                    DELETE FROM eg_video_course_and_video_mapping 
                                    WHERE video_id = $1;
                                    '''
                                await connection.execute(q, no_course_deletion_only_selected_video_id_to_delete)

                            # Deleting video from analytics table
                            q = '''
                                DELETE FROM eg_dropbox_video_play_analytics 
                                WHERE video_id = $1 AND origin_wl_id = $2;
                                '''
                            await connection.execute(q, no_course_deletion_only_selected_video_id_to_delete, self.eg_hosttable_prefix)

                        q = '''
                            DELETE FROM eg_video_id_global_question_tags_mapping
                            WHERE video_id = ANY($1::INT[]);
                            '''
                        await connection.fetch(q, delete_video_ids_from_dropbox)
                        # In the below query we can directly reference using "delete_video_ids_from_dropbox"
                        q = '''
                            DELETE FROM eg_video_courses_dropbox_videos
                            WHERE ID = ANY($1::INT[])
                            RETURNING dropbox_video_path, dropbox_video_thumbnail_path, linked_live_class_schedule_id, multi_quality_data;
                            '''
                        db_result_array_dropbox_video_id_files_info = await connection.fetch(q, delete_video_ids_from_dropbox)

                        # Again when "no_course_deletion_only_selected_video_id_to_delete" is None, it implies the case that course deletion is happeneing. And when its not None, only video deletion is happeneing.
                        # Hence for case when its not None, we shouldn't delete anything from the course table.
                        if no_course_deletion_only_selected_video_id_to_delete is None:
                            # Delete the course from "eg_video_courses" and allowed dependencies
                            q = '''
                                DELETE FROM eg_%s_payment_temp_session 
                                WHERE video_course_id = $1;
                                ''' % self.eg_hosttable_prefix
                            if no_course_deletion_only_selected_parent_id_to_delete is None:
                                await connection.execute(q, delete_course_id)
                                # Remove parent from 'eg_course_videos_classification' for a given course
                                q = '''
                                    DELETE FROM eg_course_videos_classification
                                    WHERE video_course_id = $1;
                                    '''
                                await connection.execute(q, delete_course_id)
                                # Finally delete the course entry from main table
                                q = '''
                                    DELETE FROM eg_video_courses 
                                    WHERE ID = $1;
                                    '''
                                await connection.execute(q, delete_course_id)
                            else:
                                # Remove parent from 'eg_course_videos_classification' for a given course
                                q = '''
                                    DELETE FROM eg_course_videos_classification
                                    WHERE ID = $1;
                                    '''
                                await connection.execute(q, no_course_deletion_only_selected_parent_id_to_delete)

                '''
                STEP 2: Delete files from Dropbox if "db_result_array_dropbox_video_id_files_info" is not empty.
                        Also do filter out any videos that might be coming from live classes.
                '''
                db_result_array_dropbox_video_id_files_info = list(filter(lambda db_row: db_row['linked_live_class_schedule_id'] is None, db_result_array_dropbox_video_id_files_info))
                if len(db_result_array_dropbox_video_id_files_info):
                    # Prepare the paths to delete. Also we are pre-pending the dropbox app root path to the paths obtained from
                    # DB as the app responsible for deleting the file is folder independant.
                    dropbox_files_to_delete, dropbox_path_config = set(), getDropboxAppsBasePaths()
                    for db_row in db_result_array_dropbox_video_id_files_info:
                        dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + db_row['dropbox_video_path'])
                        dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + db_row['dropbox_video_thumbnail_path'])
                        if db_row['multi_quality_data'] is not None:
                            # Delete multiple quality videos from dropbox as well if available
                            multi_quality_data = escape.json_decode(db_row["multi_quality_data"])
                            for video_data in multi_quality_data:
                                dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + video_data[2])

                    # Delete video files and thumbnails from dropbox
                    async with aiohttp.ClientSession() as session:
                        url = "https://api.dropboxapi.com/2/files/delete_batch"
                        req_headers = {
                            'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                        }
                        data = {
                            "entries": [
                                {
                                    "path": file_path
                                }
                                for file_path in dropbox_files_to_delete
                            ]
                        }
                        resp = await session.post(url, json=data, headers=req_headers)
                        resp_json = await resp.json()
                        if "error" in resp_json:
                            raise Exception("Unknown delete error")

                # Again course image should only be deleted when its the case of course deletion that gets decided by "no_course_deletion_only_selected_video_id_to_delete" and "no_course_deletion_only_selected_parent_id_to_delete"
                if no_course_deletion_only_selected_video_id_to_delete is None and no_course_deletion_only_selected_parent_id_to_delete is None:
                    # STEP 3: Remove the dumped course images on server (Remove the starting slash in image path when making OS calls from DB image paths)
                    if videos_usage_insight[delete_course_id]['course_logo_desktop']:
                        # We are checking for existtence becasue desktop image is optional right now
                        course_logo_desktop = videos_usage_insight[delete_course_id]['course_logo_desktop'].lstrip("/")
                        os.remove(course_logo_desktop)
                    course_logo_mobile = videos_usage_insight[delete_course_id]['course_logo_mobile'].lstrip("/")
                    os.remove(course_logo_mobile)

                return self.write_api_response(1)

            else:
                return self.write_api_response("", False, "Invalid sub-action")

        elif action == 'add_video_to_existing_course':
            course_id = int(self.get_body_argument("course_id"))
            video_id  = int(self.get_body_argument("video_id"))
            is_free   = int(self.get_body_argument("is_free")) == 1
            parent_id = int(self.get_body_argument('folder_id')) if self.get_body_argument('folder_id', None) is not None else None
            parent_name = self.get_body_argument('folder_name') if self.get_body_argument('folder_name', None) is not None else None

            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_video_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "This course cannot be deleted as it is not owned by you.")
                # Check if the video is owned by the user, or in case its not owned at-least its marked shareable. This is important from the API security point of view.
                q = '''
                    SELECT COUNT(1)
                    FROM eg_video_courses_dropbox_videos
                    WHERE ID = $1 AND (origin_wl_id = $2 OR share_with_other_domains IS TRUE)
                    '''
                video_owned_by_domain = (await connection.fetchval(q, video_id, self.eg_hosttable_prefix)) == 1
                if not video_owned_by_domain:
                    return self.write_api_response("", False, "You don't have permissions to access this video.")
                async with connection.transaction():
                    # create new folder if not exists.
                    if parent_name and not parent_id:
                        q = '''
                            INSERT INTO eg_course_videos_classification (video_course_id, parent_name)
                            VALUES ($1, $2)
                            RETURNING ID;
                            '''
                        parent_id = await connection.fetchval(q, course_id, parent_name)


                    # Add video to the course
                    q = '''
                        INSERT INTO eg_video_course_and_video_mapping (course_id, video_id, is_free, parent_id)
                        VALUES ($1, $2, $3, $4);
                        '''
                    await connection.execute(q, course_id, video_id, is_free, parent_id)
            if parent_id:
                resp = {'parent_id': parent_id}
                return self.write_api_response(resp)

            return self.write_api_response(1)

        elif action == "change_video_status_paid_or_free":
            course_id = int(self.get_body_argument('course_id'))
            video_id = int(self.get_body_argument('video_id'))
            is_free = int(self.get_body_argument("is_free")) == 1

            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_video_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Not allowed to change status as this course is not owned by you.")
                async with connection.transaction():
                    q = '''
                        UPDATE eg_video_course_and_video_mapping
                        SET is_free = $1
                        WHERE course_id = $2 AND video_id = $3;
                        '''
                    await connection.execute(q, is_free, course_id, video_id)

            return self.write_api_response(1)

        elif action == "edit_course_video_details":
            video_title = self.get_body_argument('video_title')
            video_id = int(self.get_body_argument('video_id'))
            dropbox_thumbnail_file_path = self.get_body_argument("dropbox_thumbnail_file_path", None)
            dropbox_thumbnail_file_id = self.get_body_argument("dropbox_thumbnail_file_id", None)
            tag_ids_list = self.get_body_argument("tag_ids", None)
            additional_q = ""
            arguments_list = [video_title, video_id, self.eg_hosttable_prefix]

            async with self.settings['pool'].acquire() as connection:
                if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                    # If "video_id" was passed in the request body, make sure to check if user has ownership on that video
                    q = "SELECT COUNT(1) FROM eg_video_courses_dropbox_videos WHERE ID = $1 AND origin_wl_id = $2;"
                    video_owned_by_domain = (await connection.fetchval(q, video_id, self.eg_hosttable_prefix)) == 1
                    if not video_owned_by_domain:
                        return self.write_api_response("", False, "This video details cannot be editted as it is not owned by you.")

                if dropbox_thumbnail_file_path is not None:
                    q = "SELECT dropbox_video_thumbnail_path FROM eg_video_courses_dropbox_videos WHERE ID = $1"
                    previous_dropbox_video_thumbnail_path = await connection.fetchval(q, video_id)

                    q = '''
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                        '''
                    dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
                    if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                        return self.write_api_response("", False, "Upload video configuration not set")

            if dropbox_thumbnail_file_path is not None:
                # Move files to permanent dropbox location and return thumbnail preview URL
                dropbox_video_thumbnail_preview_url = None
                dropbox_path_config = getDropboxAppsBasePaths()
                async with aiohttp.ClientSession() as session:
                    url = "https://api.dropboxapi.com/2/files/move_v2"
                    req_headers = {
                        'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                    }
                    data = {
                        "from_path": dropbox_path_config["dropbox_base_path_temp_folder"] + dropbox_thumbnail_file_path,
                        "to_path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_thumbnail_file_path
                    }
                    async with session.post(url, json=data, headers=req_headers) as resp:
                        if resp.status != 200:
                            return self.write_api_response("", False, "Error in moving thumbnail to permanent location.")

                    # Create thumbnail preview URL
                    url = "https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings"
                    req_headers = {
                        'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                    }
                    data = {
                        "path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_thumbnail_file_path
                    }
                    async with session.post(url, json=data, headers=req_headers) as resp:
                        resp_json = await resp.json()
                        if "error" in resp_json:
                            if "shared_link_already_exists" in resp_json["error"]:
                                dropbox_video_thumbnail_preview_url = resp_json["error"]["shared_link_already_exists"]["metadata"]["url"].replace("?dl=0", "?dl=1")
                            else:
                                raise Exception("Unknown file sharing error")
                        else:
                            dropbox_video_thumbnail_preview_url = resp_json["url"].replace("?dl=0", "?dl=1")

                    if previous_dropbox_video_thumbnail_path is not None:
                        async with aiohttp.ClientSession() as session:
                            url = "https://api.dropboxapi.com/2/files/delete_v2"    # Dropbox api to delete file.
                            req_headers = {
                                'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                            }
                            data = {
                                "path": dropbox_path_config["dropbox_base_path_live_folder"] + previous_dropbox_video_thumbnail_path
                            }
                            async with session.post(url, json=data, headers=req_headers) as resp:
                                if resp.status != 200:
                                    return self.write_api_response("", False, "Error in deleting previous thumbnail.")

                    additional_q = ", dropbox_video_thumbnail_path = $4, dropbox_video_thumbnail_file_id = $5, dropbox_video_thumbnail_preview_url = $6"
                    arguments_list.extend([dropbox_thumbnail_file_path, dropbox_thumbnail_file_id, dropbox_video_thumbnail_preview_url])

            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "DELETE FROM eg_video_id_global_question_tags_mapping WHERE video_id = $1;"
                        await connection.execute(q, video_id)
                    if tag_ids_list is not None:
                        tag_ids_list = escape.json_decode(tag_ids_list)
                        tag_and_video_id_list = []
                        for tag_id in tag_ids_list:
                            tag_and_video_id_list.append([video_id, int(tag_id)])
                        async with connection.transaction():
                            q = '''
                                INSERT INTO eg_video_id_global_question_tags_mapping (video_id, que_tag_id)
                                VALUES ($1, $2)
                                ON CONFLICT(video_id, que_tag_id) DO NOTHING;
                                '''
                            await connection.executemany(q, tag_and_video_id_list)
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_video_courses_dropbox_videos
                        SET video_name = $1 %s
                        WHERE ID = $2 AND origin_wl_id = $3;
                        ''' % additional_q
                    await connection.execute(q, *arguments_list)
            return_response = dropbox_video_thumbnail_preview_url if dropbox_thumbnail_file_path is not None else 1
            return self.write_api_response(return_response)

        elif action == 'reorder_course_videos':
            course_id = int(self.get_body_argument('course_id'))
            videos_ids_order = escape.json_decode(self.get_body_argument('videos_ids_order'))
            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_video_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Not allowed to reorder as this course is not owned by you.")
                async with connection.transaction():
                    q = '''
                        UPDATE eg_video_course_and_video_mapping SET popularity = $1 WHERE video_id = $2 AND course_id = %s;
                        ''' % course_id
                    await connection.executemany(q, videos_ids_order)
            return self.write_api_response("", True, "Successfully Updated!")

        elif action == "add_study_material_files":
            video_id = int(self.get_body_argument('video_id'))
            study_material_data = escape.json_decode(self.get_body_argument("study_material_data"))
            dropbox_study_material_file_path  = study_material_data[2]

            async with self.settings['pool'].acquire() as connection:
                # If "video_id" was passed in the request body, make sure to check if user has ownership on that video
                q = "SELECT COUNT(1) FROM eg_video_courses_dropbox_videos WHERE ID = $1 AND origin_wl_id = $2;"
                video_owned_by_domain = (await connection.fetchval(q, video_id, self.eg_hosttable_prefix)) == 1
                if not video_owned_by_domain:
                    return self.write_api_response("", False, "Study material cannot be added as video is not owned by you.")

                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                    '''
                dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
                if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                    return self.write_api_response("", False, "Upload video configuration not set")

            # Move files to permanent dropbox location
            dropbox_path_config = getDropboxAppsBasePaths()
            async with aiohttp.ClientSession() as session:
                url = "https://api.dropboxapi.com/2/files/move_v2"
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                data = {
                    "from_path": dropbox_path_config["dropbox_base_path_temp_folder"] + dropbox_study_material_file_path,
                    "to_path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_study_material_file_path
                }
                async with session.post(url, json=data, headers=req_headers) as resp:
                    if resp.status != 200:
                        return self.write_api_response("", False, "Error in moving study material to permanent location.")

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_video_courses_dropbox_videos
                        SET study_material = $1
                        WHERE ID = $2 AND origin_wl_id = $3;
                        '''
                    await connection.execute(q, escape.json_encode([study_material_data]), video_id, self.eg_hosttable_prefix)
            return self.write_api_response(1)

        elif action == "get_study_material_data_by_id":
            video_id = int(self.get_body_argument("video_id"))
            dropbox_file_id = self.get_body_argument('dropbox_file_id')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.study_material
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT study_material
                        FROM eg_video_courses_dropbox_videos
                        WHERE ID = $1 AND origin_wl_id = $2
                    ) AS x2;
                    '''
                db_row_dropbox_data = await connection.fetchrow(q, video_id, self.eg_hosttable_prefix)
            if db_row_dropbox_data is None:
                return self.write_api_response("", False, "Invalid video id")

            study_material_data = escape.json_decode(db_row_dropbox_data['study_material'])
            for file_data in study_material_data:
                if dropbox_file_id in file_data:
                    dropbox_study_material_file_path = file_data[2]
                    break

            # Get temporary share link for the video
            dropbox_temp_link = await getDropboxTempLink(db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], dropbox_study_material_file_path)
            if not dropbox_temp_link:
                return self.write_api_response('', False, 'Something Went Wrong')
            return self.write_api_response(dropbox_temp_link)

        elif action == 'delete_study_material_file':
            video_id = int(self.get_body_argument('video_id'))
            dropbox_file_id = self.get_body_argument('dropbox_file_id')

            async with self.settings['pool'].acquire() as connection:
                # If "video_id" was passed in the request body, make sure to check if user has ownership on that video
                q = "SELECT study_material FROM eg_video_courses_dropbox_videos WHERE ID = $1 AND origin_wl_id = $2;"
                db_result_study_material = escape.json_decode(await connection.fetchval(q, video_id, self.eg_hosttable_prefix))
                if db_result_study_material is None:
                    return self.write_api_response("", False, "This video details cannot be editted as it is not owned by you.")

                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                    '''
                dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
                if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                    return self.write_api_response("", False, "Upload video configuration not set")

            dropbox_study_material_file_path = ""
            for file_data in db_result_study_material:
                if dropbox_file_id in file_data:
                    dropbox_study_material_file_path = file_data[2]
                    db_result_study_material.remove(file_data)
                    break

            if dropbox_study_material_file_path:
                dropbox_path_config = getDropboxAppsBasePaths()
                async with aiohttp.ClientSession() as session:
                    url = "https://api.dropboxapi.com/2/files/delete_v2"    # Dropbox api to delete file.
                    req_headers = {
                        'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                    }
                    data = {
                        "path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_study_material_file_path
                    }
                    async with session.post(url, json=data, headers=req_headers) as resp:
                        if resp.status != 200:
                            return self.write_api_response("", False, "Error in deleting study material.")

                updated_study_material_data = escape.json_encode(db_result_study_material) if len(db_result_study_material) else None
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_video_courses_dropbox_videos
                            SET study_material = $1
                            WHERE ID = $2 AND origin_wl_id = $3;
                            '''
                        await connection.execute(q, updated_study_material_data, video_id, self.eg_hosttable_prefix)
                return self.write_api_response(1)
            return self.write_api_response("", False, 'Something Went Wrong')

        elif action == "change_video_visibility_status":
            course_id = int(self.get_body_argument('course_id'))
            video_id = int(self.get_body_argument('video_id'))
            visibility_status = True if int(self.get_body_argument("visibility_status")) == 1 else None

            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_video_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Not allowed to change status as this course is not owned by you.")
                async with connection.transaction():
                    q = '''
                        UPDATE eg_video_courses_dropbox_videos
                        SET active = $1
                        WHERE ID = $2;
                        '''
                    await connection.execute(q, visibility_status, video_id)

            return self.write_api_response(1)

        elif action == "get_video_play_analytics":
            video_id = int(self.get_body_argument('video_id'))
            analytics_data = list()
            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_video_courses_dropbox_videos WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, video_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Not allowed to show as this video is not owned by you.")
                q = '''
                    SELECT EU.user_name, EU.user_email, COUNT(1) AS play_count
                    FROM eg_dropbox_video_play_analytics AS DVPA
                    INNER JOIN eg_%s_users AS EU ON EU.ID = DVPA.user_id
                    WHERE DVPA.video_id = $1 AND DVPA.origin_wl_id = $2
                    GROUP BY EU.user_name, EU.user_email;
                    ''' % self.eg_hosttable_prefix
                db_result_video_play_analytics = await connection.fetch(q, video_id, self.eg_hosttable_prefix)
            if db_result_video_play_analytics is not None:
                analytics_data = [[_['user_name'], _['user_email'], _['play_count']] for _ in db_result_video_play_analytics]
            return self.write_api_response(analytics_data)

        elif action == 'update_folder_details':
            parent_id = int(self.get_body_argument('folder_id')) if self.get_body_argument('folder_id', None) is not None else None
            parent_name = self.get_body_argument('folder_name', None)

            if parent_id == None or parent_name == None:
                return self.write_api_response("", False, "Invalid Folder ID and Folder Name Combination")

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_course_videos_classification AS CVC 
                        SET parent_name = $1 
                        FROM eg_video_courses AS VC 
                        WHERE VC.ID = CVC.video_course_id AND CVC.ID = $2 AND VC.origin_wl_id = $3;
                        '''
                    await connection.execute(q, parent_name, parent_id, self.eg_hosttable_prefix)
            return self.write_api_response(1)

        else:
            return self.write_api_response("", False, "Invalid action")


class ERP(BaseHandler):
    @userAccessByRole
    async def get(self):
        # Basic feature enable check for all requests due to the sensitivity of ERP.
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_erp';"
            ft_allow_erp = await connection.fetchval(q, self.eg_hosttable_prefix)
        if not ft_allow_erp:
            return self.write_api_response("", False, "ERP not enabled on server")

        action = self.get_argument('action', None)

        if action is None:
            return self.render('wl_admin/erp/erp.html', rdata=self.eg_hosttable_meta)

        elif action == 'fee_structure':
            return self.render('wl_admin/erp/fee_structure.html', rdata=self.eg_hosttable_meta)

        else:
            return self.write_api_response("", False, "Invalid action")

    @userAccessByRole
    async def post(self):
        # Basic feature enable check for all API calls due to the sensitivity of ERP.
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_erp';"
            db_result_ft_allow_erp = await connection.fetchval(q, self.eg_hosttable_prefix)
        if db_result_ft_allow_erp is None:
            return self.write_api_response("", False, "ERP not enabled on server")

        action = self.get_body_argument("action")

        if action == "update_user_details_using_email":
            '''
            Currently this API has been created to fulfill the requirements of the Shaman ERP.
            Given the sensitivity of this API, its strictly disallowed for priviledge client id.
            '''
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                return self.write_api_response("", False, "API not allowed")

            old_user_email = self.get_body_argument('old_user_email')
            user_name  = self.get_body_argument('user_name')
            user_phone = self.get_body_argument('user_phone')
            user_email = self.get_body_argument('user_email')
            country_code = self.get_body_argument('country_code', None)

            # Sanitize emails
            old_user_email = old_user_email.strip().lower()
            user_email = user_email.strip().lower()
            if not old_user_email or not user_email:
                return self.write_api_response("", False, "Invalid email")

            # Sanitize phone number
            user_phone = await sanitizePhoneNo(user_phone)

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
                international_client = await connection.fetchval(q, 'ft_allow_international_currency', self.eg_hosttable_prefix)
                if international_client is None and (not user_phone or len(user_phone) != 10):
                    return self.write_api_response("", False, "Invalid phone number")

                # Check if current user id can be obtained using the "old_user_email"
                q = "SELECT ID FROM eg_%s_users WHERE user_email = $1;" % self.eg_hosttable_prefix
                user_id = await connection.fetchval(q, old_user_email)
                if user_id is None:
                    return self.write_api_response("", False, "Current user doesn't exist on Testseries. Hence cannot be edited!")
                # Check no other user exists with the provided "user_email" and "user_phone"
                q = '''
                    SELECT ID, user_email, user_phone
                    FROM eg_%s_users
                    WHERE (user_email = $1 OR user_phone = $2) AND ID != $3;
                    ''' % self.eg_hosttable_prefix
                db_result_user_details = await connection.fetchrow(q, user_email, user_phone, user_id)
                if db_result_user_details is not None:
                    if db_result_user_details['user_email'] == user_email:
                        return self.write_api_response("", False, "Email is already used for another user!")
                    elif db_result_user_details['user_phone'] == user_phone:
                        return self.write_api_response("", False, "Phone no is already used for another user!")

                # Update user details and logout the user if loggedin so that existing session having old details get removed from DB and client devices
                async with connection.transaction():
                    additional_q = ''
                    arguments_list = [user_name, user_phone, user_email, user_id]
                    if country_code:
                        additional_q = ', phone_country_code = $5'
                        arguments_list.append(country_code)
                    q = 'UPDATE eg_%s_users SET user_name = $1, user_phone = $2, user_email = $3%s WHERE ID = $4;' % (self.eg_hosttable_prefix, additional_q)
                    await connection.execute(q, *arguments_list)
                    q = "DELETE FROM eg_%s_login_session WHERE user_id = $1;" % self.eg_hosttable_prefix
                    await connection.execute(q, user_id)
            return self.write_api_response(1)

        elif action == "get_paid_classes_details":
            ft_allow_erp = escape.json_decode(db_result_ft_allow_erp)

            async with aiohttp.ClientSession() as session:
                req_headers = {"Authorization": "Bearer %s" % ft_allow_erp['api_auth_token']}
                url = "%s/wp-json/eg_shaman/v1/get_nonfree_class_details" % ft_allow_erp['base_url']
                async with session.post(url, headers=req_headers) as resp:
                    try:
                        data = await resp.json()
                        if data['status']:
                            return self.write_api_response({
                                'min_price': float(os.getenv('ERP_SCHOOL_FEES_BASE_PRICE')),
                                'data': data['data']
                            })
                        else:
                            return self.write_api_response("", False, data["msg"])
                    except:
                        return self.write_api_response("", False, "Invalid response from ERP server")

        elif action == "load_existing_fees_data":
            ft_allow_erp = escape.json_decode(db_result_ft_allow_erp)

            async with aiohttp.ClientSession() as session:
                req_headers = {"Authorization": "Bearer %s" % ft_allow_erp['api_auth_token']}
                url = "%s/wp-json/eg_shaman/v1/get_existing_fee_structure" % ft_allow_erp['base_url']
                async with session.post(url, headers=req_headers) as resp:
                    try:
                        data = await resp.json()
                        if data['status']:
                            return self.write_api_response(data['data'])
                        else:
                            return self.write_api_response("", False, data["msg"])
                    except:
                        return self.write_api_response("", False, "Invalid response from ERP server")

        elif action == 'create_new_fee':
            fee_name = await self.sanitize_input(self.get_body_argument('fee_name'))
            class_id = int(self.get_body_argument('class_id'))
            curr_price = float(self.get_body_argument('curr_price'))

            ft_allow_erp = escape.json_decode(db_result_ft_allow_erp)
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value FROM eg_whitelabel_client_features 
                    WHERE meta_key = $1 AND client_id = $2;
                    '''
                currency_code = 'INR'
                currency_id = await connection.fetchval(q, 'ft_allow_international_currency', self.eg_hosttable_prefix )
                if currency_id is not None:
                    currency_code_obj = await getCurrencyDetailsByCurrencyId(connection, currency_id)
                    currency_code = currency_code_obj['code']

            async with aiohttp.ClientSession() as session:
                req_headers = { "Authorization": "Bearer %s" % ft_allow_erp['api_auth_token'] }
                req_body = {
                    'fee_name': fee_name,
                    'curr_price': curr_price,
                    '_related_class[]': class_id,
                    'currency_code': currency_code
                }
                url = "%s/wp-json/eg_shaman/v1/create_class_product" % ft_allow_erp['base_url']
                async with session.post(url, data=req_body, headers=req_headers) as resp:
                    try:
                        data = await resp.json()
                        if data['status']:
                            # If the package is successfully created in the ERP database, then create the same in shaman database while also keeping a reference to the wordpress.
                            product_id = int(data['data'])
                            async with self.settings['pool'].acquire() as connection:
                                async with connection.transaction():
                                    q = '''
                                        INSERT INTO eg_school_fees(origin_wl_id, fees_name, orig_price, curr_price, wp_product_id)
                                        VALUES($1, $2, $3, $4, $5);
                                        '''
                                    await connection.execute(q, self.eg_hosttable_prefix, fee_name, curr_price, curr_price, product_id)
                            return self.write_api_response(1)
                        else:
                            return self.write_api_response("", False, data["msg"])
                    except:
                        return self.write_api_response("", False, "Invalid response from ERP server")
                    
        elif action == 'update_fee_structure':
            product_id = int(self.get_body_argument('product_id'))
            fee_name = await self.sanitize_input(self.get_body_argument('fee_name'))
            curr_price = float(self.get_body_argument('curr_price'))

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT ID FROM eg_school_fees WHERE wp_product_id = $1 AND origin_wl_id = $2;"
                fee_id = await connection.fetchval(q, product_id, self.eg_hosttable_prefix)

            if fee_id is None:
                return self.write_api_response("", False, "Invalid Fee Structure")
            else:
                ft_allow_erp = escape.json_decode(db_result_ft_allow_erp)
                req_headers = { "Authorization": "Bearer %s" % ft_allow_erp['api_auth_token'] }
                req_body = {
                    'product_id': product_id,
                    'fee_name': fee_name,
                    'curr_price': curr_price
                }
                
                async with aiohttp.ClientSession() as session:
                    url = "%s/wp-json/eg_shaman/v1/update_fee_structure" % ft_allow_erp['base_url']
                    async with session.post(url, data=req_body, headers=req_headers) as resp:
                        try:
                            data = await resp.json()
                            if data['status']:
                                async with self.settings['pool'].acquire() as connection:
                                    async with connection.transaction():
                                        q = '''
                                        UPDATE eg_school_fees
                                        SET fees_name = $1, orig_price = $2, curr_price = $3
                                        WHERE wp_product_id = $4 AND origin_wl_id = $5;
                                        '''
                                        await connection.execute(q, fee_name, curr_price, curr_price, product_id, self.eg_hosttable_prefix)
                                return self.write_api_response(1)
                            else:
                                return self.write_api_response("", False, data["msg"])
                        except:
                            return self.write_api_response("", False, "Invalid response from ERP server")
                    
        elif action == 'del_fee_structure':
            product_id = int(self.get_argument('product_id'))

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT ID FROM eg_school_fees WHERE wp_product_id = $1 AND origin_wl_id = $2;"
                fee_id = await connection.fetchval(q, product_id, self.eg_hosttable_prefix)
                if fee_id is None:
                    return self.write_api_response("", False, "Invalid Fee Structure")
                q = "SELECT COUNT(1) FROM eg_%s_payment_transactions WHERE erpsf_id = $1;" % self.eg_hosttable_prefix
                total_fee_transaction = await connection.fetchval(q, fee_id)
 
            if total_fee_transaction > 0:
                return self.write_api_response("", False, "Cannot delete, students already pay this fee")
            else:
                req_body = {
                    'product_id': product_id
                }
                ft_allow_erp = escape.json_decode(db_result_ft_allow_erp)
                req_headers = {"Authorization": "Bearer %s" % ft_allow_erp['api_auth_token']}
                async with aiohttp.ClientSession() as session:
                    url = "%s/wp-json/eg_shaman/v1/delete_fee_data" % ft_allow_erp['base_url']
                    async with session.post(url, data=req_body, headers=req_headers) as resp:
                        try:
                            data = await resp.json()
                            if data['status']:
                                async with self.settings['pool'].acquire() as connection:
                                    async with connection.transaction():
                                        q = "DELETE FROM eg_school_fees WHERE wp_product_id = $1 AND origin_wl_id = $2;"
                                        await connection.execute(q, product_id, self.eg_hosttable_prefix)
                                return self.write_api_response(data['msg'])
                            else:
                                return self.write_api_response("", False, data["msg"])
                        except:
                            return self.write_api_response("", False, "Invalid response from ERP server")
                        
        elif action == 'erp_offline_payment':
            product_id = int(self.get_body_argument('product_id'))
            txnid = self.get_body_argument('txnid')
            class_name = self.get_body_argument('class_name')
            user_email = self.get_body_argument('user_email')
            pay_type = "COD"
            
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT ID, fees_name, orig_price FROM eg_school_fees WHERE wp_product_id = $1 AND origin_wl_id = $2;"
                fee_detail = await connection.fetchrow(q, product_id, self.eg_hosttable_prefix)
                if fee_detail is None:
                    return self.write_api_response("", False, "Invalid Fee Structure")

                q = "SELECT ID, user_name FROM eg_%s_users WHERE user_email = $1;"% self.eg_hosttable_prefix
                user_detail = await connection.fetchrow(q, user_email)
                if user_detail is None:
                    return self.write_api_response("", False, "Invalid User")

                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
                currency_id = await connection.fetchval(q, "ft_allow_international_currency", self.eg_hosttable_prefix)
                if currency_id is None:
                    currency_symbol = "₹"
                else:
                    supported_currency = await getCurrencyDetailsByCurrencyId(connection, currency_id)
                    currency_symbol = supported_currency['symbol']
                
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_%s_offline_payment_session(user_id, txnid, amount, pay_type, erpsf_id, status)
                        VALUES($1, $2, $3, $4, $5, $6);
                        '''% self.eg_hosttable_prefix
                    await connection.execute(q, user_detail['id'], txnid, fee_detail['orig_price'], pay_type, fee_detail['id'], 2)
                
                body = '''
                    Dear %s,<br><br>
                    I hope this email finds you well. I am writing to inform you that your class %s payment for %s has been successfully processed. We are delighted to confirm that your transaction has been completed, and the payment has been recorded in our system.<br><br>
                    The details of your payment are as follows:<br><br>
                    Amount: <b>%s%s</b><br>
                    Transaction ID: <b>%s</b><br><br>
                    If you have any questions or require further assistance, please feel free to reach out to our support team. We are here to help you every step of the way.<br><br>
                    Once again, thank you for your payment and for choosing %s. We are committed to your success and are dedicated to providing you with the best educational resources and support.<br><br>
                    Best regards,<br>
                    %s<br>
                    <a href="tel:%s" target="_blank">%s</a>
                    ''' % (user_detail['user_name'], class_name, fee_detail['fees_name'], currency_symbol, fee_detail['orig_price'], txnid, self.eg_hosttable_meta['name_brand'], self.eg_hosttable_meta['name_brand'], self.eg_hosttable_meta['contact_no'], self.eg_hosttable_meta['contact_no'])
                    
                ds_userdetails = {
                    'generic_mail_subject': "Payment Confirmation for %s." % fee_detail['fees_name'],
                    'generic_mail_body': body,
                    'user_id': user_detail['id']
                }
                await sendMailNotification( self.settings['pool'], self.eg_hosttable_prefix, "GENERIC_MAIL", "USER", ds_userdetails)
                
            return self.write_api_response(1)


class ELibraryPackages(BaseHandler):
    @userAccessByRole
    def get(self):
        return self.render("wl_admin/packages/e_library_packages.html", rdata=self.eg_hosttable_meta)

    @userAccessByRole
    async def post(self):
        action = self.get_body_argument('action')

        if action == "get_uploaded_ebooks":
            page = int(self.get_body_argument('page_id', 1))
            max_rows_per_page = 15
            offset = (page - 1) * max_rows_per_page
            # Get exam filter args
            exam_filter_level = self.get_body_argument('exam_filter_level', None)
            if exam_filter_level is not None:
                exam_filter_level = int(exam_filter_level)
                exam_filter_level_id = int(self.get_body_argument("exam_filter_level_id"))
            # Get ebook name args
            ebook_name = self.get_body_argument('ebook_name', None)

            # Start preparing the optional query args structure
            optional_argument_start_idx = 4
            optional_q, optional_q_args = [], []
            # Add optional fiter "exam_filter_level"
            if exam_filter_level is not None:
                q = "L%s.ID = $%s" % (exam_filter_level, len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append(exam_filter_level_id)
            # Add optional fiter "ebook_name"
            if ebook_name is not None:
                q = "CEB.ebook_name ILIKE $%s" % (len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append("%%%s%%" % ebook_name.strip())

            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT CDEB.ID, CDEB.ebook_name, CDEB.date_created::TEXT, COUNT(1) OVER() AS total_row_count
                    FROM eg_ebook_courses_dropbox_ebooks AS CDEB
                    INNER JOIN eg_ebook_course_and_ebook_mapping AS CEBM ON CEBM.ebook_id = CDEB.ID
                    INNER JOIN eg_ebook_courses AS EBC ON EBC.ID = CEBM.course_id
                    LEFT JOIN eg_exams AS L2 ON L2.ID = EBC.l2_id
                    LEFT JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    LEFT JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE EBC.origin_wl_id = $1 %s
                    GROUP BY CDEB.ID
                    ORDER BY CDEB.date_created DESC
                    LIMIT $2 OFFSET $3;
                    ''' % mod_optional_q
                db_result_ebooks = await connection.fetch(q, self.eg_hosttable_prefix, max_rows_per_page, offset, *optional_q_args)
            response_ds = {
                'max_row_per_page' : max_rows_per_page,
                'count': db_result_ebooks[0]['total_row_count'] if db_result_ebooks else 0,
                'ebooks_data': [
                    [
                        row['id'],
                        row['ebook_name'],
                        row['date_created']
                    ] for row in db_result_ebooks
                ],
            }
            return self.write_api_response(response_ds)

        elif action == "get_existing_courses":
            page = int(self.get_body_argument('page_id', 1))
            max_rows_per_page = 15
            offset = (page - 1) * max_rows_per_page
            # Get exam filter args
            exam_filter_level = self.get_body_argument('exam_filter_level', None)
            if exam_filter_level is not None:
                exam_filter_level = int(exam_filter_level)
                exam_filter_level_id = int(self.get_body_argument("exam_filter_level_id"))
            # Get ebook name args
            course_name = self.get_body_argument('course_name', None)

            # Start preparing the optional query args structure
            optional_argument_start_idx = 4
            optional_q, optional_q_args = [], []
            # Add optional fiter "exam_filter_level"
            if exam_filter_level is not None:
                q = "L%s.ID = $%s" % (exam_filter_level, len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append(exam_filter_level_id)
            # Add optional fiter "course_name"
            if course_name is not None:
                q = "EBC.course_name ILIKE $%s" % (len(optional_q_args) + optional_argument_start_idx)
                optional_q.append(q)
                optional_q_args.append("%%%s%%" % course_name.strip())

            optional_q = ' AND '.join(optional_q)
            mod_optional_q = " AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EBC.ID, EBC.course_name, EBC.l2_id, EBC.orig_price::FLOAT, EBC.curr_price::FLOAT, EBC.active, EBC.date_created::TEXT, EBC.course_logo_mobile, EBC.course_logo_desktop, (ARRAY_AGG(COALESCE(LL2.exam_name, L2.exam_name)))[1] AS l2_name, COUNT(CEBM.ID) AS total_ebooks, COUNT(1) OVER() AS total_row_count
                    FROM eg_ebook_courses AS EBC
                    LEFT JOIN eg_ebook_course_and_ebook_mapping AS CEBM ON CEBM.course_id = EBC.ID
                    INNER JOIN eg_exams AS L2 ON L2.ID = EBC.l2_id
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE origin_wl_id = $1 %s
                    GROUP BY EBC.ID
                    ORDER BY date_created DESC
                    LIMIT $2 OFFSET $3;
                    ''' % (self.eg_hosttable_prefix, mod_optional_q)
                db_result_courses = await connection.fetch(q, self.eg_hosttable_prefix, max_rows_per_page, offset, *optional_q_args)
            response_ds = {
                'max_row_per_page' : max_rows_per_page,
                'count': db_result_courses[0]['total_row_count'] if db_result_courses else 0,
                'courses_data': [
                    [
                        row['id'],
                        row['course_name'],
                        row['orig_price'],
                        row['curr_price'],
                        row['active'],
                        row['total_ebooks'],
                        row['l2_name'],
                        "/tests/%s/%s" % (row['l2_id'], seo_transform(row['l2_name'])),
                        row['date_created'],
                        row['course_logo_mobile'],
                        row['course_logo_desktop']
                    ] for row in db_result_courses
                ],
            }
            return self.write_api_response(response_ds)

        elif action == "get_ebook_details_in_course":
            course_id = int(self.get_body_argument("course_id"))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT CDEB.ID, CEBM.parent_id, CEBC.parent_name, CDEB.ebook_name, CDEB.date_created::TEXT, CEBM.is_free IS TRUE AS is_free
                    FROM eg_ebook_courses AS EBC
                    INNER JOIN eg_ebook_course_and_ebook_mapping AS CEBM ON CEBM.course_id = EBC.ID
                    INNER JOIN eg_ebook_courses_dropbox_ebooks AS CDEB ON CDEB.ID = CEBM.ebook_id
                    LEFT JOIN eg_ebook_course_classification AS CEBC ON CEBC.id = CEBM.parent_id
                    WHERE EBC.origin_wl_id = $1 AND EBC.ID = $2
                    ORDER BY CEBM.popularity, CDEB.date_created;
                    '''
                db_result_ebooks = await connection.fetch(q, self.eg_hosttable_prefix, course_id)
            if len(db_result_ebooks) == 0:
                return self.write_api_response("", False, "Invalid course id")
            else:
                response_ds, folder_details = dict(), dict()
                response_ds['ebook_course_details'] = [[row['id'], row['ebook_name'], row['date_created'], row['is_free'], row['parent_id']] for row in db_result_ebooks]
                # Create folder_details
                if db_result_ebooks[0]['parent_id'] is not None:
                    # If the first 'parent_id' is present then make and append 'folder_details' to 'response_ds'
                    for row in db_result_ebooks:
                        folder_details[row['parent_id']] = row['parent_name']
                    # Add key 'folder_details' if folders are present
                    response_ds['folder_details'] = folder_details
                return self.write_api_response(response_ds)

        elif action == 'get_temp_dropbox_upload_config':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'dropbox_temp_data_upload_access_token';
                    '''
                dropbox_temp_data_upload_access_token = await connection.fetchval(q)
            if not dropbox_temp_data_upload_access_token:
                return self.write_api_response("", False, "Upload ebook configuration not set")

            response_ds = {
                'dropbox_access_token': dropbox_temp_data_upload_access_token,
                # In the below path we are adding current month as well to keep things more organized in dropbox
                'media_dump_path': getWhitelabelClientMediaLocation('ebook_course_images', self.eg_hosttable_prefix) + "/" + getCurrentTime().astimezone(tz.gettz('Asia/Kolkata')).strftime("%b-%Y")
            }
            return self.write_api_response(response_ds)

        elif action == 'finalize_temp_uploaded_ebook':
            ebook_title = self.get_body_argument("ebook_title")
            dropbox_ebook_file_path = self.get_body_argument("dropbox_ebook_file_path")
            dropbox_ebook_file_id = self.get_body_argument("dropbox_ebook_file_id")

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                    '''
                dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
            if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                return self.write_api_response("", False, "Upload ebook configuration not set")

            # Move files to permanent dropbox location
            async with aiohttp.ClientSession() as session:
                dropbox_path_config = getDropboxAppsBasePaths()
                url = "https://api.dropboxapi.com/2/files/move_v2"
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                data = {
                    "from_path": dropbox_path_config["dropbox_base_path_temp_folder"] + dropbox_ebook_file_path,
                    "to_path": dropbox_path_config["dropbox_base_path_live_folder"] + dropbox_ebook_file_path
                }
                async with session.post(url, json=data, headers=req_headers) as resp:
                    if resp.status != 200:
                        return self.write_api_response('', False, "Something went wrong!")

            # Insert the new ebook entry in DB
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_ebook_courses_dropbox_ebooks(origin_wl_id, user_id, ebook_name, dropbox_ebook_path, dropbox_ebook_file_id)
                        VALUES($1, $2, $3, $4, $5)
                        RETURNING ID;
                        '''
                    uploaded_ebook_id = await connection.fetchval(q, self.eg_hosttable_prefix, self.current_user, ebook_title, dropbox_ebook_file_path, dropbox_ebook_file_id)
                response_ds = {
                    "ebook_id": uploaded_ebook_id
                }
                return self.write_api_response(response_ds)

        elif action == 'create_ebook_course':
            l2_id = int(self.get_body_argument("l2_id"))
            course_name = self.get_body_argument("course_name")
            original_price = float(self.get_body_argument("original_price"))
            current_price = float(self.get_body_argument("current_price"))
            attached_ebook_data = escape.json_decode(self.get_body_argument("attached_ebook_data"))

            # As the desktop version of the ebook course is not ready, we are disabling making it desktop banner image mandatory in the request body
            # TODO: When the desktop version is ready, make sure to get the existing courses images uplaoded and make the column to have "NOT NULL" constarint.
            if self.request.files.get("course_image_desktop", None) is not None:
                raw_file_course_image_desktop = self.request.files.get("course_image_desktop")[0]
                file_path_course_image_desktop = saveImageFileUsingFileHandle("ebook_course_images", self.eg_hosttable_prefix, raw_file_course_image_desktop)
            else:
                file_path_course_image_desktop = None
            # Mobile image is mandatory
            raw_file_course_image_mobile = self.request.files.get("course_image_mobile")[0]
            file_path_course_image_mobile = saveImageFileUsingFileHandle("ebook_course_images", self.eg_hosttable_prefix, raw_file_course_image_mobile)

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_ebook_courses(origin_wl_id, user_id, l2_id, course_name, course_logo_desktop, course_logo_mobile, orig_price, curr_price)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                        RETURNING ID;
                        '''
                    ebook_course_id = await connection.fetchval(q, self.eg_hosttable_prefix, self.current_user, l2_id, course_name, file_path_course_image_desktop, file_path_course_image_mobile, original_price, current_price)
                    if len(attached_ebook_data[0]) == 2:
                        # If only 'ebook_id' and 'is_free' is sent from front-end
                        q = '''
                            INSERT INTO eg_ebook_course_and_ebook_mapping (course_id, ebook_id, is_free)
                            VALUES ($1, $2, $3);
                            '''
                        await connection.executemany(q, [[ebook_course_id, row[0], row[1]] for row in attached_ebook_data])
                    elif len(attached_ebook_data[0]) == 4:
                        '''
                        If 'ebook_id', 'is_free', 'folder_name' and 'folder_index' is sent from front-end then:
                        Create entries in 'eg_ebook_course_classification' and replace folder names with 'parent_id' in attached_ebook_data to enable writing 'parent_id' in 'eg_ebook_course_and_ebook_mapping'
                        '''
                        visited_folder_indexes, db_result_parent_id_in_current_course = [], None
                        for ebook_data in attached_ebook_data:
                            if ebook_data[3] not in visited_folder_indexes:
                                q = '''
                                    INSERT INTO eg_ebook_course_classification (ebook_course_id, parent_name)
                                    VALUES ($1, $2)
                                    RETURNING ID;
                                    '''
                                db_result_parent_id_in_current_course = await connection.fetchval(q, ebook_course_id, ebook_data[2])
                                visited_folder_indexes.append(ebook_data[3])
                            q = '''
                                INSERT INTO eg_ebook_course_and_ebook_mapping (course_id, ebook_id, is_free, parent_id)
                                VALUES ($1, $2, $3, $4);
                                '''
                            await connection.execute(q, ebook_course_id, ebook_data[0], ebook_data[1], db_result_parent_id_in_current_course)
            return self.write_api_response(1)

        elif action == 'save_edited_ebook_course_details':
            course_id   = int(self.get_body_argument("course_id"))
            course_name = self.get_body_argument("course_name")
            curr_price  = float(self.get_body_argument("curr_price"))
            orig_price  = float(self.get_body_argument("orig_price"))
            is_active   = self.get_body_argument("is_active") == "1"
            previous_course_banner_img_path = self.get_body_argument("previous_course_banner_img_path", None)
            raw_file_course_image = self.request.files.get("course_banner_image", None)
            previous_course_desktop_banner_img_path = self.get_body_argument("previous_course_desktop_banner_img_path", None)
            raw_file_course_desktop_image = self.request.files.get("course_banner_desktop_image", None)
            additional_q = ""
            arguments_list = [course_name, curr_price, orig_price, is_active, self.eg_hosttable_prefix, course_id]
            query_argument_count = 6

            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_ebook_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Editing not allowed as this course is not owned by you.")

                if raw_file_course_image is not None:
                    query_argument_count += 1
                    file_path_course_image = saveImageFileUsingFileHandle("ebook_course_images", self.eg_hosttable_prefix, raw_file_course_image[0])
                    additional_q += ", course_logo_mobile = $%s" % query_argument_count
                    arguments_list.append(file_path_course_image)
                    if previous_course_banner_img_path:
                        image_file_name = previous_course_banner_img_path.split("/")[-1]
                        if image_file_name != "null":
                            deleteImageFileUsingIdFilename('ebook_course_images', self.eg_hosttable_prefix, image_file_name)

                if raw_file_course_desktop_image is not None:
                    query_argument_count += 1
                    file_path_course_image = saveImageFileUsingFileHandle("ebook_course_images", self.eg_hosttable_prefix, raw_file_course_desktop_image[0])
                    additional_q += ", course_logo_desktop = $%s" % query_argument_count
                    arguments_list.append(file_path_course_image)
                    if previous_course_desktop_banner_img_path:
                        image_file_name = previous_course_desktop_banner_img_path.split("/")[-1]
                        if image_file_name != "null":
                            deleteImageFileUsingIdFilename('ebook_course_images', self.eg_hosttable_prefix, image_file_name)

                # Update course details
                async with connection.transaction():
                    q = '''
                        UPDATE eg_ebook_courses
                        SET course_name = $1, curr_price =  $2, orig_price = $3, active = $4 %s
                        WHERE origin_wl_id = $5 AND ID = $6;
                        ''' % additional_q
                    await connection.execute(q, *arguments_list)
            if raw_file_course_image is not None:
                return self.write_api_response(file_path_course_image)
            return self.write_api_response(1)

        elif action == 'delete_ebook_course':
            async def getOwnedEbooksUsageInCurrentCourse(connection, course_id, ebook_id, parent_id):
                '''
                Check if the included ebook are used in any other course.
                1. Now to do this we need to make sure that only those ebook should be checked for deletion which were owned by the domain "origin_wl_id",
                   becase a client can be using ebook from other clients.
                2. Also we don't do a check of "origin_wl_id" on table "eg_ebook_courses" because there can be courses created by other client where current client's ebook are getting used, which we wouldn't want to miss out in the usage details.
                   And no need to worry about the case of security because before passing "course_id" to "getOwnedEbooksUsageInCurrentCourse()" we have already verified that the "course_id" is owned by the current client.

                Also do note that we will be directly basing our ebook delete queries from the ids received in this query.
                Therefore be very careful while updating this query in future.

                Disclaimer: The query was originally written to delete ebook course directly. Then we later modified to delete only the ebook that is available in the ebook course.
                            So we added the concept of 2 variables "q_args" and "ebook_id_sub_query".
                            We tried to include the logic in this only because it was similar to deleting the course and would prevent repeating the code.
                '''
                q_args = [course_id, self.eg_hosttable_prefix]
                ebook_id_sub_query = '''
                    SELECT CDEB.ID
                    FROM eg_ebook_course_and_ebook_mapping AS CEBM
                    INNER JOIN eg_ebook_courses_dropbox_ebooks AS CDEB ON CDEB.ID = CEBM.ebook_id
                    WHERE CEBM.course_id = $1 AND CDEB.origin_wl_id = $2
                    '''
                if ebook_id is not None:
                    ebook_id_sub_query += "AND CDEB.ID = $3"
                    q_args.append(ebook_id)

                if parent_id is not None:
                    ebook_id_sub_query += "AND CEBM.parent_id = $3"
                    q_args.append(parent_id)

                q = '''
                    SELECT EBC.ID AS course_id, EBC.course_name, EBC.course_logo_desktop, EBC.course_logo_mobile, ARRAY_AGG(CEBM.ebook_id) AS ebook_ids
                    FROM eg_ebook_courses AS EBC
                    INNER JOIN eg_ebook_course_and_ebook_mapping AS CEBM ON CEBM.course_id = EBC.ID
                    WHERE CEBM.ebook_id IN (%s)
                    GROUP BY EBC.ID;
                    ''' % ebook_id_sub_query
                db_result_ebook_in_courses_usage = await connection.fetch(q, *q_args)
                if len(db_result_ebook_in_courses_usage) == 0:
                    # This condition is to make sure that even with 0 owned ebook in the current course, we still get the current course information like name, logo, etc because it needs to be sent back by the function "getOwnedEbooksUsageInCurrentCourse()"
                    q = '''
                        SELECT EBC.ID AS course_id, EBC.course_name, EBC.course_logo_desktop, EBC.course_logo_mobile, ARRAY[]::INT[] AS ebook_ids
                        FROM eg_ebook_courses AS EBC
                        WHERE EBC.ID = $1 AND EBC.origin_wl_id = $2;
                        '''
                    db_result_ebook_in_courses_usage = await connection.fetch(q, course_id, self.eg_hosttable_prefix)
                ebook_usage_insight = dict()
                for db_row in db_result_ebook_in_courses_usage:
                    ebook_usage_insight[db_row['course_id']] = {
                        "course_name": db_row['course_name'],
                        "course_logo_desktop": db_row['course_logo_desktop'],
                        "course_logo_mobile": db_row['course_logo_mobile'],
                        "ebook_ids": db_row['ebook_ids']
                    }
                return ebook_usage_insight

            sub_action = self.get_body_argument("sub_action")
            delete_course_id = int(self.get_body_argument("course_id"))
            # "ebook_id" is an optional field in POST. When its not present it implies that course deletion is happening and later we will selectively pick ebook ids in the course id using "getOwnedEbooksUsageInCurrentCourse()".
            # And when "ebook_id" is present, it implies that only a particular ebook deletion is happening.
            no_course_deletion_only_selected_ebook_id_to_delete = self.get_body_argument("ebook_id", None)
            if no_course_deletion_only_selected_ebook_id_to_delete is not None:
                no_course_deletion_only_selected_ebook_id_to_delete = int(no_course_deletion_only_selected_ebook_id_to_delete)

            # "parent_id" is an optional field in POST. When its not present it implies that course deletion is happening and later we will selectively pick ebook ids in the course id using "getOwnedEbooksUsageInCurrentCourse()".
            # And when "parent_id" is present, it implies that only a particular folder deletion is happening.
            no_course_deletion_only_selected_parent_id_to_delete = self.get_body_argument("folder_id", None)
            if no_course_deletion_only_selected_parent_id_to_delete is not None:
                no_course_deletion_only_selected_parent_id_to_delete = int(no_course_deletion_only_selected_parent_id_to_delete)

            # Basic checks to be done independant of delete "sub_action". That is why we are doing it here.
            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_ebook_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, delete_course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "This course cannot be deleted as it is not owned by you.")
                if no_course_deletion_only_selected_ebook_id_to_delete is not None:
                    # If "ebook_id" was passed in the request body, make sure to check if user has ownership on that ebook
                    q = "SELECT COUNT(1) FROM eg_ebook_courses_dropbox_ebooks WHERE ID = $1 AND origin_wl_id = $2;"
                    ebook_owned_by_domain = (await connection.fetchval(q, no_course_deletion_only_selected_ebook_id_to_delete, self.eg_hosttable_prefix)) == 1
                    if not ebook_owned_by_domain:
                        return self.write_api_response("", False, "This ebook cannot be deleted as it is not owned by you.")
                # Make sure that no-user has purchased the course.
                q = "SELECT COUNT(1) FROM eg_%s_payment_transactions WHERE ebook_course_id = $1;" % self.eg_hosttable_prefix
                course_purchased_by_user = await connection.fetchval(q, delete_course_id)
                if course_purchased_by_user:
                    return self.write_api_response("", False, "This %s cannot be deleted as it has been purchased by a user." % ("folder" if no_course_deletion_only_selected_parent_id_to_delete else "course"))
                # Get course usage insight
                ebook_usage_insight = await getOwnedEbooksUsageInCurrentCourse(connection, delete_course_id, no_course_deletion_only_selected_ebook_id_to_delete, no_course_deletion_only_selected_parent_id_to_delete)

            if sub_action == "step_1_check_usage_in_other_course":
                # We need to filter the current course id from the obtained one before sending back the response, as the front-end will be making
                # decisions based on the length of array being sent back in this response.
                response_ds = [course_details['course_name'] for course_id, course_details in ebook_usage_insight.items() if course_id != delete_course_id]
                return self.write_api_response(response_ds)

            elif sub_action == "step_2_delete_course":
                '''
                Deletion is performed in 3 steps:
                    1. Delete entries from DB in below tables:
                        > eg_ebook_course_and_ebook_mapping : Relevant for both course deletion and "ebook only" deletion
                        > eg_ebook_course_classification   : Relevant for only course deletion
                        > eg_ebook_courses_dropbox_ebooks   : Relevant for both course deletion and "ebook only" deletion
                        > eg_payment_temp_session           : Relevant for only course deletion
                        > eg_ebook_courses                  : Relevant for only course deletion

                    2. Delete files from Dropbox. It should be noted that we don't delete file from dropbox if its was a linked ebook
                       from table "eg_zoom_scheduled_live_classes". However we would delete its entry from table "eg_ebook_courses_dropbox_ebooks".

                    3. Remove the dumped course images on server (Relevant for only course deletion)

                It is safest to delete in the above mentioned order because if you choose to delete from dropbox first and after that
                goto the internal database to delete the entries and in case any error comes then we will end up having references for deleted ebook from dropbox in our database.
                '''
                skip_deleting_ebook_if_used_in_other_course = self.get_body_argument("skip_deleting_ebook_if_used_in_other_course", None) is not None

                '''
                It is very important to understand the idea of variable "delete_ebook_ids_from_dropbox":
                    • Any id present in it will be deleted from table "eg_ebook_courses_dropbox_ebooks" as well as from Dropbox, which means permanent irrecoverable deletion.

                    • This is different than normal case deletions, because situations can come when we are deleting ebook from only table "eg_ebook_course_and_ebook_mapping",
                      whereas the actual ebook will still remain in table "eg_ebook_courses_dropbox_ebooks" and Dropbox. This situation normally happens when the same ebook
                      is being used in multiple courses and user chooses to delete it only from current course.

                    • Its for this reason only that when we are only deleting a specific ebook (when "no_course_deletion_only_selected_ebook_id_to_delete" is not None),
                      the selected ebook might not necessarily be present in variable "delete_ebook_ids_from_dropbox", because if it occured in other course
                      we wouldn't want to delete the actual physical copy from "eg_ebook_courses_dropbox_ebooks" and Dropbox.
                      Therefore for such cases of explicit single ebook deleteion we rely on combination of "ebook_id" and "course_id" when deleting from table "eg_ebook_course_and_ebook_mapping".
                '''
                delete_ebook_ids_from_dropbox = set(ebook_usage_insight[delete_course_id]['ebook_ids'])
                if skip_deleting_ebook_if_used_in_other_course:
                    ebook_ids_in_other_courses =  set()
                    for course_id, course_details in ebook_usage_insight.items():
                        if course_id != delete_course_id:
                            ebook_ids_in_other_courses.update(course_details['ebook_ids'])
                    delete_ebook_ids_from_dropbox -= ebook_ids_in_other_courses

                # STEP 1: Delete entries from database. This is relevant even when "delete_ebook_ids_from_dropbox" is empty.
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            SELECT meta_value
                            FROM eg_general_configurations_data
                            WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                            '''
                        dropbox_move_data_from_temp_to_live_ebook_folder_access_token = await connection.fetchval(q)
                        if dropbox_move_data_from_temp_to_live_ebook_folder_access_token is None:
                            return self.write_api_response("", False, "Dropbox delete configuration not set")
                        
                        if no_course_deletion_only_selected_ebook_id_to_delete:
                            # Here if the use selected to skip deleting from other course, we should limit the query to only current course.
                            # In the other case we can delete directly using "ebook_id". Also its ok that its not covered in the course delettion query covered in above "if".
                            if skip_deleting_ebook_if_used_in_other_course:
                                q = "DELETE FROM eg_ebook_course_and_ebook_mapping WHERE ebook_id = $1 AND course_id = $2;"
                                await connection.execute(q, no_course_deletion_only_selected_ebook_id_to_delete, delete_course_id)
                            else:
                                q = "DELETE FROM eg_ebook_course_and_ebook_mapping WHERE ebook_id = $1;"
                                await connection.execute(q, no_course_deletion_only_selected_ebook_id_to_delete)
                        elif no_course_deletion_only_selected_parent_id_to_delete:
                            '''
                            In the below query we have intentionally used "parent_id" and "ebook_id" for following reasons:
                                • "parent_id" is needed in "WHERE" to delete the ebook mapping for ebook that are not owned by current client.
                                  Because if a folder included ebook uploaded by other client, then those ebook ids will not be present in "delete_ebook_ids_from_dropbox".

                                • "ebook_id" is needed in "WHERE" to delete the mapping from other courses where the ebook present in "delete_ebook_ids_from_dropbox" are being used.
                                  Not to worry for cases when it shouldn't be done, because when the user marked it not to be done in "skip_deleting_ebook_if_used_in_other_course", then those ebook ids will not be present in "delete_ebook_ids_from_dropbox"
                            '''
                            q = "DELETE FROM eg_ebook_course_and_ebook_mapping WHERE ebook_id = ANY($1::INT[]) OR parent_id = $2;"
                            await connection.execute(q, delete_ebook_ids_from_dropbox, no_course_deletion_only_selected_parent_id_to_delete)
                        # When "no_course_deletion_only_selected_ebook_id_to_delete" and no_course_deletion_only_selected_parent_id_to_delete is None , it implies that user had selected the course for deletion, and the SQL query for such cases is slighlty different as documented below.
                        else:
                            '''
                            In the below query we have intentionally used "course_id" and "ebook_id" for following reasons:
                                • "course_id" is needed in "WHERE" to delete the ebook mapping for ebook that are not owned by current client.
                                  Because if a course included ebook uploaded by other client, then those ebook ids will not be present in "delete_ebook_ids_from_dropbox".

                                • "ebook_id" is needed in "WHERE" to delete the mapping from other courses where the ebook present in "delete_ebook_ids_from_dropbox" are being used.
                                  Not to worry for cases when it shouldn't be done, because when the user marked it not to be done in "skip_deleting_ebook_if_used_in_other_course", then those ebook ids will not be present in "delete_ebook_ids_from_dropbox"
                            '''
                            q = "DELETE FROM eg_ebook_course_and_ebook_mapping WHERE ebook_id = ANY($1::INT[]) OR course_id = $2;"
                            await connection.execute(q, delete_ebook_ids_from_dropbox, delete_course_id)

                        # In the below query we can directly reference using "delete_ebook_ids_from_dropbox"
                        q = '''
                            DELETE FROM eg_ebook_courses_dropbox_ebooks
                            WHERE ID = ANY($1::INT[])
                            RETURNING dropbox_ebook_path;
                            '''
                        db_result_array_dropbox_ebook_id_files_info = await connection.fetch(q, delete_ebook_ids_from_dropbox)

                        # Again when "no_course_deletion_only_selected_ebook_id_to_delete" is None, it implies the case that course deletion is happeneing. And when its not None, only ebook deletion is happeneing.
                        # Hence for case when its not None, we shouldn't delete anything from the course table.
                        if no_course_deletion_only_selected_ebook_id_to_delete is None:
                            # Delete the course from "eg_ebook_courses" and allowed dependencies
                            q = "DELETE FROM eg_%s_payment_temp_session WHERE ebook_course_id = $1;" % self.eg_hosttable_prefix
                            await connection.execute(q, delete_course_id)
                            if no_course_deletion_only_selected_parent_id_to_delete is None:
                                # Remove parent from 'eg_ebook_course_classification' for a given course
                                q = '''
                                    DELETE FROM eg_ebook_course_classification
                                    WHERE ebook_course_id = $1;
                                    '''
                                await connection.execute(q, delete_course_id)
                                # Finally delete the course entry from main table
                                q = "DELETE FROM eg_ebook_courses WHERE ID = $1;"
                                await connection.execute(q, delete_course_id)
                            else:
                                # Remove parent from 'eg_ebook_course_classification' for a given folder
                                q = '''
                                    DELETE FROM eg_ebook_course_classification
                                    WHERE ID = $1;
                                    '''
                                await connection.execute(q, no_course_deletion_only_selected_parent_id_to_delete)

                '''
                STEP 2: Delete files from Dropbox if "db_result_array_dropbox_ebook_id_files_info" is not empty.
                '''
                if len(db_result_array_dropbox_ebook_id_files_info):
                    # Prepare the paths to delete. Also we are pre-pending the dropbox app root path to the paths obtained from
                    # DB as the app responsible for deleting the file is folder independant.
                    dropbox_files_to_delete, dropbox_path_config = set(), getDropboxAppsBasePaths()
                    for db_row in db_result_array_dropbox_ebook_id_files_info:
                        dropbox_files_to_delete.add(dropbox_path_config["dropbox_base_path_live_folder"] + db_row['dropbox_ebook_path'])

                    # Delete ebook files and thumbnails from dropbox
                    async with aiohttp.ClientSession() as session:
                        url = "https://api.dropboxapi.com/2/files/delete_batch"
                        req_headers = {
                            'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_ebook_folder_access_token
                        }
                        data = {
                            "entries": [
                                {
                                    "path": file_path
                                }
                                for file_path in dropbox_files_to_delete
                            ]
                        }
                        resp = await session.post(url, json=data, headers=req_headers)
                        resp_json = await resp.json()
                        if "error" in resp_json:
                            raise Exception("Unknown delete error error")

                # Again course image should only be deleted when its the case of course deletion that gets decided by "no_course_deletion_only_selected_ebook_id_to_delete"
                if no_course_deletion_only_selected_ebook_id_to_delete is None and no_course_deletion_only_selected_parent_id_to_delete is None:
                    # STEP 3: Remove the dumped course images on server (Remove the starting slash in image path when making OS calls from DB image paths)
                    if ebook_usage_insight[delete_course_id]['course_logo_desktop']:
                        # We are checking for existtence becasue desktop image is optional right now
                        course_logo_desktop = ebook_usage_insight[delete_course_id]['course_logo_desktop'].lstrip("/")
                        os.remove(course_logo_desktop)
                    course_logo_mobile = ebook_usage_insight[delete_course_id]['course_logo_mobile'].lstrip("/")
                    os.remove(course_logo_mobile)

                return self.write_api_response(1)

            else:
                return self.write_api_response("", False, "Invalid sub-action")

        elif action == 'add_ebook_to_existing_course':
            course_id = int(self.get_body_argument("course_id"))
            ebook_id  = int(self.get_body_argument("ebook_id"))
            is_free   = int(self.get_body_argument("is_free")) == 1
            parent_id = int(self.get_body_argument('folder_id')) if self.get_body_argument('folder_id', None) is not None else None
            parent_name = self.get_body_argument('folder_name', None)

            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_ebook_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "This course cannot be deleted as it is not owned by you.")
                # Check if the ebook is owned by the user, or in case its not owned at-least its marked shareable. This is important from the API security point of view.
                q = '''
                    SELECT COUNT(1)
                    FROM eg_ebook_courses_dropbox_ebooks
                    WHERE ID = $1 AND (origin_wl_id = $2 OR share_with_other_domains IS TRUE);
                    '''
                ebook_owned_by_domain = (await connection.fetchval(q, ebook_id, self.eg_hosttable_prefix)) == 1
                if not ebook_owned_by_domain:
                    return self.write_api_response("", False, "You don't have permissions to access this ebook.")
                async with connection.transaction():
                    # create new folder if not exists.
                    if parent_name and not parent_id:
                        q = '''
                            INSERT INTO eg_ebook_course_classification (ebook_course_id, parent_name)
                            VALUES ($1, $2)
                            RETURNING ID;
                            '''
                        parent_id = await connection.fetchval(q, course_id, parent_name)
                    # Add ebook to the course
                    q = '''
                        INSERT INTO eg_ebook_course_and_ebook_mapping (course_id, ebook_id, is_free, parent_id)
                        VALUES ($1, $2, $3, $4);
                        '''
                    await connection.execute(q, course_id, ebook_id, is_free, parent_id)
            if parent_id:
                resp = {'parent_id': parent_id}
                return self.write_api_response(resp)
            
            return self.write_api_response(1)

        elif action == "change_ebook_status_paid_or_free":
            course_id = int(self.get_body_argument('course_id'))
            ebook_id = int(self.get_body_argument('ebook_id'))
            is_free = int(self.get_body_argument("is_free")) == 1

            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_ebook_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Not allowed to change status as this course is not owned by you.")
                async with connection.transaction():
                    q = '''
                        UPDATE eg_ebook_course_and_ebook_mapping
                        SET is_free = $1
                        WHERE course_id = $2 AND ebook_id = $3;
                        '''
                    await connection.execute(q, is_free, course_id, ebook_id)

            return self.write_api_response(1)

        elif action == "edit_course_ebook_details":
            ebook_title = self.get_body_argument('ebook_title')
            ebook_id = int(self.get_body_argument('ebook_id'))

            async with self.settings['pool'].acquire() as connection:
                # If "ebook_id" was passed in the request body, make sure to check if user has ownership on that ebook
                q = "SELECT COUNT(1) FROM eg_ebook_courses_dropbox_ebooks WHERE ID = $1 AND origin_wl_id = $2;"
                ebook_owned_by_domain = (await connection.fetchval(q, ebook_id, self.eg_hosttable_prefix)) == 1
                if not ebook_owned_by_domain:
                    return self.write_api_response("", False, "This ebook details cannot be editted as it is not owned by you.")

                async with connection.transaction():
                    q = '''
                        UPDATE eg_ebook_courses_dropbox_ebooks
                        SET ebook_name = $1
                        WHERE ID = $2 AND origin_wl_id = $3;
                        '''
                    await connection.execute(q, ebook_title, ebook_id, self.eg_hosttable_prefix)
            return self.write_api_response(1)

        elif action == 'reorder_course_ebooks':
            course_id = int(self.get_body_argument('course_id'))
            ebooks_ids_order = escape.json_decode(self.get_body_argument('ebooks_ids_order'))
            async with self.settings['pool'].acquire() as connection:
                # Check if the course id is owned by the user. This is important from the API security point of view.
                q = "SELECT COUNT(1) FROM eg_ebook_courses WHERE ID = $1 AND origin_wl_id = $2;"
                course_owned_by_domain = (await connection.fetchval(q, course_id, self.eg_hosttable_prefix)) == 1
                if not course_owned_by_domain:
                    return self.write_api_response("", False, "Not allowed to reorder as this course is not owned by you.")
                async with connection.transaction():
                    q = '''
                        UPDATE eg_ebook_course_and_ebook_mapping SET popularity = $1 WHERE ebook_id = $2 AND course_id = %s;
                        ''' % course_id
                    await connection.executemany(q, ebooks_ids_order)
            return self.write_api_response("", True, "Successfully Updated!")

        elif action == "get_ebook_by_dropbox_id":
            ebook_id = int(self.get_body_argument("ebook_id"))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.dropbox_ebook_path
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT dropbox_ebook_path
                        FROM eg_ebook_courses_dropbox_ebooks
                        WHERE ID = $1 AND origin_wl_id = $2
                    ) AS x2;
                    '''
                db_row_dropbox_data = await connection.fetchrow(q, ebook_id, self.eg_hosttable_prefix)
            if db_row_dropbox_data is None:
                return self.write_api_response("", False, "Invalid ebook id")

            # Get temporary share link for the video
            dropbox_temp_link = await getDropboxTempLink(db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], db_row_dropbox_data['dropbox_ebook_path'])
            if not dropbox_temp_link:
                return self.write_api_response('', False, 'Something Went Wrong')
            return self.write_api_response(dropbox_temp_link)
        
        elif action == 'update_folder_details':
            parent_id = int(self.get_body_argument('folder_id')) if self.get_body_argument('folder_id', None) is not None else None
            parent_name = self.get_body_argument('folder_name', None)

            if parent_id == None or parent_name == None:
                return self.write_api_response("", False, "Invalid Folder ID and Folder Name Combination")

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_ebook_course_classification AS CEBC 
                        SET parent_name = $1 
                        FROM eg_ebook_courses AS EBC 
                        WHERE EBC.ID = CEBC.ebook_course_id AND CEBC.ID = $2 AND EBC.origin_wl_id = $3;
                        '''
                    await connection.execute(q, parent_name, parent_id, self.eg_hosttable_prefix)
            return self.write_api_response(1)
        
        else:
            return self.write_api_response("", False, "Invalid action")
