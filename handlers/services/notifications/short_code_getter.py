from .utils import (
    datetime_Readable, datetime_UTC_ToLocal,
    integerSecondsReadable, convertJSONPackDescriptionTOHTML,
    paymentGatewayTypeReadable
)
import json
from tornado.web import escape
####################################### AUDIENCE SHORTCODES GETTER ###########################################

async def AUD_USER_BY_user_id(connection, eg_hosttable_prefix, user_id, cc_user_ids = None, cc_user_emails = None):
    """ Get `USER` audience shortcodes using `user_id` """
    # Get user basic deails
    q = "SELECT user_name, user_phone, user_email FROM eg_%s_users WHERE ID=$1;" % eg_hosttable_prefix
    res = await connection.fetchrow(q, user_id)

    # Get CC user emails
    db_result_cc_user_emails = None
    if cc_user_ids:
        q = "SELECT ARRAY_AGG(user_email) FROM eg_%s_users WHERE ID = ANY($1::INT[]);" % eg_hosttable_prefix
        db_result_cc_user_emails = await connection.fetchval(q, cc_user_ids)
    # Get company basic details
    meta_keys = ['name_brand', 'contact_email', 'logo_header', 'url_facebook', 'url_twitter', 'url_youtube', 'url_linkedin']
    q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key=ANY($2::text[]);"
    # Get comapny's fqdn to get absolute path of image logo url
    fqdn = await connection.fetchval("SELECT fqdn FROM eg_whitelabel_clients WHERE ID=$1", eg_hosttable_prefix)
    meta_values = {_['meta_key']: _['meta_value'] for _ in  await connection.fetch(q, eg_hosttable_prefix, meta_keys)}
    DS = {
        'user_name': res['user_name'],
        'user_phone': res['user_phone'],
        'user_email': res['user_email'],
        'company_name': meta_values['name_brand'],
        'company_email': meta_values['contact_email'],
        'company_logo_header_url': fqdn+meta_values['logo_header'],
        'company_website_url': fqdn,
        'company_facebook_url': meta_values['url_facebook'],
        'company_twitter_url': meta_values['url_twitter'],
        'company_youtube_url': meta_values['url_youtube'],
        'company_linkedin_url': meta_values['url_linkedin']
    }
    if db_result_cc_user_emails:
        DS['cc_user_emails'] = db_result_cc_user_emails
    elif cc_user_emails:
        DS['cc_user_emails'] = cc_user_emails
    return DS

async def AUD_USER_BY_temp_user_id(connection, eg_hosttable_prefix, user_id):
    """ Get `USER` audience shortcodes using `user_id` """
    # Get user basic deails
    q = "SELECT user_name, user_phone, user_email FROM eg_%s_signup_temp_session WHERE ID=$1;" % eg_hosttable_prefix
    res = await connection.fetchrow(q, user_id)
    # Get company basic details
    meta_keys = ['name_brand', 'contact_email', 'logo_header', 'url_facebook', 'url_twitter', 'url_youtube', 'url_linkedin']
    q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key=ANY($2::text[]);"
    # Get comapny's fqdn to get absolute path of image logo url
    fqdn = await connection.fetchval("SELECT fqdn FROM eg_whitelabel_clients WHERE ID=$1", eg_hosttable_prefix)
    meta_values = {_['meta_key']: _['meta_value'] for _ in  await connection.fetch(q, eg_hosttable_prefix, meta_keys)}
    DS = {
        'user_name': res['user_name'],
        'user_phone': res['user_phone'],
        'user_email': res['user_email'],
        'company_name': meta_values['name_brand'],
        'company_email': meta_values['contact_email'],
        'company_logo_header_url': fqdn+meta_values['logo_header'],
        'company_website_url': fqdn,
        'company_facebook_url': meta_values['url_facebook'],
        'company_twitter_url': meta_values['url_twitter'],
        'company_youtube_url': meta_values['url_youtube'],
        'company_linkedin_url': meta_values['url_linkedin']
    }
    return DS

async def AUD_USER_BY_payment_transaction_id(connection, eg_hosttable_prefix, payment_transaction_id):
    """ Get `USER` audience shortcodes using `payment_transaction_id` """
    q = "SELECT user_id FROM eg_%s_payment_transactions WHERE ID=$1;" % eg_hosttable_prefix
    user_id = await connection.fetchval(q, payment_transaction_id)
    return await AUD_USER_BY_user_id(connection, eg_hosttable_prefix, user_id)

async def AUD_USER_BY_report_id(connection, eg_hosttable_prefix, report_id):
    """ Get `USER` audience shortcodes using `report_id` """
    q = "SELECT user_id FROM eg_%s_user_report WHERE ID=$1;" % eg_hosttable_prefix
    user_id = await connection.fetchval(q, report_id)
    return await AUD_USER_BY_user_id(connection, eg_hosttable_prefix, user_id)

async def AUD_COMPANY_ADMIN_BY_user_id(connection, eg_hosttable_prefix, user_id):
    """ Get `COMPANY_ADMIN` audience shortcodes using `user_id` """
    DS = await AUD_USER_BY_user_id(connection, eg_hosttable_prefix, user_id)
    # For now its not correct to get admin email by user access level for 2 reasons
    #   1. Normal script was used to signup clients. Hence default account was created with wrong email & phone
    #   2. There can be multiple users with access levels less than 4
    # Therefore using a default name for admin, and picking email from company's contact email
    q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='contact_email';"
    company_admin_email = await connection.fetchval(q, eg_hosttable_prefix)
    DS['company_admin_name'] = 'Admin'
    DS['company_admin_email'] = company_admin_email.strip()
    return DS

async def AUD_COMPANY_ADMIN_BY_payment_transaction_id(connection, eg_hosttable_prefix, payment_transaction_id):
    """ Get `COMPANY_ADMIN` audience shortcodes using `payment_transaction_id` """
    q = "SELECT user_id FROM eg_%s_payment_transactions WHERE ID=$1;" % eg_hosttable_prefix
    user_id = await connection.fetchval(q, payment_transaction_id)
    return await AUD_COMPANY_ADMIN_BY_user_id(connection, eg_hosttable_prefix, user_id)

async def AUD_AFFILIATE_BY_payment_transaction_id(connection, eg_hosttable_prefix, payment_transaction_id):
    """ Get `AFFILIATE` audience shortcodes using `payment_transaction_id` """
    DS = await AUD_COMPANY_ADMIN_BY_payment_transaction_id(connection, eg_hosttable_prefix, payment_transaction_id)
    q = '''
        SELECT GU.user_name, GU.user_email, GU.user_phone
        FROM eg_global_users AS GU
        INNER JOIN eg_whitelabel_clients AS WC ON WC.affiliate_id = GU.ID
        WHERE WC.ID = $1;
        '''
    affiliate = await connection.fetchrow(q, eg_hosttable_prefix)
    DS['affiliate_name'] = affiliate['user_name']
    DS['affiliate_phone'] = affiliate['user_phone']
    DS['affiliate_email'] = affiliate['user_email']
    return DS

#############################################################################################################


########################################## EVENTS SHORTCODES GETTER #########################################

async def EVE_USER_SIGNUP_BY_user_id(connection, eg_hosttable_prefix, user_id):
    """ Get `USER_SIGNUP` event shortcodes using `user_id` """
    q = '''
        SELECT EU.date_created AS date_created, x1.total_exams::TEXT, x2.total_tests::TEXT
        FROM eg_%s_users AS EU,
        (SELECT COUNT(1) AS total_exams FROM eg_%s_exam_subscription WHERE level = 2) AS x1,
        (SELECT COUNT(1) as total_tests FROM eg_tests WHERE section_id IN (SELECT ID FROM eg_%s_section_subscription WHERE level=4)) AS x2
        WHERE EU.ID=$1;
        ''' % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix)
    res = await connection.fetchrow(q, user_id)
    DS = {
        'signup_datetime': datetime_Readable(datetime_UTC_ToLocal(res['date_created'])),
        'company_exams_count': res['total_exams'],
        'company_tests_count': res['total_tests']
    }
    return DS

async def EVE_TEST_COMPLETE_BY_report_id(connection, eg_hosttable_prefix, report_id):
    """ Get `TEST_COMPLETE` event shortcodes using `report_id` """
    q = '''
        SELECT ET.test_name, ET.sect_data, UR.marks_scored, UR.time_taken, UR.date_submitted
        FROM eg_%s_user_report AS UR
        INNER JOIN eg_tests AS ET ON ET.ID = UR.test_id
        WHERE UR.ID=$1;
        ''' % eg_hosttable_prefix
    res = await connection.fetchrow(q, report_id)
    sect_data = json.loads(res['sect_data'])
    full_marks = sum(map(lambda x: x['max_marks'], sect_data.values()))
    DS = {
            'test_comp_exam_name': res['test_name'], 'test_comp_datetime': datetime_Readable(datetime_UTC_ToLocal(res['date_submitted'])),
            'test_comp_marks_scored': str(res['marks_scored']), 'test_comp_full_marks': str(full_marks),
            'test_comp_time_taken' : integerSecondsReadable(res['time_taken'])
        }
    return DS

async def EVE_PACK_PURCHASE_BY_payment_transaction_id(connection, eg_hosttable_prefix, payment_transaction_id):
    """ Get `PACK_PURCHASE` event shortcodes using `payment_transaction_id` """
    q = '''
        SELECT package_id, video_course_id, ebook_course_id, live_class_course_id, date_created, gateway_type, txnid, gateway_txnid, amount, client_earning::FLOAT
        FROM eg_%s_payment_transactions
        WHERE ID = $1;
        ''' % eg_hosttable_prefix
    purchased_product = await connection.fetchrow(q, payment_transaction_id)
    product_type = None
    if purchased_product and purchased_product['package_id']:
        q = '''
            SELECT EPWC.pack_name, EP.validity, EPWC.pack_descr, EPWC.pack_orig_price, EPWC.pack_curr_price, EPWC.l5_test_count
            FROM  eg_%s_exam_package_wl_client AS EPWC
            LEFT JOIN eg_exam_packages AS EP ON EP.ID = EPWC.ID
            WHERE EPWC.ID = $1;
            ''' % (eg_hosttable_prefix)
        product_details = await connection.fetchrow(q, purchased_product['package_id'])
        product_type = "Test"
        
    elif purchased_product and purchased_product['video_course_id']:
        q = '''
            SELECT VC.course_name, VC.validity, VC.description, VC.orig_price, VC.curr_price
            FROM eg_video_courses AS VC
            WHERE VC.ID = $1;
            '''
        product_details = await connection.fetchrow(q, purchased_product['video_course_id'])
        product_type = "Video Course"

    elif purchased_product and purchased_product['ebook_course_id']:
        q = '''
            SELECT EBC.course_name, EBC.description, EBC.orig_price, EBC.curr_price
            FROM eg_ebook_courses AS EBC
            WHERE EBC.ID = $1;
            '''
        product_details = await connection.fetchrow(q, purchased_product['ebook_course_id'])
        product_type = "Ebook Course"

    elif purchased_product and purchased_product['live_class_course_id']:
        q = '''
            SELECT LCC.course_name, LCC.description, LCC.orig_price, LCC.curr_price
            FROM eg_live_class_courses AS LCC
            WHERE LCC.ID = $1;
            '''
        product_details = await connection.fetchrow(q, purchased_product['live_class_course_id'])
        product_type = "Live Class Course"
    
    client_earning = None
    if purchased_product and purchased_product['client_earning']:
        service_charge_gst = round(purchased_product['client_earning']*0.00295, 2)
        client_earning = round(purchased_product['client_earning'] - service_charge_gst, 2)

    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
    currency_id = await connection.fetchval(q, 'ft_allow_international_currency', eg_hosttable_prefix )
    currency_symbol = '₹'
    if currency_id:
        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
        supported_currency_json = await connection.fetchval(q, 'supported_currency_mapping')
        supported_currency = escape.json_decode(supported_currency_json)
        currency_symbol = supported_currency[currency_id]['symbol']
    
    return  {
        'pack_name': product_details['pack_name'] if purchased_product['package_id'] else product_details['course_name'],
        'pack_validity': "%s days" % product_details['validity'] if product_details['validity'] else "No expiry" if purchased_product['package_id'] or purchased_product['video_course_id'] else "No expiry",
        'pack_description': convertJSONPackDescriptionTOHTML(product_details['pack_descr'] if purchased_product['package_id'] else getattr(product_details, 'description', ''), "package" if purchased_product['package_id'] else "course"),
        'pack_curr_price': '%s %s' % (currency_symbol, product_details['pack_curr_price'] if purchased_product['package_id'] else product_details['curr_price']),
        'pack_orig_price': '%s %s' % (currency_symbol, product_details['pack_orig_price'] if purchased_product['package_id'] else product_details['orig_price']),
        'pack_final_amount_paid': '%s %s' % (currency_symbol, purchased_product['amount']),
        'pack_client_earning': '%s %s' % (currency_symbol, client_earning),
        'l5_test_count': str(product_details['l5_test_count'] if purchased_product['package_id'] else 1),
        'product_type': product_type,
        'purchase_datetime': datetime_Readable(datetime_UTC_ToLocal(purchased_product['date_created'])),
        'payment_gateway_type': paymentGatewayTypeReadable(purchased_product['gateway_type']),
        'local_transaction_id': purchased_product['txnid'][:16],              # Max 16 chars allowed. This is in accordance to code generated in api.py
        'payment_gateway_transaction_id': purchased_product['gateway_txnid']
    }

async def EVE_FORGOT_PASSWORD_SEND_OTP_BY_user_id(connection, eg_hosttable_prefix, user_id):
    """ Get `FORGOT_PASSWORD_SEND_OTP` event shortcodes using `user_id` """

    # While writing the query it is necessary to ORDER BY DESC because a user could have clicked multiple times on forgot password,
    # and hence we would want to send only the most recent OTP.
    q = '''
        SELECT otp::INTEGER
        FROM eg_%s_signup_temp_session
        WHERE user_email IN (
            SELECT user_email
            FROM eg_%s_users
            WHERE ID = $1
        )
        ORDER BY ID DESC
        LIMIT 1;
        ''' % (eg_hosttable_prefix, eg_hosttable_prefix)
    res = await connection.fetchrow(q, user_id)
    return {
        'user_otp': str(res['otp'])
    }

async def EVE_SIGNUP_EMAIL_SEND_OTP_BY_user_id(connection, eg_hosttable_prefix, temp_user_id):
    """ Get `SIGNUP_EMAIL_SEND_OTP` event shortcodes using `user_id` """

    q = "SELECT otp::INTEGER FROM eg_%s_signup_temp_session WHERE ID = $1;" % (eg_hosttable_prefix)
    res = await connection.fetchrow(q, temp_user_id)
    return {
        'user_email_otp': str(res['otp'])
    }

#############################################################################################################