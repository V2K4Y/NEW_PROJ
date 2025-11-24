from .global_user_base import GlobalUser_BaseHandler, userAccessRoleManager
from tornado.web import escape

from datetime import datetime, timedelta, timezone
import calendar, math, os, random, pytz, shutil
from collections import OrderedDict
import subprocess, aiohttp
from tornado.ioloop import IOLoop
from uuid import uuid4
from dateutil import tz
from hashlib import sha256
import dns.resolver
import asyncio

from settings import getDateUnitUsingDaysgap, getCurrentTime, generateType3Coupons, getCurrencyDetailsByCurrencyId, sendMailNotification, broadcastUpdate, getProductWiseSalesData, getDefaultUsers, getWhitelabelClientMediaLocation, getDropboxAppsBasePaths

def getLeadSquaredReporteeEmailsList(user_email):
    # returns a list of the emails of the users who are under the current user from the leadsquared_user_hierarchy_reportee_array.json file
    reportee_list = [user_email]    # Adding current user email in the list since self email will be needed as well
    leadsquared_user_hierarchy_reportee_array_file_path = "util/generate/leadsquared_user_hierarchy_reportee_array.json"
    with open(leadsquared_user_hierarchy_reportee_array_file_path) as f:
        data = escape.json_decode(f.read())
        if user_email in data:
            reportee_list.extend(data[user_email])
    return reportee_list

class LoginHandler(GlobalUser_BaseHandler):
    async def post(self):
        username = self.get_body_argument('username')
        password = self.get_body_argument('password')
        hpassword = self.hash_password(password)
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                if username.isdigit():
                    # Login using mobile number
                    q = "SELECT ID, user_name, access_level FROM eg_global_users WHERE user_phone=$1 AND user_pass=$2;"
                    res = await connection.fetchrow(q, username, hpassword)
                    self.settings['log'].info(
                        " ## DB_CALL: Verifying user with phone.")
                else:
                    # Login using email
                    q = "SELECT ID, user_name, access_level FROM eg_global_users WHERE LOWER(user_email)=$1 AND user_pass=$2;"
                    res = await connection.fetchrow(q, username.lower(), hpassword)
                    self.settings['log'].info(" ## DB_CALL: Verifying user with mail.")
        if res:
            self.settings['log'].info(' >> Logged in')
            await self.set_current_user(res['id'], res['user_name'], res['access_level'])
            return self.write_api_response(1)
        else:
            self.settings['log'].info(' >> Incorrect credentials')
            return self.write_api_response("", False, "Incorrect credentials")


class Homepage(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        action = self.get_argument('action')
        if action == 'get_sales_data':
            async with self.settings['pool'].acquire() as connection:
                if self.access_level == 9:
                    # AFFILIATE - Get only registered clients
                    q = "SELECT ID FROM eg_whitelabel_clients WHERE affiliate_id=$1;"
                    clients = await connection.fetch(q, self.current_user)
                elif self.access_level in [0, 3, 5]:
                    # ADMIN, Support Team Members & Sales Team Managers (Currently we are focussing only on Gibbon and talking in terms of "Gross Merchandise Value". Hence EduGorilla (B2C) sales shouldn't be added to it.)
                    q = "SELECT ID FROM eg_whitelabel_clients WHERE ID != $1;"
                    clients = await connection.fetch(q, self.settings['whitelabel_priviledge_client_id'])
                elif self.access_level == 4:
                    # For customer success representative, get only the clients allotted to them.
                    q = "SELECT origin_wl_id AS ID FROM eg_global_user_customer_success_representative_assigned_clients WHERE global_user_id = $1;"
                    clients = await connection.fetch(q, self.current_user)
                else:
                    return self.write_api_response("", False, "Invalid access level")
                
                q = '''
                    SELECT origin_wl_id, SUM(sale_amount) AS total
                    FROM all_wl_client_payment_transactions
                    WHERE origin_wl_id = ANY($1::INT[])
                    GROUP BY origin_wl_id
                    ORDER BY total DESC
                    LIMIT 50;
                    '''
                res_top50_sales_dist = await connection.fetch(q, clients)

                q = '''
                    SELECT SUM(sale_amount)::FLOAT AS total
                    FROM all_wl_client_payment_transactions
                    WHERE origin_wl_id = ANY($1::INT[]);
                    '''
                total_sum_total_sales_dist = await connection.fetchval(q, clients)
                # Get clients meta
                q = '''
                    SELECT client_id, meta_key, meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE client_id = ANY($1::int[])
                    AND meta_key = ANY($2::text[]);
                    '''
                clients_meta = await connection.fetch(q, [cl['id'] for cl in clients], ['logo_header', 'name_brand'])

                q = '''
                    SELECT origin_wl_id, sale_amount, date_created
                    FROM all_wl_client_payment_transactions 
                    WHERE sale_amount > 0 AND date_created > NOW() - INTERVAL '6 HOURS' AND origin_wl_id = ANY($1::INT[]);
                    '''
                res_recent_sales = await connection.fetch(q, clients)
                self.settings['log'].info(" ## DB_CALL: Gathering sales data")

                # Fetch dynamic cards data. These cards are configured for investor demo purposes only.
                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = 'global_user_dynamic_cards';"
                db_result_dynamic_cards = await connection.fetchval(q)

            clients_meta = [(cl['client_id'], cl['meta_key'], cl['meta_value']) for cl in clients_meta]
            recent_sales = [(row['origin_wl_id'], str(row['date_created']), float(row['sale_amount'])) for row in res_recent_sales]
            # top 50 sales dist
            top50_sales_dist = [(row['origin_wl_id'], float(row['total'])) for row in res_top50_sales_dist]
            # sum of top 50 sales dist
            total_sum_top50_sales_dist = sum([t[1] for t in top50_sales_dist])
            # sum of other sales dist
            other_sum_total_sales_dist = total_sum_total_sales_dist - total_sum_top50_sales_dist

            data = {
                'top50_sales_dist': top50_sales_dist,
                'recent_sales': recent_sales,
                'clients_meta': clients_meta,
                'dynamic_cards': db_result_dynamic_cards,
                'total_clients': len(clients),
                'other_sum_total_sales_dist': other_sum_total_sales_dist,
                'total_sum_total_sales_dist': total_sum_total_sales_dist
            }
            return self.write_api_response(data)

        elif action == 'save_dynamic_cards_data':
            data = escape.json_decode(self.get_argument('data'))
            async with self.settings['pool'].acquire() as connection:
                # Delete in general so that we don't need to check presence before updating. This will also ensure that
                # meta-key gets deleted when the length of "data" is 0.
                q = "DELETE FROM eg_general_configurations_data WHERE meta_key = 'global_user_dynamic_cards';"
                await connection.execute(q)
                # Insert the key with updated value, in case its length is non-zero
                if len(data) > 0:
                    q = "INSERT INTO eg_general_configurations_data(meta_key, meta_value) VALUES('global_user_dynamic_cards', $1);"
                    await connection.execute(q, self.get_argument('data'))
            self.write_api_response(1)


class Clients(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        action = self.get_argument('action')

        if action == "get_purchasable_coupon_groups_details":
            async with self.settings['pool'].acquire() as connection:
                # Get all the coupons location and covered Levels that are activation_keys only
                q = '''
                    SELECT CG.ID, CG.validity::INTEGER, CG.level_applicable::INTEGER, EPMT.package_id, EPMT.exam_id, EE.exam_name, EPMT.section_id, ES.section_name
                    FROM eg_coupon_groups AS CG
                    INNER JOIN eg_coupongroup_package_map AS CGPM ON CGPM.coupongroup_id = CG.ID
                    INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id = CGPM.package_id
                    LEFT JOIN eg_exams AS EE ON EE.ID = EPMT.exam_id
                    LEFT JOIN eg_sections AS ES ON ES.ID = EPMT.section_id
                    WHERE CG.activation_code_only = true ORDER BY EE.popularity, ES.popularity;
                    '''
                coupon_groups_insight = await connection.fetch(q)
            response_ds = [dict(cgi) for cgi in coupon_groups_insight]
            return self.write_api_response(response_ds)

        elif action == 'client_detail':
            client_id = int(self.get_argument('client_id'))
            keys = ('name_brand', 'contact_no', 'contact_email', 'json_owner_details', 'bank_ac_holder_name', 'bank_ac_no', 'bank_ifsc', 'bank_name', 'client_onboard_amount')
            async with self.settings['pool'].acquire() as connection:
                # Get website URL
                q = '''
                    SELECT fqdn, lead_squared_customer_id
                    FROM eg_whitelabel_clients
                    WHERE ID = $1;
                    '''
                db_result_fqdn_and_leadsquared_id = await connection.fetchrow(q, client_id)
                # Get client meta details
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE meta_key = ANY($1::text[]) AND client_id = $2;
                    '''
                db_result_meta_details = await connection.fetch(q, keys, client_id)
                
                q = '''
                    SELECT SUM(transaction_amount)::FLOAT AS transaction_amount
                    FROM eg_global_user_transaction
                    WHERE origin_wl_id = $1 AND transaction_type = $2;
                    '''
                coupon_affiliate_transaction_data = await connection.fetchval(q, client_id, 6)

                self.settings['log'].info(" ## DB_CALL: Gathering Clients Meta Info")

                # Get data of live class
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_features
                    WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;
                    '''
                db_result_client_features = await connection.fetch(q, ['ft_paid_zoom_account_live_class', 'ft_allow_affiliated_dashboard', 'ft_allow_homepage_customization', 'ft_allow_DIY_kit', 'ft_allow_certificate_generation', 'ft_allow_video_course', 'ft_allow_e_library', 'ft_allow_chatgpt', 'ft_allow_erp'], client_id)
                client_features_dict = dict()
                if db_result_client_features:
                    client_features_dict = {_['meta_key'] : _['meta_value'] for _ in db_result_client_features}
                certificate_payment_data = dict()
                if 'ft_allow_certificate_generation' in client_features_dict:
                    q = '''
                        SELECT date_created, transaction_amount::FLOAT
                        FROM eg_global_user_transaction
                        WHERE origin_wl_id = $1 AND transaction_type = $2;
                        '''
                    db_result_certificate_payment_data = await connection.fetchrow(q, client_id, 13)
                    # Define the IST timezone
                    ist_timezone = pytz.timezone("Asia/Kolkata")
                    # Convert the UTC datetime to IST
                    ist_date = db_result_certificate_payment_data['date_created'].astimezone(ist_timezone)
                    if db_result_certificate_payment_data:
                        certificate_payment_data = {'payment_date' : ist_date.date().isoformat(), 'payment_amount' : db_result_certificate_payment_data['transaction_amount']}
                
                chatgpt_payment_data = dict()
                if 'ft_allow_chatgpt' in client_features_dict:
                    q = '''
                        SELECT date_created, transaction_amount::FLOAT
                        FROM eg_global_user_transaction
                        WHERE origin_wl_id = $1 AND transaction_type = $2;
                        '''
                    db_result_chatgpt_payment_data = await connection.fetchrow(q, client_id, 18)
                
                    # Define the IST timezone
                    ist_timezone = pytz.timezone("Asia/Kolkata")
                    # Convert the UTC datetime to IST
                    ist_date = db_result_chatgpt_payment_data['date_created'].astimezone(ist_timezone)
                    if db_result_chatgpt_payment_data:
                        chatgpt_payment_data = {'payment_date' : ist_date.date().isoformat(), 'payment_amount' : db_result_chatgpt_payment_data['transaction_amount']}
                
                live_class_enabled  = client_features_dict['ft_paid_zoom_account_live_class'] if 'ft_paid_zoom_account_live_class' in client_features_dict else False
                if live_class_enabled:
                    q = '''
                        SELECT feature_expiry_date, date_created, transaction_amount::FLOAT, transaction_meta
                        FROM eg_global_user_transaction
                        WHERE origin_wl_id = $1 AND transaction_type = $2 AND transaction_meta IS NOT NULL
                        ORDER BY date_created DESC;
                        '''
                    db_result_live_class_transaction_data = await connection.fetch(q, client_id, 2)
                    live_class_subscription_data = None
                    if db_result_live_class_transaction_data:
                        live_class_subscription_data = [[_['transaction_meta'], datetime.strftime(_['date_created'], "%Y-%m-%d"), _['transaction_amount'] if _['transaction_amount'] else 'N/A', datetime.strftime(_['feature_expiry_date'], "%Y-%m-%d")] for _ in db_result_live_class_transaction_data]

                    # Get data of YouTube Live Stream
                    q = '''
                        SELECT meta_value
                        FROM eg_whitelabel_client_features
                        WHERE meta_key = $1 AND client_id = $2;
                        '''
                    youtube_live_stream_enabled = await connection.fetchval(q, 'ft_allow_youtube_livestreaming', client_id)
                    if youtube_live_stream_enabled:
                        q = '''
                            SELECT date_created, transaction_amount::FLOAT
                            FROM eg_global_user_transaction
                            WHERE origin_wl_id = $1 AND transaction_type = $2
                            ORDER BY date_created DESC;
                            '''
                        feature_transaction_detail = await connection.fetchrow(q, client_id, 5)
                        if feature_transaction_detail:
                            youtube_live_stream_subscription_data = [youtube_live_stream_enabled, feature_transaction_detail['transaction_amount']]
                            if feature_transaction_detail['date_created']:
                                youtube_live_stream_subscription_data.append(datetime.strftime(feature_transaction_detail['date_created'], "%Y-%m-%d"))
                        else:
                            youtube_live_stream_subscription_data = [youtube_live_stream_enabled, None, None]

                video_course_enabled  = True if 'ft_allow_video_course' in client_features_dict else False
                if video_course_enabled:
                    q = '''
                        SELECT date_created, transaction_amount::FLOAT
                        FROM eg_global_user_transaction
                        WHERE origin_wl_id = $1 AND transaction_type = $2
                        ORDER BY date_created DESC;
                        '''
                    feature_expiry_date = await connection.fetchrow(q, client_id, 14)
                    if feature_expiry_date:
                        video_course_subscription_data = [True if client_features_dict['ft_allow_video_course'] else False, feature_expiry_date['transaction_amount'], datetime.strftime(feature_expiry_date['date_created'], "%Y-%m-%d")]
                    else:
                        video_course_subscription_data = [True if client_features_dict['ft_allow_video_course'] else False, None, None]

                e_library_enabled  = True if 'ft_allow_e_library' in client_features_dict else False
                if e_library_enabled:
                    q = '''
                        SELECT date_created, transaction_amount::FLOAT
                        FROM eg_global_user_transaction
                        WHERE origin_wl_id = $1 AND transaction_type = $2
                        ORDER BY date_created DESC;
                        '''
                    feature_expiry_date = await connection.fetchrow(q, client_id, 17)
                    if feature_expiry_date:
                        e_library_subscription_data = [True if client_features_dict['ft_allow_e_library'] else False, feature_expiry_date['transaction_amount'], datetime.strftime(feature_expiry_date['date_created'], "%Y-%m-%d")]
                    else:
                        e_library_subscription_data = [True if client_features_dict['ft_allow_e_library'] else False, None, None]
                # Get data of ui customization
                ui_customization_enabled  = client_features_dict['ft_allow_homepage_customization'] if 'ft_allow_homepage_customization' in client_features_dict else False
                ui_customization_data = None
                if ui_customization_enabled:
                    q = '''
                        SELECT date_created, transaction_amount::FLOAT, transaction_type, transaction_meta 
                        FROM eg_global_user_transaction
                        WHERE origin_wl_id = $1 AND transaction_type = ANY($2::INT[])
                        ORDER BY date_created DESC
                        '''
                    ui_customization_purchases = await connection.fetch(q, client_id, [7, 8, 9])
                    if ui_customization_purchases:
                        ui_customization_data = [escape.json_decode(ui_customization_enabled), [[escape.json_decode(_['transaction_meta']) if _['transaction_meta'] is not None else '', _['transaction_amount'], datetime.strftime(_['date_created'], "%Y-%m-%d"), _['transaction_type']] for _ in ui_customization_purchases]]

                DIY_kit_enabled_data = None
                if 'ft_allow_DIY_kit' in client_features_dict:
                    q = '''
                        SELECT date_created, transaction_amount::FLOAT
                        FROM eg_global_user_transaction
                        WHERE origin_wl_id = $1 AND transaction_type = $2
                        ORDER BY date_created DESC
                        '''
                    db_result_DIY_kit_data = await connection.fetchrow(q, client_id, 14)
                    if db_result_DIY_kit_data is not None:
                        DIY_kit_enabled_data = [db_result_DIY_kit_data['transaction_amount'], datetime.strftime(db_result_DIY_kit_data['date_created'], "%Y-%m-%d")]
                # Get payment gateway info
                clients_feature_keys = ['ft_stripe_enabled', 'pg_no_razorpay', 'ft_allow_international_currency']
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_features
                    WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;
                    '''
                db_result_payment_credentials = await connection.fetch(q, clients_feature_keys, client_id)
                payment_method = {
                    'razorpay': True, 
                    'stripe': False
                }
                for row in db_result_payment_credentials:
                    if row['meta_key'] == 'ft_stripe_enabled':
                        payment_method['stripe'] = True
                    if row['meta_key'] == 'pg_no_razorpay':
                        payment_method['razorpay'] = False
                    if row['meta_key'] == 'ft_allow_international_currency':
                        payment_method['currency'] = (await getCurrencyDetailsByCurrencyId(connection, row['meta_value']))['symbol']
                # Get assigned sales representative details
                q = '''
                    SELECT GU.ID
                    FROM eg_global_user_assigned_clients AS UAC
                    INNER JOIN eg_global_users AS GU ON GU.ID = UAC.global_user_id
                    WHERE UAC.origin_wl_id = $1;
                    '''
                assigned_sales_representative = await connection.fetchval(q, client_id)

                # Get assigned customer successs representative details
                q = '''
                    SELECT GU.ID
                    FROM eg_global_user_customer_success_representative_assigned_clients AS CSRAC
                    INNER JOIN eg_global_users AS GU ON GU.ID = CSRAC.global_user_id
                    WHERE CSRAC.origin_wl_id = $1;
                    '''
                assigned_customer_success_representative = await connection.fetchval(q, client_id)

            response_ds = {x['meta_key']: x['meta_value'] for x in db_result_meta_details}
            response_ds['fqdn'] = db_result_fqdn_and_leadsquared_id['fqdn']
            response_ds['leadsquared_customer_id'] = db_result_fqdn_and_leadsquared_id['lead_squared_customer_id']
            response_ds['payment_method'] = payment_method
            if live_class_enabled:
                response_ds['live_class_subscription_data'] = live_class_subscription_data
                if youtube_live_stream_enabled:
                    response_ds['youtube_live_stream_subscription_data'] = youtube_live_stream_subscription_data
            if video_course_enabled:
                response_ds['video_course_subscription_data'] = video_course_subscription_data
            if e_library_enabled:
                response_ds['e_library_subscription_data'] = e_library_subscription_data
            if assigned_sales_representative:
                response_ds['assigned_sales_representative'] = assigned_sales_representative
            if assigned_customer_success_representative:
                response_ds['assigned_customer_success_representative'] = assigned_customer_success_representative
            if 'ft_allow_affiliated_dashboard' in client_features_dict:
                response_ds['affiliate_dashboard_total_count'] = client_features_dict['ft_allow_affiliated_dashboard']
                response_ds['affiliate_dashboard_amount'] = coupon_affiliate_transaction_data
            if ui_customization_enabled and ui_customization_data:
                response_ds['ui_customization_data'] = ui_customization_data
            if certificate_payment_data:
                response_ds['certificate_payment_data'] = certificate_payment_data
            if chatgpt_payment_data:
                response_ds['chatgpt_payment_data'] = chatgpt_payment_data
            if DIY_kit_enabled_data is not None:
                response_ds['diy_kit_data'] = DIY_kit_enabled_data
            if "ft_allow_erp" in client_features_dict:
                response_ds['ft_allow_erp'] = client_features_dict["ft_allow_erp"]
            return self.write_api_response(response_ds)

        elif action == 'get_organization_sales_representatives':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, user_name
                    FROM eg_global_users
                    WHERE access_level = ANY(array[6, 7]) AND origin_wl_id IN (
                        SELECT origin_wl_id
                        FROM eg_global_users
                        WHERE ID = $1
                    );
                    '''
                db_result = await connection.fetch(q, self.current_user)
            response_ds = [[user['id'], user['user_name']] for user in db_result]
            return self.write_api_response(response_ds)

        elif action == 'get_organization_customer_success_representatives':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, user_name
                    FROM eg_global_users
                    WHERE access_level = 4 AND origin_wl_id IN (
                        SELECT origin_wl_id
                        FROM eg_global_users
                        WHERE ID = $1
                    );
                    '''
                db_result = await connection.fetch(q, self.current_user)
            response_ds = [[user['id'], user['user_name']] for user in db_result]
            return self.write_api_response(response_ds)

        elif action == 'allotted_coupon_detail':
            client_id = int(self.get_argument('client_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT CG.ID, CG.group_name, CG.validity::INTEGER, CG.level_applicable::INTEGER, AC.active_count, TC.total_issued, CG.activation_code_only
                    FROM eg_coupon_groups AS CG
                    INNER JOIN (
                        SELECT coupongroup_id , COUNT(coupongroup_id) AS total_issued
                        FROM eg_%s_coupons
                        GROUP BY coupongroup_id
                    ) AS TC
                    ON TC.coupongroup_id = CG.ID
                    LEFT JOIN (
                        SELECT coupongroup_id , COUNT(coupongroup_id) AS active_count
                        FROM eg_%s_coupons
                        WHERE activation_count < total_issueable
                        AND expiry_date > now() AT TIME ZONE 'UTC'
                        GROUP BY coupongroup_id
                    ) AS AC
                    ON AC.coupongroup_id = CG.ID;
                    ''' % (client_id, client_id)
                insight = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Gathering coupon insights")
            response_ds = [[ins['id'], 'Proucts Bundle Key' if ins['group_name'] == 'All Products Key' else 'All Products Key' if ins['group_name'] == 'All Content of All Products' else ins['group_name'], ins['total_issued'], ins['active_count'], ins['activation_code_only'], ins['level_applicable'], ins['validity']] for ins in insight]
            return self.write_api_response(response_ds)

        elif action == 'coupon_group_prices':
            client_id = int(self.get_argument('client_id'))
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='coupon_group_prices';"
                coupon_groups_price_data = escape.json_decode(await connection.fetchval(q, client_id))
                coupon_groups_price_data = {int(key): value for key, value in coupon_groups_price_data.items()}     # Keys are expected to be integer ids
                # Get the details of these coupon groups
                q = "SELECT id, group_name, level_applicable::INTEGER, validity::INTEGER FROM eg_coupon_groups WHERE ID = ANY($1::int[]) AND purchasable=true ORDER BY group_code;"
                res = await connection.fetch(q, coupon_groups_price_data.keys())
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                    '''
                db_result_courses_allowed = await connection.fetch(q, int(client_id), ['ft_allow_live_classes', 'ft_allow_video_course', 'ft_allow_e_library'])
                q = '''
                    SELECT ID
                    FROM eg_coupon_groups
                    WHERE group_code = $1;
                    '''
                coupon_group_id = await connection.fetchval(q, os.getenv('COUPON_GROUP_FOR_ALL_COURSES'))

            response_ds = [(_['id'], _['group_name'], _['validity'], _['level_applicable'], coupon_groups_price_data[_['id']]) for _ in res]
            # Update response with live class, video course and e-library coupons data if these courses are enabled for the client. Added coupon type in response to identify coupons.
            for feature_enabled in db_result_courses_allowed:
                if feature_enabled['meta_key'] == 'ft_allow_live_classes':
                    response_ds.append((coupon_group_id, 'Live Class Course', '-', 0, int(os.getenv('LIVE_CLASS_COURE_BASE_PRICE')), 7))
                elif feature_enabled['meta_key'] == 'ft_allow_video_course':
                    response_ds.append((coupon_group_id, 'Video Course', '-', 0, int(os.getenv('VIDEO_COURE_BASE_PRICE')), 8))
                elif feature_enabled['meta_key'] == 'ft_allow_e_library':
                    response_ds.append((coupon_group_id, 'E-Library Course', '-', 0, int(os.getenv('EBOOK_COURE_BASE_PRICE')), 9))
            return self.write_api_response(response_ds)

        elif action == 'revenue_relationship_details':
            client_id = int(self.get_argument('client_id'))
            async with self.settings['pool'].acquire() as connection:
                # fetch current revenue sharing 
                q = '''
                    SELECT ID, revenue_relationship_model_code, revenue_relationship_breakdown, date_created::TEXT, account_id
                    FROM eg_affiliate_client_revenue_relationship
                    WHERE origin_wl_id=$1 AND currently_active=true;
                    '''
                db_result = await connection.fetchrow(q, client_id)
                # fetch upcoming revenue sharing 
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = $2 ;
                    '''
                db_result_upcoming_revenue_sharing = await connection.fetchrow(q, client_id, 'ft_upcoming_revenue_sharing')
                if db_result_upcoming_revenue_sharing:
                    cap_value = escape.json_decode(db_result_upcoming_revenue_sharing['meta_value'])
                    if cap_value['cap_limit_type'] == "cap_limit_date":
                        consumed_cap_limit = cap_value['cap_limit']
                    else:
                        q_select_column = "SUM(amount)::FLOAT" if cap_value['cap_limit_type'] == 'transaction_amount' else "COUNT(1) OVER()"
                        # get total transaction of the client 
                        q = 'SELECT %s FROM eg_%s_payment_transactions;' % (q_select_column, client_id)
                        total_transactions = await connection.fetchval(q)
                        consumed_cap_limit = total_transactions if total_transactions else 0
            if db_result:
                response_ds = dict(db_result)
                # fetch the details of the global user who enabled T+2 for the client.
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT event_meta
                        FROM eg_generic_event_tracking
                        WHERE event_id = $1;
                        '''
                    global_user_name = await connection.fetchval(q, db_result['id'])
                if global_user_name:
                    response_ds['global_user_name'] = global_user_name
                # when cap limit allowed for the client
                if db_result_upcoming_revenue_sharing:
                    response_upcoming_revenue_sharing = dict(db_result_upcoming_revenue_sharing)
                    response_ds = {**response_ds, **response_upcoming_revenue_sharing}
                    response_ds['consumed_cap_limit'] = consumed_cap_limit
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "No revenue relationship added for the client")

        elif action == 'payment_details':
            client_id = int(self.get_argument('client_id'))
            response_ds = {
                'data': [],
                'date_unit': None,
            }
            async with self.settings['pool'].acquire() as connection:
                # Get from_date and to_date from the server and aggregate data according to date_unit
                # which is calculated from days_gap between from_date and to_date
                q = '''
                    SELECT MIN(date_created) as from_date, MAX(date_created) AS to_date
                    FROM eg_%s_payment_transactions
                    WHERE amount != 0;
                    ''' % (client_id)
                results = await connection.fetchrow(q)

                if results['from_date'] and results['to_date']:
                    # Get payment data in required timeframe
                    date_unit = getDateUnitUsingDaysgap(None, [results['from_date'], results['to_date']])
                    q = '''
                        SELECT date_trunc('%s', date_created at time zone '-05:30')::TEXT AS truncated_date, SUM(amount)::FLOAT AS amount, COUNT(ID) AS count
                        FROM eg_%s_payment_transactions
                        WHERE amount != 0
                        GROUP BY truncated_date ORDER BY truncated_date;
                        ''' % (date_unit, client_id)
                    results = await connection.fetch(q)
                    response_ds['data'] = [(_['truncated_date'], _['amount'], _['count']) for _ in results]
                    response_ds['date_unit'] = date_unit
            return self.write_api_response(response_ds)

        elif action == 'coupon_usage':
            client_id = int(self.get_argument('client_id'))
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
                    ''' % client_id
                results = await connection.fetchrow(q)

                if results['from_date'] and results['to_date']:
                    # Get graph data according to date_unit
                    date_unit = getDateUnitUsingDaysgap(None, [results['from_date'], results['to_date']])
                    q = '''
                        SELECT DATE_TRUNC('%s', PT.date_created at time zone '-05:30') AS truncated_date, COUNT(1) AS coupon_count
                        FROM eg_%s_payment_transactions AS PT
                        WHERE PT.coupon_id IS NOT NULL
                        GROUP BY truncated_date
                        ORDER BY truncated_date DESC;
                        ''' % (date_unit, client_id)
                    res = await connection.fetch(q)

                    # Get available coupon data according to coupon_usage data
                    q = '''
                        SELECT COUNT(coupon.id)
                        FROM eg_%s_coupons AS coupon
                        WHERE DATE_TRUNC('%s', coupon.date_created) <= $1 AND DATE_TRUNC('%s', coupon.expiry_date) > $1 AND
                        coupon.id NOT IN (
                            SELECT coupon_id
                            FROM eg_%s_payment_transactions AS payment
                            WHERE coupon_id IS NOT NULL and DATE_TRUNC('%s', payment.date_created) <= $1
                        );
                        ''' % (client_id, date_unit, date_unit, client_id, date_unit)

                    for x in res:
                        available_coupon = await connection.fetchval(q, x['truncated_date'])
                        response_ds['data'].append((str(x['truncated_date']), x['coupon_count'], available_coupon))

                    response_ds['date_unit'] = date_unit
            self.write_api_response(response_ds)

        elif action == 'recurring_payment_graph':
            client_id = int(self.get_argument('client_id'))
            response_ds = {
                'data': [],
                'date_unit': None,
            }

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT MIN(PT.date_created) as from_date, MAX(PT.date_created) AS to_date
                    FROM eg_%s_payment_transactions AS PT;
                    ''' % client_id
                results = await connection.fetchrow(q)

                if results['from_date'] and results['to_date']:
                    # Get payment data in required timeframe
                    date_unit = getDateUnitUsingDaysgap(None, [results['from_date'], results['to_date']])
                    q = '''
                        SELECT DATE_TRUNC('%s', U.last_payment_date AT time zone '-05:30')::TEXT AS truncated_date, SUM(CASE WHEN U.payment_count > 1 THEN U.payment_count ELSE 0 END)::INTEGER AS total_recurrent_user, SUM(U.payment_count)::INTEGER AS total_user
                        FROM (
                            SELECT PT.user_id, MAX(PT.date_created) AS last_payment_date, COUNT(1) AS payment_count
                            FROM eg_%s_payment_transactions AS PT
                            GROUP BY PT.user_id
                        ) AS U
                        GROUP BY truncated_date
                        ORDER BY truncated_date;
                        ''' % (date_unit, client_id)
                    res = await connection.fetch(q)
                    response_ds['data'] = [(_['truncated_date'], _['total_recurrent_user'], _['total_user']) for _ in res]
                    response_ds['date_unit'] = date_unit
            return self.write_api_response(response_ds)

        elif action == 'get_coupon_group_names':
            client_id = self.get_argument('client_id')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ECG.ID, ECG.group_name, ECG.validity::INTEGER
                    FROM eg_coupongroup_package_map AS CPM
                    INNER JOIN eg_%s_exam_package_wl_client AS PWC ON PWC.ID=CPM.package_id
                    INNER JOIN eg_coupon_groups AS ECG ON ECG.ID=CPM.coupongroup_id
                    WHERE ECG.activation_code_only=true AND ECG.purchasable=true
                    GROUP BY ECG.ID
                    ORDER BY ECG.group_name;
                    ''' % client_id
                res = await connection.fetch(q)
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                    '''
                db_result_courses_allowed = await connection.fetch(q, int(client_id), ['ft_allow_live_classes', 'ft_allow_video_course', 'ft_allow_e_library'])
                q = '''
                    SELECT ID
                    FROM eg_coupon_groups
                    WHERE group_code = $1;
                    '''
                coupon_group_id = await connection.fetchval(q, os.getenv('COUPON_GROUP_FOR_ALL_COURSES'))

            response_ds = []
            for _ in res:
                if _['group_name'] == 'All Products Key':
                    response_ds.append((_['id'], 'Products Bundle Key', '-', 10))
                elif _['group_name'] == 'All Content of All Products':
                    response_ds.append((_['id'], 'All Products Key', '-', 11))
                else:
                    response_ds.append((_['id'], _['group_name'], _['validity']))
            # Update response with live class, video course and e-library coupons data if these courses are enabled for the client.
            for feature_enabled in db_result_courses_allowed:
                if feature_enabled['meta_key'] == 'ft_allow_live_classes':
                    response_ds.append((coupon_group_id, 'Live Class Course', '-', 7))
                elif feature_enabled['meta_key'] == 'ft_allow_video_course':
                    response_ds.append((coupon_group_id, 'Video Course', '-', 8))
                elif feature_enabled['meta_key'] == 'ft_allow_e_library':
                    response_ds.append((coupon_group_id, 'E-Library Course', '-', 9))
            return self.write_api_response(response_ds)

        elif action == 'get_created_coupons_data':
            client_id = int(self.get_argument('client_id'))
            page_no = int(self.get_argument('page'))
            offset = (page_no - 1) * 10

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT TANC.batch_id, admin_user.user_name AS admin_user_name, sales_representative.user_name AS sales_representative_user_name,
                           ECG.group_name, ECG.ID AS coupon_group_id, ECG.validity::INTEGER, batches.coupon_count, batches.total_row_count, TANC.coupon_sales_amount::FLOAT, TANC.date_created::TEXT, coupon_types[1] AS coupon_type, batches.used_coupon_count, TANC.ID AS tracking_id
                    FROM eg_global_tracking_allot_new_coupons AS TANC
                    INNER JOIN eg_global_users AS admin_user ON admin_user.ID = TANC.admin_user_id
                    INNER JOIN eg_global_users AS sales_representative ON sales_representative.ID = TANC.sales_representative_id
                    INNER JOIN (
                        SELECT TANC.ID AS transaction_id, EC.coupongroup_id, COUNT(1) AS coupon_count, COUNT(1) OVER() AS total_row_count, ARRAY_AGG(EC.coupon_type::INTEGER) AS coupon_types, SUM(CASE WHEN PT.coupon_id IS NOT NULL THEN 1 ELSE 0 END) AS used_coupon_count
                        FROM eg_global_tracking_allot_new_coupons AS TANC
                        INNER JOIN eg_%s_coupons AS EC ON EC.batch_id = TANC.batch_id AND TANC.origin_wl_id = $1
                        LEFT JOIN eg_%s_payment_transactions AS PT ON PT.coupon_id = EC.ID
                        GROUP BY TANC.ID, EC.coupongroup_id
                        ORDER BY TANC.date_created DESC
                        LIMIT $2 OFFSET $3
                    ) AS batches ON batches.transaction_id = TANC.ID
                    INNER JOIN eg_coupon_groups AS ECG ON ECG.ID = batches.coupongroup_id
                    ORDER BY TANC.date_created DESC;
                    ''' % (client_id, client_id)
                res = await connection.fetch(q, client_id, 10, offset)
            count = res[0]['total_row_count'] if res else 0
            paged_results = [(
                _['batch_id'], 
                _['admin_user_name'], 
                _['sales_representative_user_name'], 
                _['date_created'], 
                'Live Class Course' if _['coupon_type'] == 7 else 'Video Course' if _['coupon_type'] == 8 else 'E-Library Course' if _['coupon_type'] == 9 else 'Products Bundle Key' if _['coupon_type'] == 10 else 'All Products Key' if _['coupon_type'] == 11 else _['group_name'], 
                '-' if _['coupon_type'] in [7, 8, 9] else _['validity'],
                _['coupon_count'], 
                _['coupon_sales_amount'],
                _['coupon_type'] if _['coupon_type'] in [7, 8, 9] else None,
                _['used_coupon_count'],
                _['coupon_group_id'],
                _['coupon_type'],
                _['tracking_id']
                ) for _ in res]
            response_ds = {
                'count': count,
                'paged_results': paged_results
            }
            return self.write_api_response(response_ds)

        elif action == 'download_coupons_code':
            client_id = self.get_argument('client_id')
            batch_id = int(self.get_argument('batch_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EC.coupon_code, ECG.validity::INTEGER, EC.coupon_type
                    FROM eg_%s_coupons AS EC
                    INNER JOIN eg_coupon_groups AS ECG ON ECG.ID = EC.coupongroup_id
                    WHERE EC.batch_id=$1 AND EC.activation_count < EC.total_issueable;
                    ''' % client_id
                res = await connection.fetch(q, batch_id)
            response_ds = [(_['coupon_code'], int(os.getenv('LIVE_CLASS_COURSE_DEFAULT_VALIDITY')) if _['coupon_type'] == 7 else int(os.getenv('VIDEO_COURE_DEFAULT_VALIDITY')) if _['coupon_type'] == 8 else int(os.getenv('EBOOK_COURSE_DEFAULT_VALIDITY')) if _['coupon_type'] == 9 else _['validity']) for _ in res]
            return self.write_api_response(response_ds)

        elif action == 'get_revenue_settlement_transactions':
            client_id = self.get_argument('client_id')
            page_no = int(self.get_argument('page'))
            max_rows_per_page = 25
            offset = (page_no - 1) * max_rows_per_page

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = $2;
                    '''
                currency_id = await connection.fetchval(q, int(client_id), 'ft_allow_international_currency')
                additional_query = ''
                if currency_id and currency_id != 1:
                    additional_query = 'WHERE PT.amount_received_in_inr IS NOT NULL'
                q = '''
                    SELECT EU.user_name, EP.pack_name, EP.validity::INT, EP.pack_type, COALESCE(PT.amount_received_in_inr, PT.amount)::FLOAT AS amount, PT.client_earning::FLOAT, PT.date_created::TEXT, COUNT(1) OVER() AS total_row_count, VC.course_name AS video_course_name, EBC.course_name AS ebook_course_name, LCC.course_name AS live_class_course_name, EBD.book_title as book_title, L2.exam_name as pi_package_name, PT.extra_order_data, PT.gateway_type
                    FROM eg_%s_payment_transactions AS PT
                    INNER JOIN eg_%s_users AS EU ON EU.ID = PT.user_id
                    LEFT JOIN eg_exam_packages AS EP ON EP.id = PT.package_id
                    LEFT JOIN eg_video_courses AS VC ON VC.ID = PT.video_course_id
                    LEFT JOIN eg_ebook_courses AS EBC ON EBC.ID = PT.ebook_course_id
                    LEFT JOIN eg_live_class_courses AS LCC ON LCC.ID = PT.live_class_course_id
                    LEFT JOIN eg_book_details AS EBD ON EBD.ID = PT.book_id
                    LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.ID = PT.pi_package_id
                    LEFT JOIN eg_exams AS L2 ON L2.ID = PIP.l2_id
                    %s
                    ORDER BY PT.date_created DESC LIMIT $1 OFFSET $2;
                    ''' % (client_id, client_id, additional_query)
                db_result_array = await connection.fetch(q, max_rows_per_page, offset)
            page_count = math.ceil(db_result_array[0]['total_row_count']/max_rows_per_page) if db_result_array else 0
            paged_results = [
                (
                    _['user_name'],
                    [
                        _['pack_name'], 
                        _['video_course_name'], 
                        _['ebook_course_name'], 
                        _['live_class_course_name'], 
                        _['book_title'], 
                        _['pi_package_name']
                    ],                                     
                    _['validity'], 
                    [
                        _['pack_type'] if _['pack_name'] else None, 
                        os.getenv('VIDEO_COURSE_PACK_TYPE') if _['video_course_name'] else None, 
                        os.getenv('EBOOK_COURSE_PACK_TYPE') if _['ebook_course_name'] else None, 
                        os.getenv('LIVE_CLASS_COURSE_PACK_TYPE') if _['live_class_course_name'] else None
                    ], 
                    _['amount'], 
                    _['client_earning'], 
                    _['date_created'], 
                    _['extra_order_data'],
                    _['gateway_type']
                ) for _ in db_result_array
            ]
            response_ds = {
                'page_count':  page_count,
                'paged_results': paged_results
            }
            return self.write_api_response(response_ds)

        elif action == 'all_clients_list':
            from_date = self.get_argument('from_date')
            to_date = self.get_argument('to_date')
            brand_name = self.get_argument('brand_name')
            check_live_class = int(self.get_argument('check_live_class'))
            ###################################################
            optional_q, optional_q_args, optional_arg_start_idx = [], [], 3
            # CASE: Date
            if from_date:
                q = 'EWC.date_created >= $%s' % (len(optional_q) + optional_arg_start_idx)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'EWC.date_created <= $%s' % (len(optional_q) + optional_arg_start_idx)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)
            # CASE: Brand Name
            if brand_name:
                q = '(EWCA.meta_value ILIKE $%s or EWC.domain ILIKE $%s)' % ((len(optional_q) + optional_arg_start_idx), len(optional_q) + optional_arg_start_idx)
                brand_name = '%'+brand_name+'%'
                optional_q.append(q); optional_q_args.append(brand_name)
            # CASE: Access Level (We have defined onlye below access levels because other than them they are not allowed to open the page in which this API is called as per "USER_ROLES" defined in gloabal_user_base.py)
            db_left_join_query_as_per_access_level = ""
            if self.access_level in  [6, 7]:
                # Get those clients list who are allotted to the current user or their reportees.
                q = 'GU.user_email = ANY($%s::TEXT[])' %  (len(optional_q) + optional_arg_start_idx)
                optional_q.append(q)

                # Get the email of the current user
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT user_email
                        FROM eg_global_users
                        WHERE ID = $1;
                        '''
                    current_user_email = await connection.fetchval(q, self.current_user)
                emails_to_lookup = await IOLoop.current().run_in_executor(None, getLeadSquaredReporteeEmailsList, current_user_email)
                optional_q_args.append(emails_to_lookup)
                db_left_join_query_as_per_access_level = """
                    LEFT JOIN eg_global_user_assigned_clients AS EGUAC ON EGUAC.origin_wl_id = EWC.ID
                    LEFT JOIN eg_global_users AS GU ON GU.ID = EGUAC.global_user_id
                    """
            elif self.access_level == 4:
                # Get those clients list who are allotted to the current customer success representative user.
                q = 'EGUCSR.global_user_id = $%s' %  (len(optional_q) + optional_arg_start_idx)
                optional_q.append(q); optional_q_args.append(self.current_user)
                db_left_join_query_as_per_access_level = "LEFT JOIN eg_global_user_customer_success_representative_assigned_clients AS EGUCSR ON EGUCSR.origin_wl_id = EWC.ID"
            elif self.access_level not in [0, 3, 5]:
                # Current level 3 are Support Team Members and 6 are the managers. Hence they are allowed. Later this logic needs to be updated.
                return self.write_api_response("", False, "Invalid access level")

            live_class_optional_query = ''
            date_column = "EWC.date_created"
            order_type = "DESC"
            if check_live_class:
                q = 'EWCF.meta_key = $%s' % (len(optional_q) + optional_arg_start_idx)
                optional_q.append(q)
                optional_q_args.append('ft_allow_live_classes')
                live_class_optional_query = '''
                    INNER JOIN eg_whitelabel_client_features AS EWCF ON EWCF.client_id = EWC.ID
                    LEFT JOIN eg_global_user_transaction AS GUFT ON GUFT.origin_wl_id = EWC.ID AND transaction_type = 2
                '''
                date_column = "GUFT.feature_expiry_date"
                order_type = ""
            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################
            page_no = int(self.get_argument('page', 1))
            offset = (page_no - 1) * 50
            async with self.settings['pool'].acquire() as connection:
                q_data = '''
                    SELECT EWC.ID, MAX(%s) AS ordering_date, COUNT(1) OVER() AS total_row_count
                    FROM eg_whitelabel_clients AS EWC
                    INNER JOIN eg_whitelabel_client_meta AS EWCA ON EWCA.client_id = EWC.ID
                    %s
                    %s
                    WHERE EWCA.meta_key='name_brand' 
                    %s
                    GROUP BY EWC.ID
                    ORDER BY ordering_date %s LIMIT $1 OFFSET $2;
                    ''' % (date_column, live_class_optional_query, db_left_join_query_as_per_access_level, mod_optional_q, order_type)
                db_result_clients = await connection.fetch(q_data, 50, offset, *optional_q_args)
                count = db_result_clients[0]['total_row_count'] if db_result_clients else 0

                # Get clients meta
                q = '''
                    SELECT client_id, meta_key, meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE client_id = ANY($1::int[])
                    AND meta_key = ANY($2::text[]);
                    '''
                db_result_clients_meta = await connection.fetch(q, [cl['id'] for cl in db_result_clients], ['logo_header', 'name_brand'])
                self.settings['log'].info(" ## DB_CALL: Gathering Clients info")

                # Get features data saved for client
                q = "SELECT client_id, meta_key FROM eg_whitelabel_client_features WHERE client_id = ANY($1::INT[]) AND meta_key = ANY($2::TEXT[]) AND meta_value='1';"
                db_result_features_meta = await connection.fetch(q, [cl['id'] for cl in db_result_clients], ['ft_allow_runtime_revenue_sharing'])

            clients = [(cl['id'], str(cl['ordering_date'])) for cl in db_result_clients]
            clients_meta = [(cl['client_id'], cl['meta_key'], cl['meta_value']) for cl in db_result_clients_meta]
            if db_result_features_meta:
                # Features meta is appended to the "clients_meta" itself. As of now, this fits beautifully because the
                # front-end JS reforms it into a dictionary of values. Also the meta keys in table "eg_whitelabel_client_features" always starts with "ft_", so its also hard for anu kind of key clash.
                clients_meta.extend([(fm['client_id'], fm['meta_key'], True) for fm in db_result_features_meta])

            # TODO: It is not optimal send "video_course_pack_type" key as part of this API and there should have been a separate API from which this should have been retrieved. It is because for all pagination's page ots value will remain the same.

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT T1.origin_wl_id, SUM(T1.total_deal_amount)::FLOAT AS total_deal_amount, SUM(T1.amount_received)::FLOAT AS amount_received
                    FROM (
                        SELECT WC.ID AS origin_wl_id, CPS.ID, (ARRAY_AGG(CPS.total_deal_amount))[1]::FLOAT AS total_deal_amount, SUM(CPST.amount_received)::FLOAT AS amount_received
                        FROM eg_whitelabel_clients AS WC
                        INNER JOIN eg_client_deals_for_post_sales AS CPS ON CPS.lead_squared_id = WC.lead_squared_customer_id
                        LEFT JOIN eg_client_post_sales_transactions AS CPST ON CPST.client_deal_id = CPS.ID AND CPST.is_paid
                        GROUP BY WC.ID, CPS.ID
                    ) AS T1
                    GROUP BY T1.origin_wl_id;
                    '''
                db_result_client_deal_and_pending_amounts = await connection.fetch(q)
            client_deal_and_pending_amounts = {
                cl['origin_wl_id']: (
                    cl['total_deal_amount'],
                    cl['amount_received']
                ) for cl in db_result_client_deal_and_pending_amounts
            }

            data = {
                'clients': clients,
                'clients_meta': clients_meta,
                'count': count,
                'client_deal_and_pending_amounts': escape.json_encode(client_deal_and_pending_amounts),
                'video_course_pack_type': os.getenv('VIDEO_COURSE_PACK_TYPE'),
                'ebook_course_pack_type': os.getenv('EBOOK_COURSE_PACK_TYPE'),
                'live_class_course_pack_type': os.getenv('LIVE_CLASS_COURSE_PACK_TYPE'),
                'erp_school_fees_pack_type': os.getenv('ERP_SCHOOL_FEES_PACK_TYPE')
            }
            return self.write_api_response(data)


    @userAccessRoleManager
    async def post(self):
        def duplicateCourseBannerImage(client_id, original_image):
                directory_location = getWhitelabelClientMediaLocation("video_course_images", client_id)
                new_course_logo = "/%s/%s" % (directory_location, os.path.basename(original_image))
                # Avoid adding / at the beginning to prevent the error: PermissionError: [Errno 13] Permission denied: '/static'
                reachable_path_new_course_logo = new_course_logo[1:]
                reachable_path_original_course_logo = original_image.lstrip("/")
                if not os.path.exists(os.path.dirname(reachable_path_new_course_logo)):
                    os.makedirs(os.path.dirname(reachable_path_new_course_logo))
                shutil.copyfile(reachable_path_original_course_logo, reachable_path_new_course_logo)
                return new_course_logo
        
        async def duplicateEdugorillaVideoCourse(connection, client_id, new_added_courses):
            '''
            Function used to duplicate EduGorilla video courses to client.
            '''
            q = '''
                SELECT *
                FROM eg_video_courses
                WHERE origin_wl_id = $1 AND id = ANY($2::INT[]) AND date_created NOT IN (
                    SELECT date_created
                    FROM eg_video_courses WHERE origin_wl_id = $3
                )
                ORDER BY ID;
                '''
            db_result_new_courses = await connection.fetch(q, self.settings['whitelabel_priviledge_client_id'], new_added_courses, client_id)
            for db_course in db_result_new_courses:
                new_course_logo_desktop = duplicateCourseBannerImage(client_id, db_course['course_logo_desktop']) if db_course['course_logo_desktop'] else None
                new_course_logo_mobile = duplicateCourseBannerImage(client_id, db_course['course_logo_mobile'])

                # Add course in "eg_video_courses"
                cleaned_course_name = ""
                if '(Client-Duplicate)' in db_course['course_name']:    
                    cleaned_course_name = db_course['course_name'].replace('(Client-Duplicate)', "").strip()
                elif '(School-Duplicate)' in db_course['course_name']:
                    cleaned_course_name = db_course['course_name'].replace('(School-Duplicate)', "").strip()
                else:
                    cleaned_course_name = db_course['course_name']

                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_features
                    WHERE meta_key = $1 AND client_id = $2;
                    '''
                currency_id = await connection.fetchval(q, 'ft_allow_international_currency', client_id)
                orignal_price, current_price = float(db_course['orig_price']), float(db_course['curr_price'])
                
                if currency_id:
                    orignal_price /= (await getCurrencyDetailsByCurrencyId(connection, currency_id))['exchange_rate']
                    current_price /= (await getCurrencyDetailsByCurrencyId(connection, currency_id))['exchange_rate']

                q = '''
                    INSERT INTO eg_video_courses(origin_wl_id, user_id, l2_id, course_name, course_logo_desktop, course_logo_mobile, orig_price, curr_price, active, date_created)
                    VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                    RETURNING ID;
                    '''
                # Passing user ID as 1 for default.
                new_course_id = await connection.fetchval(q, client_id, 1, db_course['l2_id'], cleaned_course_name, new_course_logo_desktop, new_course_logo_mobile, orignal_price, current_price, True, db_course['date_created'])
                # Add video mapping in "eg_video_course_and_video_mapping"
                q = "SELECT video_id, is_free FROM eg_video_course_and_video_mapping WHERE course_id = $1 ORDER BY ID;"
                db_result_video_mapping = await connection.fetch(q, db_course['id'])
                q = '''
                    INSERT INTO eg_video_course_and_video_mapping(course_id, video_id, is_free)
                    VALUES($1, $2, $3)
                    '''
                await connection.executemany(q, [[new_course_id, row['video_id'], row['is_free']] for row in db_result_video_mapping])
                # Mark the videos in "eg_video_courses_dropbox_videos" to be shareable on other domains
                q = "UPDATE eg_video_courses_dropbox_videos SET share_with_other_domains = TRUE WHERE ID = ANY($1::INT[]);"
                await connection.execute(q, [row['video_id'] for row in db_result_video_mapping])
        action = self.get_argument('action')
        client_id = self.get_argument('client_id', None)
        if client_id is not None:
            client_id = int(client_id)

        # Below actions have been carefully picked to only allow for sales team mangers (access level 6) and Support Team Members (access level 3), as POST access has been given to both access level 4 and 6.
        # This security is needed because ones a client is assigned to CSE (access level 4), they need access to some form action in them which shouldn't be the case.
        actions_only_for_sales_team_managers = ['sales_representative_details_submit', 'customer_success_representative_details_submit', 'client_onboarding_transactions_submit', 'coupon_group_prices_submit', 'add_new_client']
        if self.access_level not in [0, 3, 5] and action in actions_only_for_sales_team_managers:
            return self.write_api_response("", False, "You are not allowed for this action. Contact your manager.")

        if action == 'owner_detail_submit':
            json_data = self.request.body.decode()
            json_data_dict = escape.json_decode(json_data)
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Add lead squared customer id to the client and update the owner details after removing the lead squared customer id from the json data
                    if 'leadsquared_customer_id' in json_data_dict:
                        q = '''
                            UPDATE eg_whitelabel_clients
                            SET lead_squared_customer_id = $1
                            WHERE ID = $2 AND lead_squared_customer_id IS NULL;
                            '''
                        await connection.execute(q, int(json_data_dict['leadsquared_customer_id']), int(client_id))

                        # Remove the lead squared customer id from the json data
                        del json_data_dict['leadsquared_customer_id']

                    q = "UPDATE eg_whitelabel_client_meta SET meta_value=$1 WHERE meta_key=$2 AND client_id=$3;"
                    await connection.execute(q, escape.json_encode(json_data_dict), 'json_owner_details', client_id)
            self.write_api_response(1)

        elif action == 'disable_selected_theme':
            client_id = int(self.get_argument('client_id'))
            theme_selcted = self.get_argument('theme')
            transaction_type = int(self.get_argument('transaction_type')) # 7: only theme, 8: live editor, 9: theme + editor
            event_meta = ""
            if transaction_type == 7:
                event_meta = "template : %s" % theme_selcted
            elif transaction_type == 8:
                event_meta = "live editor"
            else:
                 event_meta = "template : %s with editor" % theme_selcted

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value 
                    FROM eg_whitelabel_client_features 
                    WHERE meta_key = 'ft_allow_homepage_customization' AND client_id= $1;
                    '''
                theme_available_data = await connection.fetchval(q, client_id)
                parsed_theme_available_data = escape.json_decode(theme_available_data)
          
                is_delete_editor = ""
                # Check whether we delete last theme or not.
                if len(parsed_theme_available_data[1]) == 2 and transaction_type == 7:
                    is_delete_editor = "OR transaction_type = 8"

                async with connection.transaction():
                    if transaction_type == 7:
                        # Only theme disable.
                        q = '''
                            DELETE FROM eg_global_user_transaction
                            WHERE origin_wl_id = $1 AND ((transaction_type = $2 AND transaction_meta::jsonb ->> 'template' = $3) %s);
                            ''' % is_delete_editor
                        await connection.execute(q, client_id, transaction_type, theme_selcted)
                    else:
                        # Only live editor or theme + editor disable according to transaction_type.
                        q = '''
                            DELETE FROM eg_global_user_transaction
                            WHERE transaction_type = $1 AND origin_wl_id = $2;
                            '''
                        await connection.execute(q, transaction_type, client_id)
                        parsed_theme_available_data.pop()
                    
                    if transaction_type in [7,9]:
                        # The theme we are disabling is already in use, so we need to switch to another one.
                        if theme_selcted == parsed_theme_available_data[0]:
                            parsed_theme_available_data[0] = "1"
                        parsed_theme_available_data[1].remove(theme_selcted)
                    
                    if len(parsed_theme_available_data[1]) > 1:
                        q = '''
                            UPDATE eg_whitelabel_client_features 
                            SET meta_value = $1
                            WHERE client_id = $2 AND meta_key = 'ft_allow_homepage_customization';
                            '''
                        await connection.execute(q, escape.json_encode(parsed_theme_available_data), client_id)
                    else:
                        q = '''
                            DELETE FROM eg_whitelabel_client_features 
                            WHERE client_id = $1 AND meta_key = 'ft_allow_homepage_customization';
                            '''
                        await connection.execute(q, client_id)
                    q = "INSERT INTO eg_generic_event_tracking (origin_wl_id, user_id, event_code, event_id, event_meta) VALUES ($1, $2, $3, $4, $5);"
                    await connection.execute(q, client_id, self.current_user, 16, self.current_user, event_meta)
                        
            return self.write_api_response("", True, "Selected Theme is disable successfully")
                    
        elif action == 'enable_client_t_plus_2': 
            json_data = escape.json_decode(self.request.body.decode())
            origin_wl_id = json_data['client_id']
            revenue_model = json_data['revenue_model']
            asked_percentage_sharing = json_data['ask_percentage_value']
            account_id = json_data['account_id']
            allow_cap_limit = json_data['allow_cap_limit']
            ask_cap_limit = json_data['ask_cap_limit']
            cap_limit_type = json_data['cap_limit_type']
            
            # This variable is for base price modal
            ask_percentage_for_base_price = json_data['ask_percentage_for_base_price']/100 if json_data.get('ask_percentage_for_base_price') else 1

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_features
                    WHERE meta_key = $1 AND client_id = $2;
                    '''
                currency_id = await connection.fetchval(q, 'ft_allow_international_currency', origin_wl_id)
                if currency_id:
                    ask_percentage_for_base_price /= (await getCurrencyDetailsByCurrencyId(connection, currency_id))['exchange_rate']

                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = $1; 
                    '''
                base_price_share_modal_data = escape.json_decode(await connection.fetchval(q, 'default_base_price_sharing_prices_map'))

            '''
            We are supporting 2 types of model
                1. Base Price
                2. Revenue Sharing
            '''
            for model in base_price_share_modal_data.keys():
                for pack in base_price_share_modal_data[model].keys():
                    for validity, price in base_price_share_modal_data[model][pack].items():
                        base_price_share_modal_data[model][pack][validity] = price * ask_percentage_for_base_price
            RS_1 = {
                'model_code': 1,
                # If you add any newvalues to the below dictionary make sure to also update them for all the affiliates 
                # that have the "model_code 1" relationship with us. Because then if a new client is added we will not have
                # their EduGorilla relationship, but the affiliate would be able to offer for a client.
                'model_breakdown': base_price_share_modal_data['model_breakdown']
            }

            RS_2 = {
                'model_code': 2,
                'model_breakdown': 100       # % sharing of revenue
            }

            # check for the revenue_model
            if revenue_model == 'percentage_sharing':
                revenue_model_ds = RS_2
                RS_2['model_breakdown']= asked_percentage_sharing
            else :
                revenue_model_ds = RS_1

            '''
            1. Remove all the packages that are not covered in the revenue_relationship_breakdown if model code is 1
            For now, raise an exception if there are some package, so that its nature can be verified.

            2. Enable the feature flag in client features table

            3. Insert the relationship details in table
            '''

            ft_key_names = ["ft_allow_runtime_revenue_sharing", "ft_stripe_enabled", "ft_allow_video_course", "ft_allow_e_library", "ft_allow_live_classes"]

            async with self.settings['pool'].acquire() as connection:
                # Check if there is any package that is not covered but is present in exam packages
                if revenue_model_ds['model_code'] == 1:
                    allowed_package_types = revenue_model_ds['model_breakdown'].keys()
                    q = '''
                            SELECT EP.pack_type
                            FROM eg_%s_exam_package_wl_client AS EPWC
                            INNER JOIN eg_exam_packages AS EP ON EP.ID = EPWC.ID
                            WHERE EP.pack_type != ALL($1::TEXT[])
                            GROUP BY EP.pack_type;
                        ''' % origin_wl_id
                    db_result_uncovered_packs = await connection.fetch(q, allowed_package_types)
                    for uncovered_pack_type in db_result_uncovered_packs:
                        uncovered_packs_ordered_dict = base_price_share_modal_data['uncovered_packs_breakdown'].get(uncovered_pack_type['pack_type'])
                        if uncovered_packs_ordered_dict is None:
                            return self.write_api_response("", False, "There are some package issue with client! Uncovered package type %s" % uncovered_pack_type['pack_type'])
                        revenue_model_ds['model_breakdown'][uncovered_pack_type['pack_type']] = uncovered_packs_ordered_dict

                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_features 
                    WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                    '''
                db_result_ft_key_exists = await connection.fetch(q, origin_wl_id, ft_key_names)
                ft_key_exists = {}
                # Live Class, Video Course, and E-Library data have been included in the uncovered_packs_breakdown. If these features are enabled for a client, we will update this information in the revenue relation modal.
                for ft_key_value in db_result_ft_key_exists:
                    if revenue_model_ds['model_code'] == 1 and ft_key_value['meta_key'] in ['ft_allow_video_course', 'ft_allow_e_library', 'ft_allow_live_classes']:
                        if ft_key_value['meta_key'] == 'ft_allow_video_course':
                            revenue_model_ds['model_breakdown'][os.getenv('VIDEO_COURSE_PACK_TYPE')] = base_price_share_modal_data['uncovered_packs_breakdown'].get(os.getenv('VIDEO_COURSE_PACK_TYPE'))
                        elif ft_key_value['meta_key'] == 'ft_allow_e_library':
                            revenue_model_ds['model_breakdown'][os.getenv('EBOOK_COURSE_PACK_TYPE')] = base_price_share_modal_data['uncovered_packs_breakdown'].get(os.getenv('EBOOK_COURSE_PACK_TYPE'))
                        elif ft_key_value['meta_key'] == 'ft_allow_live_classes':
                            revenue_model_ds['model_breakdown'][os.getenv('LIVE_CLASS_COURSE_PACK_TYPE')] = base_price_share_modal_data['uncovered_packs_breakdown'].get(os.getenv('LIVE_CLASS_COURSE_PACK_TYPE'))
                    else:
                        ft_key_exists[ft_key_value['meta_key']] = ft_key_value['meta_value']
                if "ft_allow_runtime_revenue_sharing" not in ft_key_exists:
                    # Update relationship in database
                    async with connection.transaction():
                        q = "INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value) VALUES($1, $2, $3);"
                        await connection.execute(q, origin_wl_id, "ft_allow_runtime_revenue_sharing", "1")
                        # Disable other payment gateways
                        payment_gateways_data = [[origin_wl_id, "pg_no_paytm", "1"]]
                        if 'ft_stripe_enabled' in ft_key_exists:
                            payment_gateways_data.append([origin_wl_id, "pg_no_razorpay", "1"])
                        q = '''
                            INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                            VALUES($1, $2, $3)
                            ON CONFLICT(client_id, meta_key) DO UPDATE SET meta_value = $3;
                            '''
                        await connection.executemany(q, payment_gateways_data)
                        q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                        await connection.execute(q, origin_wl_id, 'ft_custom_paypal_json')
                        if allow_cap_limit :
                            cap_value = {
                                'cap_limit' : ask_cap_limit,
                                'cap_limit_revenew_model' : revenue_model_ds,
                                'cap_limit_type' : cap_limit_type
                            }
                            # Update after cap limit relationship in database 
                            q = "INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value) VALUES($1, $2, $3);"
                            await connection.execute(q, origin_wl_id, "ft_upcoming_revenue_sharing", escape.json_encode(cap_value))
                else:
                    return self.write_api_response("", False, "Feature already enabled for client!")

                q = "SELECT COUNT(1) FROM eg_affiliate_client_revenue_relationship WHERE origin_wl_id=$1 AND currently_active=true;"
                plan_already_active = await connection.fetchval(q, origin_wl_id)
                if not plan_already_active :
                    q = '''
                        INSERT INTO eg_affiliate_client_revenue_relationship(origin_wl_id, account_id, revenue_relationship_model_code, revenue_relationship_breakdown, currently_active)
                        VALUES($1, $2, $3, $4, $5) RETURNING ID;
                        '''
                    relationship_id = await connection.fetchval(q, origin_wl_id, account_id, revenue_model_ds['model_code'] if not allow_cap_limit else RS_2['model_code'], escape.json_encode(revenue_model_ds['model_breakdown'] if not allow_cap_limit else 100), True)
                    q = "INSERT INTO eg_generic_event_tracking (origin_wl_id, user_id, event_code, event_id, event_meta) VALUES ($1, $2, $3, $4, $5);"
                    await connection.execute(q, origin_wl_id, self.current_user, 6, relationship_id, self.current_user_name)
                    return self.write_api_response(1)
                else:
                    return self.write_api_response("", False, "Relationship already exists. Manage the old one, before you can add new!")

        elif action == 'disable_client_t_plus_2':
            ft_key_names = ['pg_no_paytm', 'ft_allow_runtime_revenue_sharing', 'ft_upcoming_revenue_sharing']
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # delete key from eg_whitelabel_client_features 
                    q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::text[]);"
                    await connection.execute(q, client_id, ft_key_names)
                    # delete key from eg_affiliate_client_revenue_relationship 
                    q = '''
                        UPDATE eg_affiliate_client_revenue_relationship
                        SET currently_active = NULL
                        WHERE currently_active = TRUE AND origin_wl_id = $1
                        RETURNING ID;
                        '''
                    relationship_id = await connection.fetchval(q, client_id)
                    # tracking of t+2 deactivation
                    q = "INSERT INTO eg_generic_event_tracking (origin_wl_id, user_id, event_code, event_id, event_meta) VALUES ($1, $2, $3, $4, $5);"
                    await connection.execute(q, client_id, self.current_user, 7, relationship_id, self.current_user_name)
            return self.write_api_response(1)

        elif action == 'bank_account_details_submit':
            json_data = escape.json_decode(self.request.body.decode())
            data = ['bank_ac_holder_name', 'bank_ac_no', 'bank_ifsc', 'bank_name']
            update_meta_data = [(json_data[key], key, client_id) for key in data if json_data[key] != '']
            delete_meta_data = [(key, client_id) for key in data if json_data[key] == '']
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if update_meta_data:
                        q = '''
                            INSERT INTO eg_whitelabel_client_meta(meta_value, meta_key, client_id)
                            VALUES($1, $2, $3)
                            ON CONFLICT(client_id, meta_key) DO UPDATE
                            SET meta_value = $1;
                            '''
                        await connection.executemany(q, update_meta_data)
                    if delete_meta_data:
                        q = "DELETE FROM eg_whitelabel_client_meta WHERE meta_key=$1 AND client_id=$2;"
                        await connection.executemany(q, delete_meta_data)
            self.write_api_response(1)

        elif action == 'sales_representative_details_submit':
            json_data = escape.json_decode(self.request.body.decode())
            client_id = int(json_data['client_id'])
            representative_id = int(json_data['reprsentative_id'])
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Below statement is useful to insert as well as update. Update might be needed when we want to change the assigned representative
                    q = '''
                        INSERT INTO eg_global_user_assigned_clients(global_user_id, origin_wl_id)
                        VALUES($1, $2)
                        ON CONFLICT(origin_wl_id) DO UPDATE
                        SET global_user_id=$1;
                        '''
                    await connection.execute(q, representative_id, client_id)
            self.write_api_response(1)

        elif action == 'customer_success_representative_details_submit':
            json_data = escape.json_decode(self.request.body.decode())
            client_id = int(json_data['client_id'])
            representative_id = int(json_data['reprsentative_id'])
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Below statement is useful to insert as well as update. Update might be needed when we want to change the assigned representative
                    q = '''
                        INSERT INTO eg_global_user_customer_success_representative_assigned_clients(global_user_id, origin_wl_id)
                        VALUES($1, $2)
                        ON CONFLICT(origin_wl_id) DO UPDATE
                        SET global_user_id = $1;
                        '''
                    await connection.execute(q, representative_id, client_id)
            self.write_api_response(1)

        elif action == 'client_onboarding_transactions_submit':
            json_data = escape.json_decode(self.request.body.decode())
            client_id = int(json_data['client_id'])
            # We are converting it into float to make sure that a number
            client_onboard_amount = str(float(json_data['client_onboard_amount']))

            db_meta_key_name = 'client_onboard_amount'
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Below statement is useful to insert as well as update. Update might be needed when we want to change the assigned representative
                    q = '''
                        INSERT INTO eg_whitelabel_client_meta(client_id, meta_key, meta_value)
                        VALUES($1, $2, $3)
                        ON CONFLICT(client_id, meta_key) DO UPDATE
                        SET meta_value=$3;
                        '''
                    await connection.execute(q, client_id, db_meta_key_name, client_onboard_amount)
            self.write_api_response(1)

        elif action == 'coupon_group_prices_submit':
            json_data = self.request.body.decode()
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_whitelabel_client_meta SET meta_value=$1 WHERE meta_key=$2 AND client_id=$3;"
                    await connection.execute(q, json_data, 'coupon_group_prices', client_id)
            self.write_api_response(1)

        elif action == 'create_coupons':
            async def generateCourseCoupons(connection, eg_hosttable_prefix, coupongroup_id, quantity, batch_id, coupon_type):
                '''
                This function is used for generating type 7, 8 & 9 coupons only.
                '''
                def generateCouponCodes(quantity):
                    # Quick random coupon code generator
                    coupon_codes = [sha256(("{0}_{1}".format(uuid4().hex, index).strip()).encode()).hexdigest().strip()[:10] for index in range(quantity)]
                    return coupon_codes

                #################################################################################

                # Below values are taken from the convention as defined in `genCouponCode.py`
                coupon_price = 0
                min_cart_value, max_discount = 0, 0
                total_issueable, per_user_count = 1, 1
                percent_discount = 100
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
            
            sales_representative_id = int(self.get_body_argument('sales_representative_id'))
            coupon_group_id = int(self.get_body_argument('coupon_group'))
            coupon_quantity = int(self.get_body_argument('coupon_quantity'))
            coupon_sales_amount = float(self.get_body_argument('coupon_sales_amount'))
            coupon_creation_reason = self.get_body_argument('coupon_creation_reason')
            coupon_type = int(self.get_body_argument('coupon_type')) if self.get_body_argument('coupon_type', None) else None

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Get batch_id which is sum of last batch_id and length of last batch size
                    q = '''
                        SELECT batch_id, COUNT(1) AS coupon_count
                        FROM eg_%s_coupons
                        WHERE batch_id IS NOT NULL
                        GROUP BY batch_id
                        ORDER BY batch_id DESC
                        LIMIT 1;
                        ''' % client_id
                    coupon_batch_data = await connection.fetchrow(q)
                    batch_id = coupon_batch_data['batch_id'] + coupon_batch_data['coupon_count'] if coupon_batch_data else 1
                    # Get Coupon Code
                    q = "SELECT group_code FROM eg_coupon_groups WHERE ID=$1;"
                    group_code = await connection.fetchval(q, coupon_group_id)
                    # Creat Coupons of selected coupon group and client
                    if coupon_type:
                        await generateCourseCoupons(connection, client_id, coupon_group_id, coupon_quantity, batch_id, coupon_type)
                    else:
                        await generateType3Coupons(connection, client_id, coupon_group_id, group_code, coupon_quantity, batch_id)

                    # Record which user has created new coupons for which client
                    q = '''
                        INSERT INTO eg_global_tracking_allot_new_coupons (origin_wl_id, admin_user_id, sales_representative_id, coupon_sales_amount, creation_reason, batch_id)
                        VALUES ($1, $2, $3, $4, $5, $6);
                        '''
                    await connection.execute(q, client_id, self.current_user, sales_representative_id, coupon_sales_amount, coupon_creation_reason, batch_id)
            self.write_api_response(1)

        elif action == 'delete_allotted_coupons':
            sales_representative_id = int(self.get_body_argument('sales_representative_id'))
            coupon_group = self.get_body_argument('coupon_group')
            coupon_quantity = int(self.get_body_argument('coupon_quantity'))
            batch_id = int(self.get_body_argument('batch_id'))
            coupon_group_id = int(self.get_body_argument('coupon_group_id'))
            coupon_type = int(self.get_body_argument('coupon_type'))
            tracking_id = int(self.get_body_argument('tracking_id'))
            coupon_deletion_reason = self.get_body_argument('coupon_deletion_reason')

            delete_coupon_tracking = {
                'sales_representative_id': sales_representative_id,
                'coupon_deletion_reason': coupon_deletion_reason,
                'coupon_quantity': coupon_quantity,
                'coupon_group_id': coupon_group_id,
                'coupon_group': coupon_group,
                'coupon_type': coupon_type,
            }

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COUNT(1)
                    FROM eg_%s_payment_transactions AS PT
                    INNER JOIN eg_%s_coupons AS EC ON EC.ID = PT.coupon_id
                    WHERE EC.batch_id = $1 AND EC.coupongroup_id = $2 AND EC.coupon_type = $3;
                    ''' % (client_id, client_id)
                allotted_coupons_count = await connection.fetchval(q, batch_id, coupon_group_id, coupon_type)
                if allotted_coupons_count:
                    return self.write_api_response("", False, "These allotted activation keys cannot be deleted, as some of them have already been used by the client.")
                
                async with connection.transaction():
                    # Delete alloted coupons
                    q = '''
                        DELETE FROM eg_%s_coupons
                        WHERE batch_id = $1 AND coupongroup_id = $2 AND coupon_type = $3;
                        ''' % client_id
                    await connection.execute(q, batch_id, coupon_group_id, coupon_type)
                    # Delete allotted coupons batch tracking
                    q = '''
                        DELETE FROM eg_global_tracking_allot_new_coupons
                        WHERE ID = $1 AND origin_wl_id = $2 AND batch_id = $3;
                        '''
                    await connection.execute(q, tracking_id, client_id, batch_id)
                    # Used to store delete batch data for tracking
                    q = '''
                        INSERT INTO eg_generic_event_tracking (origin_wl_id, user_id, event_code, event_id, event_meta)
                        VALUES ($1, $2, $3, $4, $5);
                        '''
                    await connection.execute(q, client_id, self.current_user, 10, batch_id, escape.json_encode(delete_coupon_tracking))
            return self.write_api_response(1)

        elif action == 'add_new_client':
            def getDNSRecords(domain, record_name):
                try:
                    return dns.resolver.query(domain, record_name)
                except (dns.resolver.NoAnswer, dns.resolver.NXDOMAIN, Exception):
                    return False

            def registerSSL(is_domain_migration):
                cmd = ['python', 'util/generateSSLForDomain.py', name_domain]
                if is_domain_migration:
                    cmd.append(old_domain)
                out, err = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE).communicate()
                return out, err

            if os.path.exists('/home/ubuntu/certbot/work/.certbot.lock'):
                return self.write_api_response("", False, "Domain Migration/On-boarding or SSL renewal for another domain is in process. Please try again later.")

            is_domain_migration = self.get_body_argument('is_domain_migration', None)
            only_configure_ssl = self.get_body_argument('only_configure_ssl', None)
            
            if is_domain_migration or only_configure_ssl:
                client_id = int(self.get_body_argument('client_id'))
            else:
                name_brand = self.get_body_argument('name_brand').strip()
                user_email = self.get_body_argument('email').strip()
                user_pass = self.get_body_argument('password').strip()
                user_phone = self.get_body_argument('phone').strip()

                # Check for admin email, default user email cannot used as the Admin Email.
                default_users_list = await getDefaultUsers(self)
                if user_email in default_users_list:
                    return self.write_api_response("", False, "The email '%s' cannot be used as the Admin Email, as it is reserved for our default user." % user_email)

            if only_configure_ssl:
                https_url = ""
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT fqdn, domain FROM eg_whitelabel_clients WHERE ID = $1;"
                    db_result_domain_data = await connection.fetchrow(q, client_id)
                    if not db_result_domain_data['fqdn'].startswith('https'):
                        return self.write_api_response("", False, "We are unable to proceed because domain saved in DB does not start with https.")
                    name_domain = db_result_domain_data['domain']
                    # As HTTPs in URL has been checked above, that is why its being names as "https_url"
                    https_url = db_result_domain_data['fqdn']
                # Check whether HTTPs is already working for this website
                try:
                    async with aiohttp.ClientSession() as session:
                        # We are using 10 seconds total timeout to precevent waiting extra un-necessarily
                        resp = await session.get(https_url, verify_ssl=True, timeout=10)
                        if resp.status == 200:
                            return self.write_api_response("", False, "SSL is already configured for the portal")
                except:
                    pass
            else:
                name_domain = self.get_body_argument('name_domain').strip().lower()
            
            domain_record_for_aaaa = await IOLoop.current().run_in_executor(None, getDNSRecords, name_domain, "AAAA")
            if domain_record_for_aaaa:
                return self.write_api_response("", False, "We are unable to proceed because an AAAA record exists for the provided domain.")

            domain_record_for_a = await IOLoop.current().run_in_executor(None, getDNSRecords, name_domain, "A")
            if domain_record_for_a:
                if len(domain_record_for_a) > 1:
                    return self.write_api_response("", False, "We are unable to proceed because multiple A record present for the provided domain.")
                elif str(domain_record_for_a[0]) != '52.66.186.11':
                    return self.write_api_response("", False, "We cannot proceed due to an invalid A record for the provided domain. The correct A record value should be '52.66.186.11'.")
            else:
                return self.write_api_response("", False, "We are unable to proceed because an A record does not exist for the provided domain.")

            if name_domain[0:4] != 'www.':
                name_domain_with_www = 'www.%s' % name_domain
                domain_record_for_aaaa = await IOLoop.current().run_in_executor(None, getDNSRecords, name_domain_with_www, "AAAA")
                if domain_record_for_aaaa:
                    return self.write_api_response("", False, "We are unable to proceed because an AAAA record exists for the provided domain for www.")

                domain_record_for_cname = await IOLoop.current().run_in_executor(None, getDNSRecords, name_domain_with_www, "CNAME")
                if domain_record_for_cname:
                    if len(domain_record_for_cname) > 1:
                        return self.write_api_response("", False, "We are unable to proceed because multiple CNAME record present for the provided domain for www.")
                    elif str(domain_record_for_cname[0]) != '%s.' % name_domain:
                        return self.write_api_response("", False, "We cannot proceed due to an invalid CNAME record for the provided domain for www.")
                else:
                    return self.write_api_response("", False, "We are unable to proceed because CNAME record does not exist for the provided domain for www.")

            # Make sure the DNS for the passed domain name was configured properly. When its configured properly, it will give 403 status code
            async with aiohttp.ClientSession() as session:
                abs_url = "http://%s" % name_domain         # We do a test with HTTP instead of HTTPS, because we would be configuring HTTPS for the client.
                # When configuring SSL only, we are expecting the response to be 200 and 403 in all other cases.
                expected_response = 403 if not only_configure_ssl else 200
                try:
                    # Parameter verify_ssl=False has been added to prevent SSL error since we will be configuring SSL afterwards. NOTE: Deprecated since aiohttp version 3.0: Use ssl=False
                    resp = await session.get(abs_url, verify_ssl=False)
                    if resp.status != expected_response:
                        return self.write_api_response("", False, "The DNS for the domain is not pointed to testseries IP")
                    if name_domain[0:4] != 'www.':
                        www_url = "http://www.%s" % name_domain
                        resp = await session.get(www_url, verify_ssl=False)
                        if resp.status != expected_response:
                            return self.write_api_response("", False, "CNAME record not found for the domain www.%s" % name_domain)
                except:
                    return self.write_api_response("", False, "Invalid domain")
            # When configuring SSL only, call the registerSSL function and return from here as no further execution is required.
            if only_configure_ssl:
                out, err = await IOLoop.current().run_in_executor(None, registerSSL, is_domain_migration)
                if err:
                    err = err.decode('utf-8').strip()
                    return self.write_api_response("", False, "SSL Internal scripting error. Please contact Tech team.")
                return self.write_api_response("", True, "SSL Configured successfully")
            # Make sure that the passed domain name didn't exist earlier
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_whitelabel_clients WHERE domain = $1;"
                if await connection.fetchval(q, name_domain) != 0:
                    return self.write_api_response("", False, "This domain is already registered")
                if is_domain_migration:
                    q = "SELECT domain FROM eg_whitelabel_clients WHERE ID = $1;"
                    old_domain = await connection.fetchval(q, client_id)
                    q = '''
                        SELECT meta_value
                        FROM eg_whitelabel_client_meta
                        WHERE client_id = $1 AND meta_key = $2;
                        '''
                    logo_header = await connection.fetchval(q, self.settings['whitelabel_priviledge_client_id'], 'logo_header')

            if not is_domain_migration:
                # Register the client in the DB
                def registerClientInDb():
                    cmd = ['python', 'util/createTables.py', name_brand, name_domain, user_email, user_pass, user_phone]
                    out, err = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE).communicate()
                    return out, err
                out, err = await IOLoop.current().run_in_executor(None, registerClientInDb)
                if err:
                    err = err.decode('utf-8').strip()
                    return self.write_api_response("", False, "DB Internal scripting error. Please contact Tech team.")

            # Register SSL certificates for client
            out, err = await IOLoop.current().run_in_executor(None, registerSSL, is_domain_migration)
            if err:
                err = err.decode('utf-8').strip()
                return self.write_api_response("", False, "SSL Internal scripting error. Please contact Tech team.")
            
            if is_domain_migration:
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_whitelabel_clients
                            SET domain = $1, fqdn = $2, cookie_domain = $3
                            WHERE ID = $4;
                            '''
                        await connection.execute(q, name_domain, "https://%s" % name_domain, ".%s" % name_domain, client_id)

                        q = '''
                            INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                            VALUES($1, $2, $3)
                            ON CONFLICT (client_id, meta_key)
                            DO NOTHING;
                            '''
                        await connection.execute(q, client_id, 'ft_update_sitemap', '1')

                    '''
                    Send a mail notification to below mentioned team members when domain migrated.
                    1           - Shashwat Vikram           ("CC" for all categories)
                    6076501     - Manish Kushwaha                    ("CC" for all categories)
                    5205768     - Fahad                     ("CC" if ERP exists)
                    4239327     - Ritik Dwivedi             ("CC" if Android app exists)
                    4853785     - Shalini Singh             ("CC" if iOS app exists)
                    4853998     - Bhanu Pratap Singh        ("To" in all categories)
                    5988442     - Rohit Kumar Yadav         ("CC" if ERP exists)
                    '''
                    to_mail_recipient_members = 4853998
                    cc_mail_recipient_members = [1, 6076501]
                    q = '''
                        SELECT meta_key
                        FROM eg_whitelabel_client_features
                        WHERE meta_key = $1 AND client_id = $2;
                        '''
                    ft_allow_erp = await connection.fetchval(q, 'ft_allow_erp', client_id)
                    if ft_allow_erp is not None:
                        cc_mail_recipient_members.extend([5988442, 5205768])

                    q = '''
                        SELECT meta_key
                        FROM eg_whitelabel_client_meta
                        WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;
                        '''
                    db_result_meta_keys = await connection.fetch(q, ['android_main_app_url', 'ft_ios_app_created'], client_id)
                    for row in db_result_meta_keys:
                        if row['meta_key'] == 'android_main_app_url':
                            cc_mail_recipient_members.append(4239327)
                        if row['meta_key'] == 'ft_ios_app_created':
                            cc_mail_recipient_members.append(4853785)
                    ds_userdetails = {
                        'generic_mail_subject': "Alert: Domain migrated",
                        'generic_mail_body': "Domain is migrated for the client- <br><b>Old domain:</b> %s <br><b>New domain:</b> %s <br><b>Client id:</b> %s" % (old_domain, name_domain, client_id),
                        'user_id': to_mail_recipient_members,
                        'company_logo_header_url' : 'https://%s%s' % (self.request.host, logo_header)
                    }
                    if cc_mail_recipient_members:
                        ds_userdetails['cc_user_ids'] = cc_mail_recipient_members
                    if ft_allow_erp is not None:
                        ds_userdetails['generic_mail_body'] += "<br>ERP is enabled for the client, please migrate domain for ERP also."
                    await sendMailNotification(self.settings['pool'], self.settings['whitelabel_priviledge_client_id'], "GENERIC_MAIL", "USER", ds_userdetails)
                await broadcastUpdate(self.settings['log'], client_id, delete_old_domain=old_domain)
                return self.write_api_response("", True, "Domain Migrated")
            else:
                return self.write_api_response("", True, "Client Added")

        elif action == 'enable_live_class_for_client':
            json_data = escape.json_decode(self.request.body.decode())
            client_id = int(json_data.pop('client_id'))
            amount_charged = float(json_data.pop('amount_charged'))
            max_participants_allowed = json_data.pop('max_participants_allowed')
            client_features_list = [[client_id, 'ft_allow_live_classes', json_data['live_classes_count']]]
            demo_portal_wl_ids = [143, 445, 684, 685]     # List of demo portal IDs
            #Checking for demo portal to prevent it from using paid pool accounts.
            async with self.settings['pool'].acquire() as connection:
                if client_id not in demo_portal_wl_ids and max_participants_allowed:
                    q = '''
                        SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;
                        '''
                    max_participants_and_no_live_classes_allowed = await connection.fetchval(q, 'ft_paid_zoom_account_live_class', client_id)
                    if max_participants_and_no_live_classes_allowed:
                        max_participants_and_no_live_classes_allowed = escape.json_decode(max_participants_and_no_live_classes_allowed)
                        if max_participants_allowed in max_participants_and_no_live_classes_allowed:
                            max_participants_and_no_live_classes_allowed[max_participants_allowed] = max_participants_and_no_live_classes_allowed[max_participants_allowed] + int(json_data['live_classes_count'])
                        else:
                            max_participants_and_no_live_classes_allowed[max_participants_allowed] = int(json_data['live_classes_count'])
                    else:
                        max_participants_and_no_live_classes_allowed = {max_participants_allowed : int(json_data['live_classes_count'])}

                    client_features_list.extend([[client_id, 'ft_paid_zoom_account_live_class', escape.json_encode(max_participants_and_no_live_classes_allowed)],[client_id, 'ft_allow_live_class_recording', '1']])
                async with connection.transaction():
                    q = "INSERT INTO eg_global_user_transaction(origin_wl_id, transaction_type, transaction_amount, date_created, feature_expiry_date, transaction_meta) VALUES($1, $2, $3, $4, $5, $6);"
                    await connection.execute(q, client_id, 2, amount_charged, datetime.strptime(json_data['payment_date'], "%Y-%m-%d"), datetime.strptime(json_data['live_class_renewal_date'], "%Y-%m-%d"), escape.json_encode({max_participants_allowed : json_data['live_classes_count']}))       # Here transaction_type = 2 represents payment for live class
                    
                    q = '''
                        INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3) 
                        ON CONFLICT (client_id, meta_key)
                        DO UPDATE SET meta_value = $3;
                        '''
                    await connection.executemany(q, client_features_list)
                    
                    q = "INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type) VALUES($1, $2, $3, $4);"
                    await connection.execute(q, self.current_user, client_id, 'ft_allow_live_classes', 1)
                    
                    q = '''
                        SELECT account_id, revenue_relationship_breakdown
                        FROM eg_affiliate_client_revenue_relationship
                        WHERE revenue_relationship_model_code = 1 AND origin_wl_id = $1 AND currently_active;
                        '''
                    client_revenue_relationship_data = await connection.fetchrow(q, client_id)
                    # Update live class base price share in revenue relationship modal if not available.
                    if client_revenue_relationship_data:
                        revenue_relationship_breakdown = escape.json_decode(client_revenue_relationship_data['revenue_relationship_breakdown'])
                        live_class_course_pack_type = os.getenv('LIVE_CLASS_COURSE_PACK_TYPE')
                        if live_class_course_pack_type not in revenue_relationship_breakdown:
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
                                    live_class_course_default_validity = os.getenv('LIVE_CLASS_COURSE_DEFAULT_VALIDITY')
                                    revenue_relationship_breakdown[live_class_course_pack_type] = {live_class_course_default_validity: round(base_price_sharing_prices_modal["uncovered_packs_breakdown"][live_class_course_pack_type][live_class_course_default_validity] * client_sharing_percentage, 2)}
                                    # Deactivating revenue sharing marking currently_active as NULL from eg_affiliate_client_revenue_relationship 
                                    q = '''
                                        UPDATE eg_affiliate_client_revenue_relationship 
                                        SET currently_active = NULL 
                                        WHERE origin_wl_id = $1;
                                        '''
                                    await connection.execute(q, client_id)
                                    # Adding new entry for revenue sharing including Video Course or E-Library in eg_affiliate_client_revenue_relationship
                                    q = '''
                                        INSERT INTO eg_affiliate_client_revenue_relationship(origin_wl_id, account_id, revenue_relationship_model_code, revenue_relationship_breakdown, currently_active)
                                        VALUES($1, $2, $3, $4, $5);
                                        '''
                                    await connection.execute(q, client_id, client_revenue_relationship_data['account_id'], 1, escape.json_encode(revenue_relationship_breakdown), True)
                                    break
                    
                    q = '''
                        SELECT transaction_meta, date_created, transaction_amount::FLOAT, feature_expiry_date FROM eg_global_user_transaction
                        WHERE transaction_type = $1 AND origin_wl_id = $2 AND transaction_meta IS NOT NULL
                        ORDER BY date_created DESC;
                        '''
                    # Remove condition 'AND transaction_meta IS NOT NULL' after udating the global user transaction data
                    db_result_max_allowed_classes_on_pool_size = await connection.fetch(q, 2, client_id)
                    max_allowed_classes_on_pool_size = [[_['transaction_meta'], datetime.strftime(_['date_created'], "%Y-%m-%d"), _['transaction_amount'], datetime.strftime(_['feature_expiry_date'], "%Y-%m-%d")] for _ in db_result_max_allowed_classes_on_pool_size]
            self.write_api_response({'allowed_max_classes_on_pool_size' : max_allowed_classes_on_pool_size})

        elif action == 'enable_video_course_for_client':
            json_data = escape.json_decode(self.request.body.decode())
            client_id = int(json_data.pop('client_id'))
            amount_charged = float(json_data.pop('amount_charged'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "INSERT INTO eg_global_user_transaction(origin_wl_id, transaction_type, transaction_amount, date_created) VALUES($1, $2, $3, $4);"
                    await connection.execute(q, client_id, 14, amount_charged, datetime.strptime(json_data['payment_date'], "%Y-%m-%d"))       # Here transaction_type = 14 represents payment for video course
                    q = 'INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3);'
                    await connection.execute(q, client_id, 'ft_allow_video_course', json_data['video_course_ids'])
                    q = "INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type) VALUES($1, $2, $3, $4);"
                    await connection.execute(q, self.current_user, client_id, 'ft_allow_video_course', 1)
                    q = '''
                        SELECT account_id, revenue_relationship_breakdown
                        FROM eg_affiliate_client_revenue_relationship
                        WHERE revenue_relationship_model_code = 1 AND origin_wl_id = $1 AND currently_active;
                        '''
                    client_revenue_relationship_data = await connection.fetchrow(q, client_id)
                    # Update video base price share in revenue relationship modal if not available.
                    if client_revenue_relationship_data:
                        revenue_relationship_breakdown = escape.json_decode(client_revenue_relationship_data['revenue_relationship_breakdown'])
                        video_course_pack_type = os.getenv('VIDEO_COURSE_PACK_TYPE')
                        if video_course_pack_type not in revenue_relationship_breakdown:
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
                                    video_course_default_validity = os.getenv('VIDEO_COURE_DEFAULT_VALIDITY')
                                    revenue_relationship_breakdown[video_course_pack_type] = {video_course_default_validity: round(base_price_sharing_prices_modal["uncovered_packs_breakdown"][video_course_pack_type][video_course_default_validity] * client_sharing_percentage, 2)}
                                    # Deactivating revenue sharing marking currently_active as NULL from eg_affiliate_client_revenue_relationship 
                                    q = '''
                                        UPDATE eg_affiliate_client_revenue_relationship 
                                        SET currently_active = NULL 
                                        WHERE origin_wl_id = $1;
                                        '''
                                    await connection.execute(q, client_id)
                                    # Adding new entry for revenue sharing including Video Course in eg_affiliate_client_revenue_relationship
                                    q = '''
                                        INSERT INTO eg_affiliate_client_revenue_relationship(origin_wl_id, account_id, revenue_relationship_model_code, revenue_relationship_breakdown, currently_active)
                                        VALUES($1, $2, $3, $4, $5);
                                        '''
                                    await connection.execute(q, client_id, client_revenue_relationship_data['account_id'], 1, escape.json_encode(revenue_relationship_breakdown), True)
                                    break

            return self.write_api_response(1)
        
        elif action == 'enable_e_library_for_client':
            json_data = escape.json_decode(self.request.body.decode())
            client_id = int(json_data.pop('client_id'))
            amount_charged = float(json_data.pop('amount_charged'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "INSERT INTO eg_global_user_transaction(origin_wl_id, transaction_type, transaction_amount, date_created) VALUES($1, $2, $3, $4);"
                    await connection.execute(q, client_id, 17, amount_charged, datetime.strptime(json_data['payment_date'], "%Y-%m-%d"))       # Here transaction_type = 17 represents payment for e-library
                    q = 'INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3);'
                    await connection.execute(q, client_id, 'ft_allow_e_library', json_data['e_library_ids'])
                    q = "INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type) VALUES($1, $2, $3, $4);"
                    await connection.execute(q, self.current_user, client_id, 'ft_allow_e_library', 1)
                    q = '''
                        SELECT account_id, revenue_relationship_breakdown
                        FROM eg_affiliate_client_revenue_relationship
                        WHERE revenue_relationship_model_code = 1 AND origin_wl_id = $1 AND currently_active;
                        '''
                    client_revenue_relationship_data = await connection.fetchrow(q, client_id)
                    # Update E-Library base price share in revenue relationship modal if not available.
                    if client_revenue_relationship_data:
                        revenue_relationship_breakdown = escape.json_decode(client_revenue_relationship_data['revenue_relationship_breakdown'])
                        e_library_pack_type = os.getenv('EBOOK_COURSE_PACK_TYPE')
                        if e_library_pack_type not in revenue_relationship_breakdown:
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
                                    e_library_default_validity = os.getenv('EBOOK_COURSE_DEFAULT_VALIDITY')
                                    revenue_relationship_breakdown[e_library_pack_type] = {e_library_default_validity: round(base_price_sharing_prices_modal["uncovered_packs_breakdown"][e_library_pack_type][e_library_default_validity] * client_sharing_percentage, 2)}
                                    # Deactivating revenue sharing marking currently_active as NULL from eg_affiliate_client_revenue_relationship 
                                    q = '''
                                        UPDATE eg_affiliate_client_revenue_relationship 
                                        SET currently_active = NULL 
                                        WHERE origin_wl_id = $1;
                                        '''
                                    await connection.execute(q, client_id)
                                    # Adding new entry for revenue sharing including E-Library in eg_affiliate_client_revenue_relationship
                                    q = '''
                                        INSERT INTO eg_affiliate_client_revenue_relationship(origin_wl_id, account_id, revenue_relationship_model_code, revenue_relationship_breakdown, currently_active)
                                        VALUES($1, $2, $3, $4, $5);
                                        '''
                                    await connection.execute(q, client_id, client_revenue_relationship_data['account_id'], 1, escape.json_encode(revenue_relationship_breakdown), True)
                                    break

            return self.write_api_response(1)
        
        elif action == 'submit_affiliate_coupon_dashboard':
            json_data = escape.json_decode(self.request.body.decode())
            amount = json_data.get('affiliate_dashboard_amount')
            new_no_of_affiliate = int(json_data.get('affiliate_dashboard_count'))
            client_id = int(json_data.get('client_id'))
            response_ds = dict()
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT meta_value
                        FROM eg_whitelabel_client_features
                        WHERE meta_key = $1 AND client_id = $2;
                        '''
                    no_of_affiliates = await connection.fetchval(q,'ft_allow_affiliated_dashboard', client_id)

                    if no_of_affiliates:
                        new_no_of_affiliate = int(no_of_affiliates) + new_no_of_affiliate
                    
                    q = '''
                        INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                        VALUES ($1, $2, $3)
                        ON CONFLICT(client_id, meta_key) DO UPDATE SET meta_value = $3
                        RETURNING meta_value;
                        '''
                    new_total_affiliates = await connection.fetchval(q, client_id, 'ft_allow_affiliated_dashboard', str(new_no_of_affiliate))
                    response_ds['total_number_of_affiliates'] = new_total_affiliates
                    
                    q = '''
                        INSERT INTO eg_global_user_transaction (origin_wl_id, transaction_type, transaction_amount)
                        VALUES( $1, $2, $3);
                        '''
                    await connection.execute(q, client_id, 6, amount)

                    q = '''
                        SELECT SUM(transaction_amount)::FLOAT AS transaction_amount
                        FROM eg_global_user_transaction
                        WHERE origin_wl_id = $1 AND transaction_type = $2
                        '''
                    coupon_affiliate_transaction_data = await connection.fetchval(q, client_id, 6)
                    response_ds['total_affiliate_transaction_data'] = coupon_affiliate_transaction_data
                return self.write_api_response(response_ds)

        elif action == 'enable_youtube_live_stream_for_client':
            json_data = escape.json_decode(self.request.body.decode())
            client_id = int(json_data.pop('client_id'))
            amount_charged = float(json_data.pop('amount_charged'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "INSERT INTO eg_global_user_transaction(origin_wl_id, transaction_type, transaction_amount, date_created) VALUES($1, $2, $3, $4);"
                    await connection.execute(q, client_id, 5, amount_charged, datetime.strptime(json_data['payment_date'], "%Y-%m-%d"))       # Here transaction_type = 5 represents payment for YouTube Live streaming
                    q = 'INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3);'
                    await connection.execute(q, client_id, 'ft_allow_youtube_livestreaming', '1')
                    q = "INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type) VALUES($1, $2, $3, $4);"
                    await connection.execute(q, self.current_user, client_id, 'ft_allow_youtube_livestreaming', 1)
            self.write_api_response(1)

        elif action == 'enable_new_ui_preview':
            json_data = escape.json_decode(self.request.body.decode())
            client_id = int(json_data.pop('client_id'))
            template_id  = json_data['template']
            enable_live_editor = json_data.get('enable_live_editor')
            homepage_template_amount  = json_data['homepage_template_amount']
            template_payment_date  =  datetime.combine(datetime.strptime(json_data['template_payment_date'], "%Y-%m-%d"), datetime.now().time())
            homepage_customization_features = []
          

            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;'
                homepage_customisation_data = await connection.fetchval(q, client_id, "ft_allow_homepage_customization")
                if homepage_customisation_data:
                    homepage_customization_features = escape.json_decode(homepage_customisation_data)
                    if template_id and template_id not in homepage_customization_features[1]:
                        homepage_customization_features[1].append(template_id)
                        homepage_customization_features[0] = template_id
                else:
                    enabled_templates = ["1", template_id]
                    homepage_customization_features = [template_id, enabled_templates]

                if enable_live_editor:
                    homepage_customization_features.append(True)
                
                transaction_type = None
                if template_id and enable_live_editor:
                    transaction_type = 9
                elif enable_live_editor:
                    transaction_type = 8
                elif template_id:
                    transaction_type = 7

                async with connection.transaction():
                    q = "INSERT INTO eg_global_user_transaction(origin_wl_id, transaction_type, transaction_amount, date_created, transaction_meta) VALUES($1, $2, $3, $4, $5);"
                    await connection.execute(q, client_id, transaction_type, homepage_template_amount, template_payment_date, escape.json_encode({'template':template_id}))
                    
                    q = '''
                        INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                        VALUES ($1, $2, $3)
                        ON CONFLICT(client_id, meta_key) DO UPDATE
                        SET meta_value = $3;
                        '''
                    await connection.execute(q, client_id, 'ft_allow_homepage_customization', escape.json_encode(homepage_customization_features))

                    q = '''
                        SELECT date_created, transaction_amount::FLOAT, transaction_type, transaction_meta
                        FROM eg_global_user_transaction
                        WHERE origin_wl_id = $1 AND transaction_type = ANY($2::INT[])
                        ORDER BY date_created DESC
                        '''
                    ui_customization_purchases = await connection.fetch(q, client_id, [7, 8, 9])
                    response_ds = {'ui_customization_data' : [homepage_customization_features, [[escape.json_decode(_['transaction_meta']) if _['transaction_meta'] else None , _['transaction_amount'], datetime.strftime(_['date_created'], "%Y-%m-%d"), _['transaction_type']] for _ in ui_customization_purchases]]}
            self.write_api_response(response_ds)

        elif action == 'enable_live_editor':
            json_data = escape.json_decode(self.request.body.decode())
            amount = json_data.get('live_editor_amount_charged')
            payment_date =  datetime.combine(datetime.strptime(json_data.get('live_editor_payment_date'), "%Y-%m-%d"), datetime.now().time())
            client_id = int(json_data.get('client_id'))

            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;'
                homepage_customisation_data = await connection.fetchval(q, client_id, "ft_allow_homepage_customization")

                if homepage_customisation_data:
                    homepage_customisation_data = escape.json_decode(homepage_customisation_data)
                    homepage_customisation_data.append(True)

                    async with connection.transaction():
                        q = "INSERT INTO eg_global_user_transaction(origin_wl_id, transaction_type, transaction_amount, date_created) VALUES($1, $2, $3, $4);"
                        await connection.execute(q, client_id, 8, amount, payment_date)
                        
                        q = '''
                            INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                            VALUES ($1, $2, $3)
                            ON CONFLICT(client_id, meta_key) DO UPDATE
                            SET meta_value = $3;
                            '''
                        await connection.execute(q, client_id, 'ft_allow_homepage_customization', escape.json_encode(homepage_customisation_data))
                self.write_api_response(1)

        elif action == 'enable_certificate_generation':
            json_data = escape.json_decode(self.request.body.decode())
            amount = json_data.get('certificate_generation_feature_amount')
            payment_date = json_data.get('certificate_generation_feature_pay_date')
            client_id = int(json_data.get('client_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                        VALUES ($1, $2, $3);
                        '''
                    await connection.fetchval(q, client_id, 'ft_allow_certificate_generation', '1')
                    q = '''
                        INSERT INTO eg_global_user_transaction (origin_wl_id, transaction_type, transaction_amount, date_created)
                        VALUES( $1, $2, $3, $4);
                        '''
                    await connection.execute(q, client_id, 13, amount, datetime.strptime(payment_date, "%Y-%m-%d"))
                return self.write_api_response(1)
            
        elif action == 'enable_chatgpt_feature':
            json_data = escape.json_decode(self.request.body.decode())
            amount = json_data.get('chatgpt_amount')
            payment_date = json_data.get('chatgpt_date')
            client_id = int(json_data.get('client_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                        VALUES ($1, $2, $3);
                        '''
                    await connection.execute(q, client_id, 'ft_allow_chatgpt', '1')
                    q = '''
                        INSERT INTO eg_global_user_transaction (origin_wl_id, transaction_type, transaction_amount, date_created)
                        VALUES( $1, $2, $3, $4);
                        '''
                    await connection.execute(q, client_id, 18, amount, datetime.strptime(payment_date, "%Y-%m-%d"))
                    q = '''
                        INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type)
                        VALUES( $1, $2, $3, $4);
                        '''
                    await connection.execute(q, self.current_user, client_id, 'ft_allow_chatgpt', 1)
                return self.write_api_response(1)
            
        elif action == 'disable_client_feature':
            json_data = escape.json_decode(self.request.body.decode())
            client_id = json_data.get('client_id')
            transaction_type = json_data.get('transaction_type')
            meta_key = json_data.get('meta_key')
            # List will be update according to need
            if meta_key not in ["ft_allow_certificate_generation","ft_allow_erp", "ft_allow_chatgpt"] :
                    return self.write_api_response("", False, "Sorry! Disabling this feature is not allowed.")
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = 'DELETE FROM eg_whitelabel_client_features WHERE client_id=$1 AND meta_key=$2;'
                    await connection.execute(q, client_id, meta_key)
                    if transaction_type:
                        q = 'DELETE FROM eg_global_user_transaction WHERE origin_wl_id=$1 AND transaction_type=$2;'
                        await connection.execute(q, client_id, transaction_type)
                    q = '''
                        INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type)
                        VALUES( $1, $2, $3, $4);
                        '''      
                    await connection.execute(q, self.current_user, client_id, meta_key, 0)
            if meta_key == "ft_allow_erp":
                email_body = '''
                        <p>ERP is disabled for the client.</p>
                        <br><b>Client Details</b>
                        <table border="1" cellspacing="0" cellpadding="5" style="width:100%%;">
                            <tr>
                                <th>Client ID</th>
                                <td>%s</td>
                            </tr>
                            <tr>
                                <th>Domain</th>
                                <td>%s</td>
                            </tr>

                        </table>
                        <br><p>Please delete all dependencies and take appropriate action if needed.</p>
                    ''' % (
                        client_id,
                        self.settings['whitelabel_clientlist'][self.request.host]['fqdn']
                    )

                ds_userdetails = {
                    'generic_mail_subject': "Alert: ERP Disabled for Client (%s)" % client_id,
                    'generic_mail_body': email_body,
                    'user_id': 6076501,  # Manish
                    'cc_user_ids': [1, 5205768]  # Shashwat, Shah
                }

                await sendMailNotification(
                    self.settings['pool'],
                    self.settings['whitelabel_priviledge_client_id'],
                    "GENERIC_MAIL",
                    "USER",
                    ds_userdetails
                )
            return self.write_api_response(1)

        elif action == 'enable_DIY_kit':
            json_data = escape.json_decode(self.request.body.decode())
            amount = json_data.get('enable_DIY_kit_feature_amount')
            payment_date = json_data.get('enable_DIY_kit_feature_pay_date')
            client_id = int(json_data.get('client_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                        VALUES ($1, $2, $3);
                        '''
                    await connection.fetchval(q, client_id, 'ft_allow_DIY_kit', '1')
                    q = '''
                        INSERT INTO eg_global_user_transaction (origin_wl_id, transaction_type, transaction_amount, date_created, user_id)
                        VALUES( $1, $2, $3, $4, $5);
                        '''
                    await connection.execute(q, client_id, 14, amount, datetime.strptime(payment_date, "%Y-%m-%d"), self.current_user)
                return self.write_api_response(1)
            
        elif action == 'get_courses_data_for_duplicate':
            # Considering video course as default course_type
            course_type = self.get_body_argument('course_type', None)
            if course_type == 'e_library':
                mod_optional_q = '''
                    INNER JOIN eg_ebook_courses AS EC ON EC.l2_id = L2.ID
                    WHERE EC.origin_wl_id = $1 AND (EC.active OR EC.ID = ANY($2::INT[]));
                    '''
                optional_args = ", EC.course_name, EC.ID AS course_id"
            else:
                mod_optional_q = '''
                    INNER JOIN eg_video_courses AS VC ON VC.l2_id = L2.ID
                    WHERE VC.origin_wl_id = $1 AND (VC.active OR VC.ID = ANY($2::INT[]));
                    '''
                optional_args = ", VC.course_name, VC.ID AS course_id"
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = $2;
                    '''
                client_duplicated_courses = await connection.fetchval(q, client_id, 'ft_allow_e_library' if course_type == 'e_library' else 'ft_allow_video_course')

                q = '''
                    SELECT L0.exam_name AS l0_name, COALESCE(LL1.exam_name, L1.exam_name) as l1_name, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name %s
                    FROM eg_exams AS L0
                    INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                    INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                    INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    %s
                    ''' % (optional_args, client_id, client_id,  mod_optional_q)
                db_result_data = await connection.fetch(q, self.settings['whitelabel_priviledge_client_id'], escape.json_decode(client_duplicated_courses) if client_duplicated_courses else {})        # Get all the courses of Previledge client to allow to duplicate with client
            edugorilla_courses = {}
            for row in db_result_data:
                l0_name = "<b>L0:</b> %s" % row['l0_name']
                l1_name = "<b>L1:</b> %s" % row['l1_name']
                l2_name = "<b>L2:</b> %s" % row['l2_name']
                course_name = row['course_name']
                if l0_name not in edugorilla_courses: edugorilla_courses[l0_name] = {}
                if l1_name not in edugorilla_courses[l0_name]: edugorilla_courses[l0_name][l1_name] = {}
                if l2_name not in edugorilla_courses[l0_name][l1_name]: edugorilla_courses[l0_name][l1_name][l2_name] = {}

                # Assign course_name
                edugorilla_courses[l0_name][l1_name][l2_name][course_name] = row['course_id']

            response_ds = {
                'edugorilla_courses': edugorilla_courses
            }

            if client_duplicated_courses:
                response_ds['client_duplicated_courses'] = escape.json_decode(client_duplicated_courses)

            return self.write_api_response(response_ds)
    
        elif action == 'update_video_courses_data_for_duplicate':
            updated_video_course_ids = self.get_body_argument('duplicate_course_ids')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT meta_value
                        FROM eg_whitelabel_client_features
                        WHERE client_id = $1 AND meta_key = $2;
                        '''
                    old_video_course_ids = await connection.fetchval(q, client_id, 'ft_allow_video_course')
                    new_video_course_ids = set(escape.json_decode(updated_video_course_ids))
                    new_added_courses = {}
                    if old_video_course_ids:
                        # Make to the list of ids in set for better comparision
                        old_video_course_ids = set(escape.json_decode(old_video_course_ids))
                        new_added_courses = new_video_course_ids - old_video_course_ids
                        # Get removed video course ids
                        delete_course_ids = old_video_course_ids - new_video_course_ids
                        if delete_course_ids:
                            q = '''
                                SELECT VC.ID, VC.course_logo_mobile, VC.course_logo_desktop, VC.date_created, VC.l2_id
                                FROM eg_video_courses AS VC
                                INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                                INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                                WHERE VC.date_created IN (
                                    SELECT VC.date_created
                                    FROM eg_video_courses AS VC
                                    GROUP BY VC.date_created
                                    HAVING COUNT(1) > 1
                                ) AND VC.origin_wl_id = $1 AND VC.ID = ANY($2::INT[])
                                GROUP BY VC.ID;
                                '''
                            db_result_original_priviledge_client_courses_having_duplication = await connection.fetch(q, self.settings['whitelabel_priviledge_client_id'], delete_course_ids)
                            client_video_course_ids, client_course_logo, edugorilla_video_ids = set(), set(), set()
                            for duplicated_course in db_result_original_priviledge_client_courses_having_duplication:
                                # We have intentionally done a check on "l2_id" to prevent probability of 2 different cousrses having same date
                                q = '''
                                    SELECT VC.ID, VC.course_logo_desktop, VC.course_logo_mobile, ARRAY_AGG(CVM.video_id) AS video_ids
                                    FROM eg_video_courses AS VC
                                    INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                                    WHERE VC.date_created = $1 AND VC.l2_id = $2 AND VC.origin_wl_id = $3
                                    GROUP BY VC.ID;
                                    '''
                                db_result_duplicated_courses = await connection.fetchrow(q, duplicated_course['date_created'], duplicated_course['l2_id'], client_id)
                                if db_result_duplicated_courses:
                                    client_video_course_ids.add(db_result_duplicated_courses['id'])
                                    if db_result_duplicated_courses['course_logo_desktop']:
                                        client_course_logo.add(db_result_duplicated_courses['course_logo_desktop'])
                                    client_course_logo.add(db_result_duplicated_courses['course_logo_mobile'])
                                    edugorilla_video_ids.update(db_result_duplicated_courses['video_ids'])
                            if client_video_course_ids:
                                video_course_names = ""
                                q = '''
                                    SELECT ARRAY_AGG(DISTINCT VC.course_name)
                                    FROM eg_%s_payment_temp_session AS EPTS
                                    INNER JOIN eg_video_courses AS VC ON VC.ID = EPTS.video_course_id
                                    WHERE EPTS.video_course_id = ANY($1::INT[]);
                                    ''' % client_id
                                recent_courses_purchased_by_user = await connection.fetchval(q, client_video_course_ids)
                                if recent_courses_purchased_by_user:
                                    for index, name in enumerate(recent_courses_purchased_by_user):
                                        video_course_names += "%s. %s\n" % (index + 1, name)
                                q = '''
                                    SELECT ARRAY_AGG(DISTINCT VC.course_name)
                                    FROM eg_%s_payment_transactions AS PT
                                    INNER JOIN eg_video_courses AS VC ON VC.ID = PT.video_course_id
                                    WHERE PT.video_course_id = ANY($1::INT[]);
                                    ''' % client_id
                                courses_purchased_by_user = await connection.fetchval(q, client_video_course_ids)
                                if courses_purchased_by_user:
                                    for index, name in enumerate(courses_purchased_by_user):
                                        video_course_names += "%s. %s\n" % (index + 1, name)
                                if video_course_names :
                                    return self.write_api_response("", False, "The following courses \n%s cannot be deleted because they have been purchased by users." % (video_course_names))
                                # Get video ids owned by client in duplicated
                                q = '''
                                    SELECT ARRAY_AGG(CVM.course_id) AS course_ids, CVM.video_id, DV.dropbox_video_path, DV.dropbox_video_thumbnail_path, DV.linked_live_class_schedule_id, DV.multi_quality_data
                                        FROM eg_video_course_and_video_mapping AS CVM
                                        INNER JOIN eg_video_courses_dropbox_videos AS DV ON DV.ID = CVM.video_id
                                        WHERE video_id IN ( 
                                            SELECT CVM.video_id
                                            FROM eg_video_course_and_video_mapping AS CVM
                                            INNER JOIN eg_video_courses_dropbox_videos AS DV ON CVM.video_id = DV.ID
                                            WHERE DV.origin_wl_id = $1 AND CVM.course_id = ANY($2::INT[])
                                        )                                   
                                        GROUP BY (CVM.video_id, DV.dropbox_video_path, DV.dropbox_video_thumbnail_path, DV.linked_live_class_schedule_id, DV.multi_quality_data);
                                    '''
                                db_result_course_ids_against_owned_video_id = await connection.fetch(q, client_id, client_video_course_ids)
                                owned_video_ids_to_delete = list()
                                if db_result_course_ids_against_owned_video_id:
                                    for row in db_result_course_ids_against_owned_video_id:
                                        # check if all course ids exists in the client_video_course_ids
                                        if all(cid in client_video_course_ids for cid in row['course_ids']):
                                            owned_video_ids_to_delete.append({'video_id' : row['video_id'], 'dropbox_video_path' : row['dropbox_video_path'], 'dropbox_video_thumbnail_path' : row['dropbox_video_thumbnail_path'], 'linked_live_class_schedule_id' : row['linked_live_class_schedule_id'], 'multi_quality_data' : row['multi_quality_data']})
                                    if owned_video_ids_to_delete:
                                        q = '''
                                            SELECT meta_value
                                            FROM eg_general_configurations_data
                                            WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                                            '''
                                        dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
                                        if dropbox_move_data_from_temp_to_live_video_folder_access_token is None:
                                            return self.write_api_response("", False, "Dropbox configuration not set")
                                # Delete video courses data from mapping
                                q = '''
                                    DELETE FROM eg_video_course_and_video_mapping 
                                    WHERE course_id = ANY($1::INT[]);
                                    '''
                                await connection.execute(q, client_video_course_ids)
                                # Deleting videos from analytics table
                                q = '''
                                    DELETE FROM eg_dropbox_video_play_analytics 
                                    WHERE video_id = ANY($1::INT[]) AND origin_wl_id = $2;
                                    '''
                                await connection.execute(q, edugorilla_video_ids, client_id)
                                # Finally delete the course entry from main table
                                q = '''
                                    DELETE FROM eg_video_courses 
                                    WHERE ID = ANY($1::INT[]);
                                    '''
                                await connection.execute(q, client_video_course_ids)
                                for course_image in client_course_logo:
                                    course_image = course_image.lstrip("/")
                                    if os.path.exists(course_image):
                                        os.remove(course_image)
                                if owned_video_ids_to_delete:
                                    db_result_dropdox_videos_file_info = list(filter(lambda db_row: db_row['linked_live_class_schedule_id'] is None, owned_video_ids_to_delete))
                                    if len(db_result_dropdox_videos_file_info):
                                        dropbox_files_to_delete, dropbox_path_config = set(), await getDropboxAppsBasePaths(self.settings['pool'])
                                        for db_row in db_result_dropdox_videos_file_info:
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
                                                return self.write_api_response("", False, "Error deleting video files from Dropbox: %s" % resp_json.get("error", {}).get(".tag", "Unknown error"))
                                            
                                        if resp.status == 200:
                                            video_ids_to_delete = [item['video_id'] for item in owned_video_ids_to_delete]
                                            q = '''
                                                DELETE FROM eg_video_courses_dropbox_videos
                                                WHERE ID = ANY($1::INT[]);
                                                '''
                                            db_result_dropdox_videos_file_info = await connection.fetch(q, video_ids_to_delete)
                                    
                    else:
                        new_added_courses = new_video_course_ids
                            
                    # Get added video course ids
                    if new_added_courses:
                        await duplicateEdugorillaVideoCourse(connection, client_id, new_added_courses)

                    # Update list of duplicate video courses in client key value
                    q = '''
                        UPDATE eg_whitelabel_client_features
                        SET meta_value = $1
                        WHERE client_id = $2 AND meta_key = $3;
                        '''
                    await connection.execute(q, updated_video_course_ids if new_video_course_ids else "", client_id, 'ft_allow_video_course')
            return self.write_api_response(1)
        
        elif action == 'update_e_library_data_for_duplicate':
            updated_e_library_ids = self.get_body_argument('duplicate_course_ids')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT meta_value
                        FROM eg_whitelabel_client_features
                        WHERE client_id = $1 AND meta_key = $2;
                        '''
                    old_e_library_ids = await connection.fetchval(q, client_id, 'ft_allow_e_library')
                    new_e_library_ids = set(escape.json_decode(updated_e_library_ids))
                    new_added_courses = {}
                    if old_e_library_ids:
                        # Make to the list of ids in set for better comparision
                        old_e_library_ids = set(escape.json_decode(old_e_library_ids))
                        new_added_courses = new_e_library_ids - old_e_library_ids
                        # Get removed e-library ids
                        delete_course_ids = old_e_library_ids - new_e_library_ids
                        if delete_course_ids:
                            q = '''
                                SELECT ID, course_logo_mobile, course_logo_desktop, date_created, l2_id
                                FROM eg_ebook_courses
                                WHERE date_created IN (
                                    SELECT date_created
                                    FROM eg_ebook_courses
                                    GROUP BY date_created
                                    HAVING COUNT(1) > 1
                                ) AND origin_wl_id = $1 AND ID = ANY($2::INT[])
                                GROUP BY ID;
                                '''
                            db_result_original_priviledge_client_courses_having_duplication = await connection.fetch(q, self.settings['whitelabel_priviledge_client_id'], delete_course_ids)
                            client_e_library_ids, client_course_logo, edugorilla_ebook_ids = set(), set(), set()
                            for duplicated_course in db_result_original_priviledge_client_courses_having_duplication:
                                # We have intentionally done a check on "l2_id" to prevent probability of 2 different cousrses having same date
                                q = '''
                                    SELECT EC.ID, EC.course_logo_desktop, EC.course_logo_mobile, ARRAY_AGG(EVM.ebook_id) AS ebook_ids
                                    FROM eg_ebook_courses AS EC
                                    INNER JOIN eg_ebook_course_and_ebook_mapping AS EVM ON EVM.course_id = EC.ID
                                    WHERE EC.date_created = $1 AND EC.l2_id = $2 AND EC.origin_wl_id = $3
                                    GROUP BY EC.ID;
                                    '''
                                db_result_duplicated_courses = await connection.fetchrow(q, duplicated_course['date_created'], duplicated_course['l2_id'], client_id)
                                if db_result_duplicated_courses:
                                    client_e_library_ids.add(db_result_duplicated_courses['id'])
                                    if db_result_duplicated_courses['course_logo_desktop']:
                                        client_course_logo.add(db_result_duplicated_courses['course_logo_desktop'])
                                    client_course_logo.add(db_result_duplicated_courses['course_logo_mobile'])
                                    edugorilla_ebook_ids.update(db_result_duplicated_courses['ebook_ids'])
                            if client_e_library_ids:
                                e_library_names = ""
                                q = '''
                                    SELECT ARRAY_AGG(DISTINCT EC.course_name)
                                    FROM eg_%s_payment_temp_session AS EPTS
                                    INNER JOIN eg_ebook_courses AS EC ON EC.ID = EPTS.ebook_course_id
                                    WHERE EPTS.ebook_course_id = ANY($1::INT[]);
                                    ''' % client_id
                                recent_courses_purchased_by_user = await connection.fetchval(q, client_e_library_ids)
                                if recent_courses_purchased_by_user:
                                    for index, name in enumerate(recent_courses_purchased_by_user):
                                        e_library_names += "%s. %s\n" % (index + 1, name)
                                q = '''
                                    SELECT ARRAY_AGG(DISTINCT EC.course_name)
                                    FROM eg_%s_payment_transactions AS PT
                                    INNER JOIN eg_ebook_courses AS EC ON EC.ID = PT.ebook_course_id
                                    WHERE PT.ebook_course_id = ANY($1::INT[]);
                                    ''' % client_id
                                courses_purchased_by_user = await connection.fetchval(q, client_e_library_ids)
                                if courses_purchased_by_user:
                                    for index, name in enumerate(courses_purchased_by_user):
                                        e_library_names += "%s. %s\n" % (index + 1, name)
                                if e_library_names:
                                    return self.write_api_response("", False, "The following courses \n%s cannot be deleted because they have been purchased by users." % (e_library_names))
                                # Delete E-Library data from mapping
                                q = '''
                                    DELETE FROM eg_ebook_course_and_ebook_mapping 
                                    WHERE course_id = ANY($1::INT[]);
                                    '''
                                await connection.execute(q, client_e_library_ids)
                                # Deleting ebook from 'eg_dropbox_ebook_analytics' table
                                q = "DELETE FROM eg_dropbox_ebook_analytics WHERE ebook_id = ANY($1::INT[]) AND origin_wl_id = $2;"
                                await connection.execute(q, edugorilla_ebook_ids, client_id)
                                # Finally delete the course entry from main table
                                q = '''
                                    DELETE FROM eg_ebook_courses 
                                    WHERE ID = ANY($1::INT[]);
                                    '''
                                await connection.execute(q, client_e_library_ids)
                                for course_image in client_course_logo:
                                    course_image = course_image.lstrip("/")
                                    if os.path.exists(course_image):
                                        os.remove(course_image)
                    else:
                        new_added_courses = new_e_library_ids
                            
                    # Get added e_library ids
                    if new_added_courses:
                        q = '''
                            SELECT *
                            FROM eg_ebook_courses
                            WHERE origin_wl_id = $1 AND id = ANY($2::INT[]) AND date_created NOT IN (
                                SELECT date_created
                                FROM eg_ebook_courses WHERE origin_wl_id = $3
                            )
                            ORDER BY ID;
                            '''
                        db_result_new_courses = await connection.fetch(q, self.settings['whitelabel_priviledge_client_id'], new_added_courses, client_id)
                        for db_course in db_result_new_courses:
                            new_course_logo_desktop = duplicateCourseBannerImage(client_id, db_course['course_logo_desktop']) if db_course['course_logo_desktop'] else None
                            new_course_logo_mobile = duplicateCourseBannerImage(client_id, db_course['course_logo_mobile'])
                            
                            q = '''
                                SELECT meta_value
                                FROM eg_whitelabel_client_features
                                WHERE meta_key = $1 AND client_id = $2;
                                '''
                            currency_id = await connection.fetchval(q, 'ft_allow_international_currency', client_id)
                            orignal_price, current_price = float(db_course['orig_price']), float(db_course['curr_price'])

                            # Add course in "eg_ebook_courses"
                            q = '''
                                INSERT INTO eg_ebook_courses(origin_wl_id, user_id, l2_id, course_name, course_logo_desktop, course_logo_mobile, orig_price, curr_price, active, date_created)
                                VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                                RETURNING ID;
                                '''
                
                            if currency_id:
                                orignal_price /= (await getCurrencyDetailsByCurrencyId(connection, currency_id))['exchange_rate']
                                current_price /= (await getCurrencyDetailsByCurrencyId(connection, currency_id))['exchange_rate']

                            # Passing user ID as 1 for default.
                            new_course_id = await connection.fetchval(q, client_id, 1, db_course['l2_id'], db_course['course_name'], new_course_logo_desktop, new_course_logo_mobile, orignal_price, current_price, True, db_course['date_created'])
                            # Add ebook mapping in "eg_ebook_course_and_ebook_mapping"
                            q = "SELECT ebook_id, is_free FROM eg_ebook_course_and_ebook_mapping WHERE course_id = $1 ORDER BY ID;"
                            db_result_ebook_mapping = await connection.fetch(q, db_course['id'])
                            q = '''
                                INSERT INTO eg_ebook_course_and_ebook_mapping(course_id, ebook_id, is_free)
                                VALUES($1, $2, $3)
                                '''
                            await connection.executemany(q, [[new_course_id, row['ebook_id'], row['is_free']] for row in db_result_ebook_mapping])
                            # Mark the ebooks in "eg_ebook_courses_dropbox_ebooks" to be shareable on other domains
                            q = "UPDATE eg_ebook_courses_dropbox_ebooks SET share_with_other_domains = TRUE WHERE ID = ANY($1::INT[]);"
                            await connection.execute(q, [row['ebook_id'] for row in db_result_ebook_mapping])

                    # Update list of duplicate E-Library in client key value
                    q = '''
                        UPDATE eg_whitelabel_client_features
                        SET meta_value = $1
                        WHERE client_id = $2 AND meta_key = $3;
                        '''
                    await connection.execute(q, updated_e_library_ids if new_e_library_ids else "", client_id, 'ft_allow_e_library')
            return self.write_api_response(1)

class PostSalesAutomation(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        action = self.get_argument('action')
        async with self.settings['pool'].acquire() as connection:
            q = 'SELECT key_name, key_value FROM eg_cached_data_per_portal WHERE origin_wl_id = $1 AND key_name = ANY($2::TEXT[]);'
            result = await connection.fetch(q, 1, ['leadsquared_access_key', 'leadsquared_secret_key'])

        leadsqured_keys = dict()
        for res in result :
            leadsqured_keys[res['key_name']] = res['key_value']

        if action == 'get_lead_details':
            def getLeadSquaredManagerEmails(leadsquared_user_hierarchy_flattened_file_path, user_email):
                leadsquared_user_hierarchy_flattened = None
                with open(leadsquared_user_hierarchy_flattened_file_path, 'r', encoding='utf-8') as f:
                    leadsquared_user_hierarchy_flattened = escape.json_decode((f.read()))

                curr_email, manager_emails = user_email, []
                while curr_email is not None:
                    curr_email = leadsquared_user_hierarchy_flattened.get(curr_email)
                    if curr_email is not None:
                        manager_emails.append(curr_email)
                return manager_emails

            leadsquared_user_hierarchy_flattened_file_path = "util/generate/leadsquared_user_hierarchy_flattened.json"
            if not os.path.exists(leadsquared_user_hierarchy_flattened_file_path):
                return self.write_api_response("", False, "LeadSquared hierarchy file missing. Kindly create it first.")

            customer_id = int(self.get_argument('customer_id'))
            url = "https://api-in21.leadsquared.com/v2/LeadManagement.svc/Leads.Get?accessKey=%s&secretKey=%s" % (leadsqured_keys['leadsquared_access_key'], leadsqured_keys['leadsquared_secret_key'])
            headers = {
                "Content-Type": "application/json"
            }
            data = {
                "Parameter": {
                    "LookupName": "ProspectAutoId",
                    "LookupValue": customer_id,
                    "SqlOperator": "="
                },
                "Columns": {
                    "Include_CSV": "ProspectAutoId, ProspectID, FirstName, Mobile, EmailAddress, OwnerIdEmailAddress"
                }
            }
            async with aiohttp.ClientSession() as session:
                resp = await session.post(url, headers=headers, data=escape.json_encode(data))
                status_code = resp.status
                resp_json = await resp.json()

            if status_code != 200:
                # Error handling documentation reference: https://apidocs.leadsquared.com/error-handling/
                return self.write_api_response("", False, resp_json['ExceptionMessage'])

            if not resp_json:
                return self.write_api_response("", False, "No data found against the Customer ID")

            if not resp_json[0]["EmailAddress"]:
                return self.write_api_response("", False, "Email Address is missing for the given Customer ID. Please contact Manager to update the same on LeadSquared.")

            async with self.settings['pool'].acquire() as connection:
                # Allowing opening the lead by the owner only
                q = "SELECT user_email FROM eg_global_users WHERE ID = $1;"
                user_email = (await connection.fetchval(q, self.current_user)).lower()
                owner_email = resp_json[0]['OwnerIdEmailAddress'].lower()

                authorized_user_emails = [
                    owner_email,
                    *getLeadSquaredManagerEmails(leadsquared_user_hierarchy_flattened_file_path, owner_email)
                ]
                super_user_ids = (
                    1,  # Shashwat Vikram
                    5   # Rohit Manglik
                )
                if user_email not in authorized_user_emails and self.current_user not in super_user_ids and self.access_level != 3:
                    return self.write_api_response("", False, "You are not authorized to open this Customer ID")

                q = '''
                    SELECT CPS.ID, CPS.total_deal_amount::FLOAT, CPS.date_created::TEXT, 
                        (ARRAY_AGG(CPS.deal_data))[1] AS deal_data,
                        (ARRAY_AGG(CPS.due_date_validity))[1] AS due_date_validity,
                        ARRAY_AGG(
                            (
                                GU.user_name,
                                CPST.payment_mode,
                                CPST.is_paid,
                                CPST.gateway_id,
                                CPST.amount_received::FLOAT,
                                CPST.date_created::TEXT,
                                CPST.payment_received_date::TEXT,
                                CASE WHEN CPST.is_paid IS NULL THEN CPST.all_payment_mode_details ELSE NULL END,
                                CPST.txn_id
                            ) ORDER BY CPST.ID
                        ) AS payment_history
                    FROM eg_client_deals_for_post_sales AS CPS
                    INNER JOIN eg_client_post_sales_transactions AS CPST ON CPST.client_deal_id = CPS.ID
                    INNER JOIN eg_global_users AS GU ON GU.ID = CPST.global_user_raised_by
                    WHERE CPS.lead_squared_id = $1
                    GROUP BY CPS.ID, CPS.total_deal_amount
                    ORDER BY CPS.ID;
                    '''
                db_result_client_details = await connection.fetch(q, customer_id)

                q = '''
                    SELECT WLC.ID, WLCF.meta_value, WLC.fqdn
                    FROM eg_whitelabel_clients AS WLC
                    LEFT JOIN eg_whitelabel_client_features AS WLCF ON WLC.ID = WLCF.client_id AND WLCF.meta_key = 'ft_allow_live_classes'
                    WHERE WLC.lead_squared_customer_id = $1;
                    '''
                db_result_client_data = await connection.fetchrow(q, customer_id)

            payment_history = (
                [
                    [
                        _["id"],
                        _["total_deal_amount"],
                        _["deal_data"],
                        _["payment_history"],
                        _["date_created"],
                        _["due_date_validity"],
                    ]
                    for _ in db_result_client_details
                ]
                if db_result_client_details
                else []
            )

            if db_result_client_data:
                resp_json[0]['origin_wl_id'] = db_result_client_data['id']
                resp_json[0]['ClientFQDN'] = db_result_client_data['fqdn']
                if db_result_client_data['meta_value']:
                    resp_json[0]['live_class_license_count'] = db_result_client_data['meta_value']

            response_ds = {
                'lead_details': resp_json[0],
                'payment_history': payment_history
            }
            return self.write_api_response(response_ds)

    async def post(self):
        async def getRazorPayCredentialsForPSA():
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key IN ('razor_pay_credentials_psa_key', 'razor_pay_credentials_psa_secret');
                    '''
                db_result_razorpay_credentials = await connection.fetch(q)

            if not db_result_razorpay_credentials:
                return
            return {row['meta_key']: row['meta_value'] for row in db_result_razorpay_credentials}

        async def createRazorPayPaymentLink(txn_id, amount_to_recieve, name, mobile, email, days_to_expiry):
            razor_pay_credentials_psa = await getRazorPayCredentialsForPSA()
            headers = {'Content-type': 'application/json'}
            create_payment_link_url = "https://%s:%s@%s/v1/payment_links" % (
                razor_pay_credentials_psa["razor_pay_credentials_psa_key"],
                razor_pay_credentials_psa["razor_pay_credentials_psa_secret"],
                os.getenv("RAZORPAY_API_DOMAIN"),
            )
            # https://razorpay.com/docs/api/payments/payment-links/create-standard/
            # As we have checked with API response and documentation of razorpay, expire_by should be minimum 15 min.
            # Expiry time: days_to_expiry days from now
            data = {
                'amount': amount_to_recieve * 100,
                'currency': 'INR',
                'customer': {
                    'name': name,
                    'contact': mobile.replace('-', ''),
                    'email': email
                },
                'notify': {
                    'sms': False,
                    'email': False,
                },
                'reminder_enable': False,
                'notes': {
                    'txn_id': txn_id
                },
                'expire_by': int(
                    (datetime.now() + timedelta(days=int(days_to_expiry))).timestamp()
                ),
            }
            async with aiohttp.ClientSession() as session:
                res = await session.post(
                    create_payment_link_url, data=escape.json_encode(data), headers=headers
                )
                if res:
                    response_data = await res.json()
                    return {
                        'gateway_id': response_data['id'],
                        'short_url': response_data['short_url'],
                        'days_to_link_expiry': days_to_expiry,
                    }

        def getFlattenedJSON(get_all_under_ids=None):
            # Flatten the JSON to get the product details in a single level
            def recursivelyFlatten(flattened_json, obj):
                for key, value in obj.items():
                    flattened_json[key] = value
                    if 'descendant' in value:
                        recursivelyFlatten(flattened_json, value['descendant'])

            flattened_json, post_sales_products = {}, None
            # Post Sales Automation products details
            with open('static/json/post_sales_products.json', 'r', encoding='utf-8') as file:
                post_sales_products = escape.json_decode(file.read())
            if get_all_under_ids is not None:
                post_sales_products = {
                    key: value
                    for key, value in post_sales_products.items()
                    if key in get_all_under_ids
                }

            recursivelyFlatten(flattened_json, post_sales_products)
            return flattened_json

        ######################################### Get flattened JSON of PSA products ###############################################
        
        # Create a flattened JSON of the products
        post_sales_products_json_flattended_path = 'util/generate/post_sales_products_json_flattended.json'
        if not os.path.exists(post_sales_products_json_flattended_path):
            with open(post_sales_products_json_flattended_path, 'w', encoding='utf-8') as file:
                file.write(escape.json_encode(getFlattenedJSON()))

        # Read the flattened JSON of the products
        with open(post_sales_products_json_flattended_path, 'r', encoding='utf-8') as file:
            post_sales_products_json_flattended = escape.json_decode(file.read())

        ############################################################################################################################

        ######################################### Get categorization of PSA products ################################################

        post_sales_products_categorization_json = ("util/generate/post_sales_products_categorization.json")
        if not os.path.exists(post_sales_products_categorization_json):
            # Create distribution of post sales products into 3 categories - website, app, notes
            notes_prod_ids = [
                "42",  # Study Notes (Content)
                "46",  # Questions (Content)
                "43",  # SSC Combo
                "44",  # Bank Combo
                "45",  # NDA Combo
            ]
            notes_prod_ids.extend(getFlattenedJSON(notes_prod_ids).keys())

            app_prod_ids = [
                "Android",  # Android Application
                "8"         # iOS Application
            ]

            website_prod_ids = [
                "Website",  # Website
            ]
            for prod_id in post_sales_products_json_flattended.keys():
                if prod_id not in notes_prod_ids and prod_id not in app_prod_ids:
                    website_prod_ids.append(prod_id)

            final_json = {
                # These keys have a very strict significance (they are substring of the column names in the table "eg_client_deals_for_post_sales") and thus be very cagey while changing them.
                "notes": notes_prod_ids,
                "app": app_prod_ids,
                "website": website_prod_ids,
            }

            with open(post_sales_products_categorization_json, "w", encoding="utf-8") as file:
                file.write(escape.json_encode(final_json))

        with open(post_sales_products_categorization_json, "r", encoding="utf-8") as file:
            post_sales_products_categorization = escape.json_decode(file.read())

        ############################################################################################################################
        
        action = self.get_body_argument('action')
        customer_id = int(self.get_body_argument('customer_id'))

        if action == 'init_payment':
            resend_last_mail = self.get_body_argument("resend_last_mail", False) == "true"
            is_last_link_expired = self.get_body_argument("is_last_link_expired", False) == "true"
            client_deal_id = self.get_body_argument('client_deal_id', None)
            name = self.get_body_argument('customer_name')
            mobile = self.get_body_argument('customer_mobile')
            email = self.get_body_argument('customer_email')
            customer_deal_owner_email = self.get_body_argument('customer_deal_owner_email')
            days_to_expiry = self.get_body_argument("days_to_expiry")
            txn_cur_amount_to_recieve = float(self.get_body_argument("amount_to_recieve", 0))
            
            txn_cur_total_gst = 0
            txn_cur_gst_exclusive_amount = 0
            all_payment_mode_details = None
            txnid = 'EG_%s%s' % (uuid4().hex[:9], str(random.randint(0, 1000)))                  # Local reference order id generated from random token

            async with self.settings['pool'].acquire() as connection:
                if resend_last_mail:
                    if not is_last_link_expired:
                        q = '''
                            SELECT amount_received, all_payment_mode_details
                            FROM eg_client_post_sales_transactions
                            WHERE client_deal_id = $1
                            ORDER BY date_created DESC
                            LIMIT 1;
                            '''
                        db_result_last_transaction_details = await connection.fetchrow(q, int(client_deal_id))
                        if db_result_last_transaction_details:
                            txn_cur_amount_to_recieve = float(db_result_last_transaction_details["amount_received"])
                            all_payment_mode_details = escape.json_decode(db_result_last_transaction_details["all_payment_mode_details"])
                    else:
                        q = '''
                            SELECT amount_received
                            FROM eg_client_post_sales_transactions
                            WHERE client_deal_id = $1
                            ORDER BY date_created DESC
                            LIMIT 1;
                            '''
                        txn_cur_amount_to_recieve = float(await connection.fetchval(q, int(client_deal_id)))

                        # Generate the new payment links
                        all_payment_mode_details = {
                            "razor": await createRazorPayPaymentLink(
                                txnid,
                                txn_cur_amount_to_recieve,
                                name,
                                mobile,
                                email,
                                days_to_expiry,
                            )
                        }

                        async with connection.transaction():
                            q = '''
                                UPDATE eg_client_post_sales_transactions
                                SET all_payment_mode_details = $1, date_created = NOW() AT TIME ZONE 'UTC'
                                WHERE client_deal_id = $2
                                '''
                            await connection.execute(q, escape.json_encode(all_payment_mode_details), int(client_deal_id))
                else:
                    async with connection.transaction():
                        if client_deal_id is None:
                            deal_data = self.get_body_argument('deal_data')
                            deal_total_amount, deal_total_gst, deal_gst_exclusive_amount = float(self.get_body_argument('total_deal_amount')), float(self.get_body_argument('total_gst')), float(self.get_body_argument('gst_exclusive_amount'))

                            deal_data_json = escape.json_decode(deal_data)
                            optional_q      = ['lead_squared_id', 'deal_data', 'total_deal_amount', 'due_date_validity', 'total_gst', 'gst_exclusive_amount']
                            optional_q_vals = [customer_id, deal_data, deal_total_amount, 21, deal_total_gst, deal_gst_exclusive_amount]

                            # Update query for marking columns as False if products under those categories have been sold
                            if any(prod_id_or_name in post_sales_products_categorization['notes'] for prod_id_or_name in deal_data_json['sold_products']):
                                optional_q.append('is_notes_delivered')
                                optional_q_vals.append(False)
                            if any(prod_id_or_name in post_sales_products_categorization['app'] for prod_id_or_name in deal_data_json['sold_products']):
                                optional_q.append('is_app_delivered')
                                optional_q_vals.append(False)
                            if any(prod_id_or_name in post_sales_products_categorization['website'] for prod_id_or_name in deal_data_json['sold_products']):
                                optional_q.append('is_website_delivered')
                                optional_q_vals.append(False)

                            q = '''
                                INSERT INTO eg_client_deals_for_post_sales (%s)
                                VALUES(%s)
                                RETURNING ID;
                                ''' % (', '.join(optional_q), ', '.join(['$%s' % i for i in range(1, len(optional_q_vals) + 1)]))
                            client_deal_id = await connection.fetchval(q, *optional_q_vals)
                        else:
                            # Get the deal data if the client deal ID is provided
                            q = '''
                                SELECT deal_data
                                FROM eg_client_deals_for_post_sales
                                WHERE ID = $1;
                                '''
                            deal_data = await connection.fetchval(q, int(client_deal_id))

                        # Get the products with GST not applicable
                        prods_with_gst_not_applicable = {prod_id: prod_details for prod_id, prod_details in post_sales_products_json_flattended.items() if prod_details.get('gst_not_applicable', False)}
                        deal_data_json = escape.json_decode(deal_data)

                        # Calculate the BDA sales amount
                        bda_sales_amount = 0
                        books_sold = any(prod_id in prods_with_gst_not_applicable for prod_id in deal_data_json['sold_products'])

                        if books_sold:
                            # Books are sold. So, don't cut GST from the total amount
                            for prod_id, prod_details in deal_data_json['sold_products'].items():
                                if prod_id in prods_with_gst_not_applicable:
                                    mf_cost = prods_with_gst_not_applicable[prod_id]['min_price'] - prods_with_gst_not_applicable[prod_id]['bda_sale_amount_at_min_price']
                                    bda_sales_amount += prod_details['price'] - mf_cost * prod_details['units']
                            txn_cur_total_gst = 0
                            txn_cur_gst_exclusive_amount = txn_cur_amount_to_recieve
                        else:
                            # Cut GST from the total amount
                            txn_cur_gst_exclusive_amount = txn_cur_amount_to_recieve / 1.18
                            txn_cur_total_gst = txn_cur_amount_to_recieve - txn_cur_gst_exclusive_amount
                            bda_sales_amount = txn_cur_gst_exclusive_amount

                        bda_sales_amount = round(bda_sales_amount, 2)

                        all_payment_mode_details = {
                            "razor": await createRazorPayPaymentLink(
                                txnid,
                                txn_cur_amount_to_recieve,
                                name,
                                mobile,
                                email,
                                days_to_expiry,
                            )
                        }

                        q = '''
                            INSERT INTO eg_client_post_sales_transactions (client_deal_id, global_user_raised_by, name, email_id, mobile, txn_id, amount_received, all_payment_mode_details, total_gst, gst_exclusive_amount, bda_sales_amount)
                            VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);
                            '''
                        await connection.execute(q, int(client_deal_id), self.current_user, name, email, mobile, txnid, txn_cur_amount_to_recieve, escape.json_encode(all_payment_mode_details), txn_cur_total_gst, txn_cur_gst_exclusive_amount, bda_sales_amount)

                q = '''
                    SELECT deal_data, gst_exclusive_amount, total_gst, total_deal_amount
                    FROM eg_client_deals_for_post_sales
                    WHERE ID = $1;
                    '''
                db_result_deal_data = await connection.fetchrow(q, int(client_deal_id))

                q = '''
                    SELECT COALESCE(
                        (
                            SELECT SUM(amount_received)
                            FROM eg_client_post_sales_transactions
                            WHERE is_paid IS NOT NULL AND client_deal_id = $1
                            GROUP BY client_deal_id
                        ),
                    0) AS total_paid_amount;
                    '''
                total_paid_amount = await connection.fetchval(q, int(client_deal_id))
            deal_details = escape.json_decode(db_result_deal_data['deal_data'])

            # Generate table for the items sold in the deal to send in the email
            html = ''
            if 'selected_plan_name' in deal_details:
                # If the deal is for a Gibbon plan being sold
                html += '''
                    <tr>
                        <td style="text-align:center;border:1px solid black;">
                            <b>Gibbon (Plan: %s)</b>
                        </td>
                        <td style="text-align:center;border:1px solid black;">
                            ₹%s
                        </td>
                    </tr>
                    ''' % (deal_details['selected_plan_name'], "{:,}".format(deal_details['selected_plan_actual_price']))

            for prod_id_or_name, prod_details in deal_details['sold_products'].items():
                # Get the product name
                prod_name = prod_id_or_name
                if prod_id_or_name == 'gibboncombo':
                    prod_name = 'Combo Price - Essential Addons'
                elif prod_id_or_name in post_sales_products_json_flattended:
                    prod_name = post_sales_products_json_flattended[prod_id_or_name]['name']

                # Add all the products being sold in the deal
                html += '''
                    <tr>
                        <td style="text-align:center;border:1px solid black;">
                            <b>%s %s</b>
                        </td>
                        <td style="text-align:center;border:1px solid black;">
                            ₹%s
                        </td>
                    </tr>
                    ''' % (prod_name, 'X %s' % prod_details['units'] if 'units' in prod_details else '', "{:,}".format(prod_details['price']))
            
            # Add the headers to the table
            outer_html = '''
                <div style="max-height:800px;overflow-y:auto;">
                    <table style="border-collapse:collapse;width:100%%;">
                        <thead>
                            <tr style="vertical-align: middle;">
                                <th style="text-align:center;border:1px solid black;">Product Name</th>
                                <th style="text-align:center;border:1px solid black;">Deal Amount (excluding GST)</th>
                            </tr>
                        </thead>
                        <tbody>
                            %s
                        </tbody>
                    </table>
                </div>
                ''' % html

            pay_info = '''
                <table style="border-collapse:collapse;width:100%%;">
                    <tbody>
                        <tr>
                            <td style="text-align:center;border:1px solid black;">
                                <b>Sub Total</b>
                            </td>
                            <td style="text-align:center;border:1px solid black;">₹%s</td>
                        </tr>
                        <tr>
                            <td style="text-align:center;border:1px solid black;">
                                <b>GST (18%%)</b>
                            </td>
                            <td style="text-align:center;border:1px solid black;">₹%s</td>
                        </tr>
                        <tr>
                            <td style="text-align:center;border:1px solid black;">
                                <b>Total Deal Payable Amount</b>
                            </td>
                            <td style="text-align:center;border:1px solid black;">₹%s</td>
                        </tr>
                        <tr>
                            <td style="text-align:center;border:1px solid black;">
                                <b>Total Paid Amount</b>
                            </td>
                            <td style="text-align:center;border:1px solid black;">₹%s</td>
                        </tr>
                        <tr>
                            <td style="text-align:center;border:1px solid black;">
                                <b>Total Unpaid Amount</b>
                            </td>
                            <td style="text-align:center;border:1px solid black;">₹%s</td>
                        </tr>
                    </tbody>
                </table>
            ''' % ("{:,}".format(db_result_deal_data['gst_exclusive_amount']),
                   "{:,}".format(db_result_deal_data['total_gst']),
                   "{:,}".format(db_result_deal_data['total_deal_amount']),
                   "{:,}".format(total_paid_amount),
                   "{:,}".format(db_result_deal_data['total_deal_amount'] - total_paid_amount)
                )

            email_body = """
                <p>Dear %s,<br/><br/></p>
                <p>We hope you are doing well.<br/><br/></p>
                <p>We're delighted to have you here! Kindly complete your transaction by making the payment. Current payable amount: ₹%s<br/><br/></p>
                <p>
                    <strong>Products Purchased:</strong>
                    %s
                </p>
                <br/>
                <p>
                    <strong>Deal Amount Distribution:</strong>
                    %s
                </p>
                <br/>
                <p>
                    For a smoother payment experience and added convenience, we are pleased to 
                    offer you multiple payment options through our secure online payment system 
                    ensuring fast processing. Simply click on the payment link below to easily 
                    complete your transaction.
                </p>
                <br/>
                <b>Payment Link:</b> %s
                <br/><br/>
                <p>For any questions, feel free to reach out to our customer support team at Customer Support Number: <a href="tel:+0522-3514751">0522-3514751</a> or WhatsApp Number: <a href="https://wa.me/+916393209453">+91-6393209453</a>, or via email at <a href="mailto:support@edugorilla.com" target="_blank">support@edugorilla.com</a><br/><br/></p>
                <p>Thanks for being part of our community.<br/><br/></p>
                """ % (
                name,
                "{:,}".format(txn_cur_amount_to_recieve),
                outer_html,
                pay_info,
                all_payment_mode_details["razor"]["short_url"],
            )

            ################### Send email to the customer, deal owner and reporting manager ###################

            cc_user_emails = [customer_deal_owner_email]

            leadsquared_user_hierarchy_flattened_file_path = "util/generate/leadsquared_user_hierarchy_flattened.json"
            with open(leadsquared_user_hierarchy_flattened_file_path, "r", encoding="utf-8") as f:
                leadsquared_user_hierarchy_flattened = escape.json_decode((f.read()))

            reporting_manager_email = leadsquared_user_hierarchy_flattened.get(customer_deal_owner_email)
            if reporting_manager_email:
                cc_user_emails.append(reporting_manager_email)

            email_ds = {
                'generic_mail_subject': 'EduGorilla requests payment of ₹%s' % "{:,}".format(txn_cur_amount_to_recieve),
                'generic_mail_body': email_body,
                'user_email': email,
                'user_name': name,
                'cc_user_emails' : cc_user_emails,
                'company_logo_header_url' : '%s%s' % (self.settings['whitelabel_clientlist'][self.request.host]['fqdn'], self.settings['whitelabel_clientlist'][self.request.host]['logo_header'])
            }
            await sendMailNotification(self.settings['pool'], self.settings['whitelabel_priviledge_client_id'], "GENERIC_MAIL", "USER", email_ds)

            #####################################################################################################

            return self.write_api_response(all_payment_mode_details)

        elif action == 'update_product_stat':
            deal_id = int(self.get_body_argument('deal_id'))
            incoming_prod_id = self.get_body_argument('prod_id')
            sub_action = self.get_body_argument('sub_action')

            async with self.settings['pool'].acquire() as connection:
                # Get deal data from the database
                q = '''
                    SELECT deal_data
                    FROM eg_client_deals_for_post_sales
                    WHERE ID = $1;
                    '''
                deal_data = await connection.fetchval(q, deal_id)
                deal_data = escape.json_decode(deal_data)

            cols_to_mark = {}
            if sub_action == 'update_remarks':
                # Update remarks for the product
                remarks = self.get_body_argument('remarks')
                deal_data['sold_products'][incoming_prod_id]['remarks'] = remarks
            
            elif sub_action == 'mark_as_delivered':
                if incoming_prod_id == "T+2":
                    # Check if all amount has been received under the current deal
                    async with self.settings["pool"].acquire() as connection:
                        q = """
                            SELECT SUM(PST.amount_received) = PSD.total_deal_amount AS all_paid
                            FROM eg_client_deals_for_post_sales AS PSD
                            INNER JOIN eg_client_post_sales_transactions AS PST ON PST.client_deal_id = PSD.ID 
                            WHERE PSD.ID = $1 AND PST.is_paid
                            GROUP BY PSD.ID;
                            """
                        all_paid = await connection.fetchval(q, deal_id)

                        q = """
                            SELECT COUNT(1)
                            FROM eg_affiliate_client_revenue_relationship AS ACRR
                            INNER JOIN eg_whitelabel_clients AS WLC ON WLC.ID = ACRR.origin_wl_id
                            WHERE ACRR.currently_active AND WLC.lead_squared_customer_id = $1;
                            """
                        revenue_relationship_active = await connection.fetchval(q, customer_id)

                    if not all_paid:
                        return self.write_api_response("", False, "All amount has not been received yet. Thus, cannot mark the T+2 product as delivered.")

                    if not revenue_relationship_active:
                        return self.write_api_response("", False, "Revenue relationship is not active. Thus, cannot mark the T+2 product as delivered.")

                elif incoming_prod_id == "Website":
                    async def isWebsiteUp(client_fqdn):
                        if not client_fqdn:
                            return False

                        # Check if the website has been delivered by pinging the website
                        async with aiohttp.ClientSession() as session:
                            try:
                                async with session.get(client_fqdn) as resp:
                                    if resp.status != 200:
                                        return False
                                    # Download the base.css file and check if it has the "#ajax_loading_base" string available
                                    async with session.get("%s/static/css/base.css" % client_fqdn) as resp:
                                        if resp.status != 200:
                                            return False
                                        base_css_content = await resp.text()
                                        if "#ajax_loading_base" not in base_css_content:
                                            return False
                            except Exception:
                                return False
                        return True

                    # Check if the website has been delivered
                    async with self.settings["pool"].acquire() as connection:
                        q = """
                            SELECT fqdn
                            FROM eg_whitelabel_clients
                            WHERE lead_squared_customer_id = $1;
                            """
                        client_fqdn = await connection.fetchval(q, customer_id)

                    if not client_fqdn:
                        return self.write_api_response("", False, "Client not found. Thus, cannot mark the Website product as delivered.")

                    is_website_up = await isWebsiteUp(client_fqdn)

                    if not is_website_up:
                        return self.write_api_response("", False, "Website not delivered yet. Thus, cannot mark the Website product as delivered.")

                elif incoming_prod_id == "Android":
                    async def isAppDelivered(client_app_url):
                        if not client_app_url:
                            return False

                        # Check if the app has been delivered by pinging the app
                        async with aiohttp.ClientSession() as session:
                            try:
                                async with session.get(client_app_url) as resp:
                                    if resp.status != 200:
                                        return False
                            except Exception:
                                return False
                        return True

                    # Check if the app has been delivered
                    async with self.settings["pool"].acquire() as connection:
                        q = """
                            SELECT WLCM.meta_value
                            FROM eg_whitelabel_clients AS WLC
                            INNER JOIN eg_whitelabel_client_meta AS WLCM ON WLC.ID = WLCM.client_id AND WLCM.meta_key = 'android_main_app_url'
                            WHERE WLC.lead_squared_customer_id = $1;
                            """
                        client_app_url = await connection.fetchval(q, customer_id)

                    if not client_app_url:
                        return self.write_api_response("", False, "Client not found. Thus, cannot mark the Android Application product as delivered.")

                    is_app_delivered = await isAppDelivered(client_app_url)

                    if not is_app_delivered:
                        return self.write_api_response("", False, "Android Application not delivered yet. Thus, cannot mark the Android Application product as delivered.")

                # Mark the product as delivered
                deal_data['sold_products'][incoming_prod_id]['is_delivered'] = True

                # Check if all the products under a category have been delivered
                to_be_delivered_columns = [
                    "is_notes_delivered",
                    "is_app_delivered",
                    "is_website_delivered",
                ]
                async with self.settings["pool"].acquire() as connection:
                    q = '''
                        SELECT %s
                        FROM eg_client_deals_for_post_sales
                        WHERE ID = $1 %s;
                        ''' % (', '.join(to_be_delivered_columns), 'AND %s' % (' OR '.join(['%s IS FALSE' % column_name for column_name in to_be_delivered_columns])))
                    db_result_cols_with_false = await connection.fetchrow(q, deal_id)
                if db_result_cols_with_false:
                    cols_to_mark = {
                        col: True
                        for col in to_be_delivered_columns
                        if not db_result_cols_with_false[col]
                    }
                
                for col_name in cols_to_mark:
                    for prod_id, prod_details in deal_data['sold_products'].items():
                        # The column name is of the form "is_notes_delivered". So, split it to get the category name. E.g. "notes"
                        if prod_id in post_sales_products_categorization[col_name.split('_')[1]] and not prod_details.get('is_delivered', False):
                            cols_to_mark[col_name] = False
                            break

            # Update the deal data in the database
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_client_deals_for_post_sales
                        SET deal_data = $1 %s
                        WHERE ID = $2
                        RETURNING ID;
                        ''' % (', %s' % ', '.join(['%s = %s' % (k, v) for k, v in cols_to_mark.items()]) if cols_to_mark else '')
                    deal_id = await connection.execute(q, escape.json_encode(deal_data), deal_id)
            if not deal_id:
                return self.write_api_response("", False, 'Failed to mark product as delivered.')

            # Return the response
            if deal_id:
                return self.write_api_response(1)
            elif sub_action == 'mark_as_delivered':
                return self.write_api_response("", False, 'Failed to mark product as delivered.')
            elif sub_action == 'update_remarks':
                return self.write_api_response("", False, 'Failed to update remarks.')
            else:
                return self.write_api_response("", False, 'Invalid sub-action.')

        elif action == "update_email_address":
            """
                Update the email address of the customer by making an API call to LeadSquared
            """
            new_email = self.get_body_argument("customer_email")

            # Get the leadsquared keys
            async with self.settings["pool"].acquire() as connection:
                q = """
                    SELECT key_name, key_value
                    FROM eg_cached_data_per_portal
                    WHERE origin_wl_id = $1 AND key_name = ANY($2::TEXT[]);
                    """
                db_result_leadsquared_data = await connection.fetch(q, 1, ["leadsquared_access_key", "leadsquared_secret_key"])
                leadsqured_keys = {res["key_name"]: res["key_value"] for res in db_result_leadsquared_data}

            # Set the headers and params common for both the requests
            while True:
                async with aiohttp.ClientSession() as session:
                    headers = {"Content-Type": "application/json"}
                    params = {
                        "accessKey": leadsqured_keys["leadsquared_access_key"],
                        "secretKey": leadsqured_keys["leadsquared_secret_key"],
                    }

                    # Get ProspectID for the current customer
                    url = "https://api-in21.leadsquared.com/v2/LeadManagement.svc/Leads.Get"
                    data = {
                        "Parameter": {
                            "LookupName": "ProspectAutoId",
                            "LookupValue": customer_id,
                            "SqlOperator": "=",
                        },
                        "Columns": {"Include_CSV": "ProspectAutoId, ProspectID"},
                    }
                    resp = await session.post(url, headers=headers, params=params, json=data)
                    if resp.status != 200:
                        await asyncio.sleep(2)
                        continue
                    resp_json = await resp.json()
                    prospect_id = resp_json[0]["ProspectID"]

                    while True:
                        url = "https://api-in21.leadsquared.com/v2/LeadManagement.svc/Lead.Update"
                        params["leadId"] = prospect_id
                        data = [{"Attribute": "EmailAddress", "Value": new_email}]
                        resp = await session.post(url, headers=headers, params=params, json=data)
                        if resp.status != 200:
                            await asyncio.sleep(2)
                            continue
                        if await resp.json():
                            return self.write_api_response(1)


class ClientsPendingSettlement(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Get current list of clients
                q = "SELECT ID FROM eg_whitelabel_clients WHERE affiliate_id=$1;"
                clients = await connection.fetch(q, self.current_user)
                '''
                >> Get all the transactions made by client after last settlement period, with amount > 0
                >> Note:
                    • '2018-09-05 19:06:38.485358+00' corresponds to the date when the first user of 
                       edugorilla test series signed up. So all transactions are guaranteed to be made after that.
                    • We also need to check the package type purchased. Because based on that the settlement would be
                      calculated based on the revenue model choosen.
                      This is so, because if settlement is of "Base Price Model", package type needs to be ensured.
                '''
                qp1 = ['''(
                            SELECT %s AS client_id, PT.date_created, PT.amount, EP.pack_type, EP.validity
                            FROM eg_%s_payment_transactions AS PT
                            INNER JOIN eg_exam_packages AS EP ON EP.ID = PT.package_id
                            WHERE PT.date_created >= (
                                SELECT COALESCE(
                                    (
                                        SELECT RS.date_created
                                        FROM eg_%s_revenue_settlement AS RS
                                        ORDER BY RS.date_created DESC LIMIT 1
                                    ),
                                    '2018-09-05 19:06:38.485358+00')
                            )
                            AND PT.amount > 0
                        )
                       ''' % (cl['id'], cl['id'], cl['id'])
                        for cl in clients]
                q = " UNION ".join(qp1)
                clients_sales_after_last_settlement = await connection.fetch(q)
                # Get client settlement mode
                qp2 = ["SELECT client_id, meta_key, meta_value FROM eg_whitelabel_client_meta WHERE client_id=%s AND meta_key = ANY(array['revenue_relationship', 'name_brand'])" % cl['id']
                        for cl in clients]
                q = " UNION ".join(qp2)
                clients_meta = await connection.fetch(q)
        data = {
            'clients_sales_after_last_settlement': [(row['client_id'], row['pack_type'], int(row['validity']), float(row['amount']), str(row['date_created'])) for row in clients_sales_after_last_settlement],
            'clients_meta': [(row['client_id'],  row['meta_key'], row['meta_value']) for row in clients_meta]
            }
        return self.write_api_response(data)


class WL_Client_Analytics_Sales(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        action = self.get_argument('action')

        optional_argument_start_idx, optional_q, optional_q_args = 1, [], []

        # CASE: Get clients list as per access level (We have defined only below access levels because other than them they are not allowed to open the page in which this API is called as per "USER_ROLES" defined in gloabal_user_base.py)
        db_inner_join_query_as_per_access_level = ""
        if self.access_level in [6, 7]:
            # Get those clients list who are allotted to the current user or their reportees.
            q = 'GU.user_email = ANY($%s::TEXT[])' %  (len(optional_q) + optional_argument_start_idx)
            optional_q.append(q)

            # Get the email of the current user
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT user_email
                    FROM eg_global_users
                    WHERE ID = $1;
                    '''
                current_user_email = await connection.fetchval(q, self.current_user)
            emails_to_lookup = await IOLoop.current().run_in_executor(None, getLeadSquaredReporteeEmailsList, current_user_email)
            optional_q_args.append(emails_to_lookup)
            db_inner_join_query_as_per_access_level = """
                INNER JOIN eg_global_user_assigned_clients AS EGUAC ON EGUAC.origin_wl_id = WCM.client_id
                INNER JOIN eg_global_users AS GU ON GU.ID = EGUAC.global_user_id
                """
        elif self.access_level == 4:
            # Customer success representative
            q = 'EGUCSR.global_user_id = $%s' %  (len(optional_q) + optional_argument_start_idx)
            optional_q.append(q); optional_q_args.append(self.current_user)
            db_inner_join_query_as_per_access_level = "INNER JOIN eg_global_user_customer_success_representative_assigned_clients AS EGUCSR ON EGUCSR.origin_wl_id = WCM.client_id"
        elif self.access_level not in [0, 3, 5]:
            # Current level 3 are Support Team Members; level 0 and 6 are the managers. Hence they are allowed. Later this logic needs to be updated.
            return self.write_api_response("", False, "Invalid access level")

        # Currently we are focussing only on Gibbon and talking in terms of "Gross Merchandise Value". Hence EduGorilla (B2C) sales shouldn't be added to it.
        q = 'WCM.client_id != $%s' % (len(optional_q) + optional_argument_start_idx)
        optional_q.append(q); optional_q_args.append(self.settings['whitelabel_priviledge_client_id'])

        # Merge the cases
        optional_q = ' AND '.join(optional_q)
        mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

        if action == 'get_all_client_names':
            async with self.settings['pool'].acquire() as connection:
                # Get clients meta
                q = '''
                    SELECT client_id, meta_value
                    FROM eg_whitelabel_client_meta AS WCM
                    %s
                    WHERE WCM.meta_key = 'name_brand' %s;
                    ''' % (db_inner_join_query_as_per_access_level, mod_optional_q)
                clients_meta = await connection.fetch(q, *optional_q_args)
            response_ds = [[cm['client_id'], cm['meta_value']] for cm in clients_meta]
            return self.write_api_response(response_ds)
    

    @userAccessRoleManager
    async def post(self):
        action = self.get_argument('action')

        from_date = self.get_body_argument('from_date')
        to_date = self.get_body_argument('to_date')
        show_zero_transaction = int(self.get_body_argument('show_zero_transaction'))
        wl_client_id = self.get_body_argument('wl_client_id').strip()
        if wl_client_id:
            wl_client_id = int(wl_client_id)
        else:
            wl_client_id = None

        optional_argument_start_idx, optional_q, optional_q_args = 1, [], []

        # CASE: Date
        if from_date:
            q = 'PT.date_created >= $%s' % (len(optional_q) + optional_argument_start_idx)
            from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
            optional_q.append(q); optional_q_args.append(from_date)
        if to_date:
            q = 'PT.date_created <= $%s' % (len(optional_q) + optional_argument_start_idx)
            to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
            optional_q.append(q); optional_q_args.append(to_date)

        # CASE: Client ID
        if wl_client_id:
            q = 'PT.origin_wl_id = $%s' % (len(optional_q) + optional_argument_start_idx)
            optional_q.append(q); optional_q_args.append(wl_client_id)

        # CASE: Zero Transaction
        if not show_zero_transaction:
            q = 'PT.sale_amount != $%s' % (len(optional_q) + optional_argument_start_idx)
            optional_q.append(q); optional_q_args.append(0)

        # CASE: Get clients list as per access level (We have defined only below access levels because other than them they are not allowed to open the page in which this API is called as per "USER_ROLES" defined in gloabal_user_base.py)
        db_inner_join_query_as_per_access_level = ""
        if self.access_level in [6, 7]:
            # BDAs
            q = 'EGUAC.global_user_id = $%s' %  (len(optional_q) + optional_argument_start_idx)
            optional_q.append(q); optional_q_args.append(self.current_user)
            db_inner_join_query_as_per_access_level = "INNER JOIN eg_global_user_assigned_clients AS EGUAC ON EGUAC.origin_wl_id = PT.origin_wl_id"
        elif self.access_level == 4:
            # Customer Success Representative
            q = 'EGUCSR.global_user_id = $%s' %  (len(optional_q) + optional_argument_start_idx)
            optional_q.append(q); optional_q_args.append(self.current_user)
            db_inner_join_query_as_per_access_level = "INNER JOIN eg_global_user_customer_success_representative_assigned_clients AS EGUCSR ON EGUCSR.origin_wl_id = PT.origin_wl_id"
        elif self.access_level not in [0, 3, 5]:
            # Current level 3 are Support Team Members; level 0 and 6 are the managers. Hence they are allowed. Later this logic needs to be updated.
            return self.write_api_response("", False, "Invalid access level")

        # Currently we are focussing only on Gibbon and talking in terms of "Gross Merchandise Value". Hence EduGorilla (B2C) sales shouldn't be added to it.
        q = 'PT.origin_wl_id != $%s' % (len(optional_q) + optional_argument_start_idx)
        optional_q.append(q); optional_q_args.append(self.settings['whitelabel_priviledge_client_id'])

        # Get those clients list who are allotted to the current user.
        if self.access_level in [6, 7]:
            q = 'EGUAC.global_user_id = $%s' %  (len(optional_q) + optional_argument_start_idx)
            optional_q.append(q); optional_q_args.append(self.current_user)

        # Merge the cases
        optional_q = ' AND '.join(optional_q)
        mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

        if action == 'get_graph_data':
            graph_data_ds, date_unit = [], None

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
                db_result = []
                if calibrated_date_range['from_date'] and calibrated_date_range['to_date']:
                    # Get payment data in required timeframe
                    date_unit = getDateUnitUsingDaysgap(None, [calibrated_date_range['from_date'], calibrated_date_range['to_date']])
                    q = '''
                        SELECT date_trunc('%s', PT.date_created at time zone '-05:30')::TEXT AS truncated_date, SUM(PT.sale_amount)::FLOAT AS sale_amount, SUM(PT.client_earning)::FLOAT AS client_earning, SUM(PT.edugorilla_earning)::FLOAT AS edugorilla_earning, COUNT(1)
                        FROM all_wl_client_payment_transactions AS PT
                        %s
                        %s
                        GROUP BY truncated_date ORDER BY truncated_date;
                        ''' % (date_unit, db_inner_join_query_as_per_access_level, mod_optional_q)
                    db_result = await connection.fetch(q, *optional_q_args)
            if db_result:
                graph_data_ds = [(res['truncated_date'], res['sale_amount'], res['count'], res['client_earning'], res['edugorilla_earning']) for res in db_result]

            response_ds = {
                'data': graph_data_ds,
                'date_unit': date_unit
            }
            return self.write_api_response(response_ds)

        if action == 'get_product_category_graph_data':
            response_ds = await getProductWiseSalesData(self, mod_optional_q, optional_q_args, db_inner_join_query_as_per_access_level)
            return self.write_api_response(response_ds)

        if action == 'get_table_data':
            page_no = int(self.get_body_argument('page'))
            max_rows_per_page = 50
            offset = (page_no - 1) * max_rows_per_page
            async with self.settings['pool'].acquire() as connection:
                # Get transactions data
                q_data = '''
                    SELECT PT.origin_wl_id, PT.sale_amount::FLOAT, PT.client_earning::FLOAT, PT.edugorilla_earning::FLOAT, PT.date_created::TEXT, COUNT(1) OVER() AS total_row_count
                    FROM all_wl_client_payment_transactions AS PT
                    %s
                    %s
                    ORDER BY PT.date_created DESC LIMIT %s OFFSET %s;
                    ''' % (db_inner_join_query_as_per_access_level, mod_optional_q, 50, offset)
                paged_results = await connection.fetch(q_data, *optional_q_args)

                # Get clients meta
                q = '''
                    SELECT client_id, meta_key, meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE client_id = ANY($1::int[])
                    AND meta_key = ANY($2::text[]);
                    '''
                clients_meta = await connection.fetch(q, [pr['origin_wl_id'] for pr in paged_results], ['logo_header', 'name_brand'])

            # Inittially my thought was to not re-organize it. But if you think about it, anyway you had to iterate and make
            # a list out of it before sending back as response. So anyway if an iteration is supposed to happen, we invest those CPU cycles for 'dict'
            clients_meta_organized = dict()
            for cm in clients_meta:
                if cm['client_id'] not in clients_meta_organized:
                    clients_meta_organized[cm['client_id']] = dict()
                clients_meta_organized[cm['client_id']][cm['meta_key']] = cm['meta_value']

            page_count = math.ceil(paged_results[0]['total_row_count']/max_rows_per_page) if paged_results else 0
            response_ds = {
                'paged_results': [[_['sale_amount'], _['date_created'], _['origin_wl_id'], _['edugorilla_earning'], _['client_earning']] for _ in paged_results],
                'page_count': page_count,
                'clients_meta': clients_meta_organized
            }
        self.write_api_response(response_ds)


class WL_Client_Analytics_Earnings(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def post(self):
        action = self.get_argument("action")

        from_date = self.get_body_argument('from_date')
        to_date   = self.get_body_argument('to_date')
        display_mode = self.get_body_argument('display_mode')
        metric_type = self.get_body_argument('metric_type')

        # 'display_mode'
        if display_mode == 'aggregated':
            group_by_clause = 1
        elif display_mode == 'individual':
            group_by_clause = 'WCPT.origin_wl_id'
        else:
            return self.write_api_response("", False, "Inavlid display_mode")

        # Currently we are focussing only on Gibbon and talking in terms of "Gross Merchandise Value". Hence EduGorilla (B2C) sales shouldn't be added to it.
        additional_select_q, additional_condition = '', ' AND WCPT.origin_wl_id != %s' % self.settings['whitelabel_priviledge_client_id']
        if metric_type == 'earnings':
            additional_select_q = 'SUM(edugorilla_earning)::FLOAT'
            additional_condition += ' AND WCPT.edugorilla_earning > 0'
        elif metric_type == 'sales':
            additional_select_q = 'SUM(sale_amount)::FLOAT'
            additional_condition += ' AND WCPT.sale_amount > 0'
        elif metric_type == 'transactions':
            additional_select_q = 'COUNT(1)'
        else:
            return self.write_api_response("", False, "Inavlid metric_type")

        optional_q, optional_q_args = [], []

        # CASE: Date
        if from_date:
            q = 'date_created >= $%s' % str(len(optional_q)+1)
            from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
            optional_q.append(q); optional_q_args.append(from_date)
        if to_date:
            q = 'date_created <= $%s' % str(len(optional_q)+1)
            to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
            optional_q.append(q); optional_q_args.append(to_date)

        # Merge the cases
        optional_q = ' AND '.join(optional_q)
        mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

        if action == 'edugorilla_earnings':
            async with self.settings['pool'].acquire() as connection:
                # Get actual datapoint "from_date" and "to_date" from the server and aggregate data according to date_unit
                # which is calculated from days_gap between user choosen "from_date" and "to_date"
                q = '''
                    SELECT MIN(date_created) as from_date, MAX(date_created) AS to_date
                    FROM all_wl_client_payment_transactions
                    %s;
                    ''' % mod_optional_q
                result_daterange = await connection.fetchrow(q, *optional_q_args)

                if result_daterange['from_date'] and result_daterange['to_date']:
                    # Get date unit
                    date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])

                    optional_q_args = []
                    if self.access_level in [6, 7]:
                        q = """
                            SELECT user_email
                            FROM eg_global_users
                            WHERE ID = $1;
                            """
                        current_user_email = await connection.fetchval(q, self.current_user)
                        emails_to_lookup = await IOLoop.current().run_in_executor(None, getLeadSquaredReporteeEmailsList, current_user_email)

                        additional_condition += " AND GU.user_email = ANY($3::TEXT[])"
                        optional_q_args.append(emails_to_lookup)

                    # Get data
                    q = '''
                        SELECT DATE_TRUNC('%s', WCPT.date_created at time zone '-05:30')::TEXT AS truncated_date, %s AS origin_wl_id, %s AS edugorilla_earning
                        FROM all_wl_client_payment_transactions AS WCPT
                        INNER JOIN eg_global_user_assigned_clients AS EGUAC ON EGUAC.origin_wl_id = WCPT.origin_wl_id
                        INNER JOIN eg_global_users AS GU ON GU.ID = EGUAC.global_user_id
                        WHERE WCPT.date_created BETWEEN $1 AND $2 %s
                        GROUP BY truncated_date, %s
                        ORDER BY truncated_date;
                        ''' % (date_unit, group_by_clause, additional_select_q, additional_condition, group_by_clause)
                    result_dataset = await connection.fetch(q, result_daterange['from_date'], result_daterange['to_date'], *optional_q_args)

                    # Get clients meta
                    q = '''
                        SELECT client_id, meta_value
                        FROM eg_whitelabel_client_meta
                        WHERE client_id = ANY($1::int[])
                        AND meta_key = ANY($2::text[]);
                        '''
                    clients_meta = await connection.fetch(q, {rd['origin_wl_id'] for rd in result_dataset}, ['name_brand'])
                else:
                    date_unit, result_dataset = None, []

            if date_unit is not None:
                if group_by_clause == 1:
                    clients_meta_organized = {1: 'Total'}
                else:
                    clients_meta_organized = {cm['client_id']:cm['meta_value']  for cm in clients_meta}
                remodelled_dataset = [
                    (
                        res['truncated_date'],
                        clients_meta_organized[res['origin_wl_id']],
                        res['edugorilla_earning'],
                        res['origin_wl_id']
                    ) for res in result_dataset
                ]
            else:
                remodelled_dataset = []

            # Return response
            response_ds = {
                'data': remodelled_dataset,
                'date_unit': date_unit,
            }
            return self.write_api_response(response_ds)


class WL_Client_Analytics_Settle_iOS_Transactions(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        action = self.get_argument('action')
        if action == 'get_fiscal_calendar_month_data':
            '''
            calender_data will be like:
            [
                [`From Date`, 'To Date', `Payment received from Apple (True/False)`, `No. of clients having unsettled payments`]
            ]
            '''
            calender_data = []
            async with self.settings['pool'].acquire() as connection:
                # Getting calendar data
                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = $1;
                    '''
                fiscal_calendar_data = await connection.fetchval(q, 'fiscal_calendar_data')
                fiscal_calendar_data_json = escape.json_decode(fiscal_calendar_data)
                
            current_date = getCurrentTime()
            for year_wise_data in fiscal_calendar_data_json:
                for date_range_list in year_wise_data:
                    from_date = datetime.strptime(date_range_list[0], "%Y-%m-%d %H:%M:%S%z")
                    to_date = datetime.strptime(date_range_list[1], "%Y-%m-%d %H:%M:%S%z")
                    date_range_data = [date_range_list[0], date_range_list[1]]
                    if (current_date-to_date).days > 0:
                        async with self.settings['pool'].acquire() as connection:
                            q = '''
                                SELECT origin_wl_id, COUNT(1) OVER() AS total_origin_wl_id
                                FROM all_wl_client_payment_transactions
                                WHERE date_created >= $1 AND date_created <= $2 AND is_settled IS FALSE
                                GROUP BY origin_wl_id
                                HAVING SUM(sale_amount) > 0;
                                '''
                            db_result_payments = await connection.fetch(q, from_date, to_date)
                        if db_result_payments:
                            # If apple transactions are available in db
                            if len(date_range_list) >= 3:
                                # Apple payments recevied (True)
                                date_range_data.append(True)
                                date_range_data.append(int(db_result_payments[0]['total_origin_wl_id']) if db_result_payments else 0)
                            else:
                                # If apple payment was not received (False).
                                date_range_data.append(False)
                            calender_data.append(date_range_data)
            return self.write_api_response(calender_data)

    @userAccessRoleManager
    async def post(self):
        action = self.get_argument('action')

        if action == 'get_settlement_table_data_for_fiscal_month':
            date_range = escape.json_decode(self.get_body_argument('date_range'))
            from_date = datetime.strptime(date_range[0], "%Y-%m-%d %H:%M:%S%z")
            to_date = datetime.strptime(date_range[1], "%Y-%m-%d %H:%M:%S%z")
            '''
            response_ds will be like:
            {
                <origin_wl_id>: [<brand_name>, <total_transaction_amount>, <total_client_earning>, <date_range>, <status>, <supported_currency_symbol>],
                <origin_wl_id>: [<brand_name>, <total_transaction_amount>, <total_client_earning>, <date_range>, <status>, <supported_currency_symbol>]
                .......
            }
            '''
            response_ds = dict()
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT T1.client_id, T2.meta_value
                    FROM eg_whitelabel_client_features AS T1
                    LEFT JOIN eg_whitelabel_client_features AS T2 ON T1.client_id = T2.client_id AND T2.meta_key = $1
                    WHERE T1.meta_key = $2;
                    '''
                db_result_client_ids_currency = await connection.fetch(q, 'ft_allow_international_currency', 'ft_ios_app_created')
                currency_client_id_mapping = {_['client_id'] : _['meta_value'] for _ in db_result_client_ids_currency}

                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                supported_currency_json = await connection.fetchval(q, 'supported_currency_mapping')
                supported_currency = escape.json_decode(supported_currency_json)

                q = '''
                    SELECT origin_wl_id, SUM(sale_amount)::FLOAT as total_transaction_amount, SUM(client_earning)::FLOAT as total_client_earning, is_settled
                    FROM all_wl_client_payment_transactions
                    WHERE date_created >= $1 AND date_created <= $2 AND is_settled IS NOT NULL
                    GROUP BY origin_wl_id, is_settled
                    HAVING SUM(sale_amount) > 0;
                    '''
                db_result_settlement_data = await connection.fetch(q, from_date, to_date)
                
                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = $1;
                    '''
                fiscal_calendar_data = await connection.fetchval(q, 'fiscal_calendar_data')
                fiscal_calendar_data_json = escape.json_decode(fiscal_calendar_data)
                
                fiscal_date_range = ''
                date_range_found = False
                for year_wise_data in fiscal_calendar_data_json:
                    for date_range_list in year_wise_data:
                        if date_range_list[0] == date_range[0] and date_range_list[1] == date_range[1]:
                            fiscal_date_range = date_range_list
                            date_range_found = True
                            break
                    if date_range_found:
                        break
    
                if db_result_settlement_data:
                    for data in db_result_settlement_data:
                        q = '''
                            SELECT meta_value
                            FROM eg_whitelabel_client_meta
                            WHERE client_id = $1 AND meta_key = $2;
                            '''
                        brand_name = await connection.fetchval(q, data['origin_wl_id'], 'name_brand')

                        status = 0
                        if len(fiscal_date_range) >= 3:
                            if not data['is_settled']: # If payment settled for Edugorilla and not settled for client
                                status = 1
                            elif data['is_settled']:  # If payment settled for Edugorilla and settled for client
                                status = 2
                        response_ds[data['origin_wl_id']] = [brand_name, data['total_transaction_amount'], data['total_client_earning'], date_range, status, supported_currency[currency_client_id_mapping[data['origin_wl_id']]]['symbol'] if currency_client_id_mapping[data['origin_wl_id']] else '₹']
            self.write_api_response(response_ds)
        
        elif action == 'ios_payment_settlement_from_apple_to_eg_to_wl_client':
            client_id  = self.get_argument('client_id', None) 
            date_range = escape.json_decode(self.get_argument('date_range'))
            settlement_type = int(self.get_argument('settlement_type'))
            transaction_id = self.get_argument('transaction_id', None)
            amount_received = self.get_argument('amount_received', None)
            utr = self.get_argument('utr', None)

            from_date = datetime.strptime(date_range[0], "%Y-%m-%d %H:%M:%S%z")
            to_date = datetime.strptime(date_range[1], "%Y-%m-%d %H:%M:%S%z")
            
            # Get the current UTC time
            current_utc_time = getCurrentTime()
            # Format the current UTC time as a string
            current_utc_time_string = current_utc_time.strftime('%Y-%m-%d %H:%M:%S%z')
            client_id_settlement_date_mapping = dict()
            client_ids_list = [client_id]
            client_earning_data = 0
            if settlement_type == 0:
                async with self.settings['pool'].acquire() as connection:
                    # checking wether received apple payment is less than sum of clients earning.
                    q = '''
                        SELECT COUNT(client_earning)
                        FROM all_wl_client_payment_transactions
                        WHERE date_created >= $1 AND date_created <= $2 AND is_settled = $3
                        HAVING SUM(client_earning) >= $4;
                        '''
                    client_earning_data = await connection.fetchval(q, from_date, to_date, False, amount_received)
                    if client_earning_data:
                        return self.write_api_response({'status' : 3})

                    q = '''
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = $1;
                        '''
                    fiscal_calendar_data = await connection.fetchval(q, 'fiscal_calendar_data')
                    fiscal_calendar_data_json = escape.json_decode(fiscal_calendar_data)

                date_range_found = False
                for year_wise_data in fiscal_calendar_data_json:
                    for date_range_list in year_wise_data:
                        if date_range_list[0] == date_range[0] and date_range_list[1] == date_range[1]:
                            date_range_list.extend([current_utc_time_string, transaction_id, amount_received])
                            date_range_found = True
                            break
                    if date_range_found:
                        break

                async with self.settings['pool'].acquire() as connection:
                    q = '''
                    SELECT T1.client_id
                    FROM eg_whitelabel_client_features AS T1
                    LEFT JOIN eg_whitelabel_client_features AS T2 ON T1.client_id = T2.client_id
                    WHERE T1.meta_key = $1;
                    '''
                    db_result_client_ids = await connection.fetch(q, 'ft_ios_app_created')
                if db_result_client_ids:
                    client_ids_list = [_['client_id'] for _ in db_result_client_ids]
            async with self.settings['pool'].acquire() as connection:
                for client_id in client_ids_list:
                    # change gateway type
                    q = '''
                        SELECT ID, settlement_date
                        FROM eg_%s_payment_transactions
                        WHERE date_created >= $1 AND date_created <= $2 AND gateway_type = $3;
                        ''' % (client_id)
                    db_result_settlement_data = await connection.fetch(q, from_date, to_date, 'apple')
                    if db_result_settlement_data:
                        client_id_settlement_date_mapping[client_id] = [[data['settlement_date'], data['id']] for data in db_result_settlement_data]

            for client_id in client_id_settlement_date_mapping:
                settlement_data_list = client_id_settlement_date_mapping[client_id]
                updated_settlement_data = []
                settlement_data_json = dict()
                for settlement_data in settlement_data_list:
                    if settlement_type == 0:
                        settlement_data_json['eg'] = current_utc_time_string
                    else:
                        settlement_data_json = escape.json_decode(settlement_data[0])
                        settlement_data_json['cl'] = current_utc_time_string
                    settlement_data_json['utr'] = utr
                    updated_settlement_data.append([escape.json_encode(settlement_data_json), settlement_data[1]])
                client_id_settlement_date_mapping[client_id] = updated_settlement_data

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if settlement_type == 0:
                        q = '''
                            UPDATE eg_general_configurations_data
                            SET meta_value = $1
                            WHERE meta_key = $2;
                            '''
                        await connection.execute(q, escape.json_encode(fiscal_calendar_data_json), 'fiscal_calendar_data')
                    
                    if settlement_type == 1:
                        q = '''
                            UPDATE all_wl_client_payment_transactions
                            SET is_settled = $1
                            WHERE origin_wl_id = $2 AND date_created >= $3 AND date_created <= $4 AND is_settled = $5;
                            '''
                        await connection.execute(q, True, int(client_id), from_date, to_date, False)
                    
                    for client_id in client_id_settlement_date_mapping:
                        q = '''
                            UPDATE eg_%s_payment_transactions
                            SET settlement_date = $1
                            WHERE ID = $2;
                            ''' % (client_id)
                        await connection.executemany(q, client_id_settlement_date_mapping[client_id])
                        # sending mail on payment settlement from EduGorilla to Client
                        if settlement_type == 1:
                            q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;"
                            db_result_client_data = await connection.fetch(q, ['contact_email', 'name_brand', 'logo_header'], int(client_id))
                            client_meta_data = {_['meta_key'] : _["meta_value"] for _ in db_result_client_data}
                            from_to_date = '%s - %s' % (from_date.strftime("%d %b %Y"), to_date.strftime("%d %b %Y"))
                            email_body = '''
                                Dear %s,<br><br>
                                I hope this message finds you well.<br><br>
                                We are excited to share that the recent payment for the Apple Fiscal month of %s
                                has been successfully settled. Our dedicated accounts team has diligently processed the payment for purchases made on iOS app by your
                                students/users throughout this Apple Fiscal month.<br><br>
                                Below are the specific details regarding your payment settlement:<br>
                                <br><table border="1" align="center" cellpadding="5" cellspacing="0">
                                    <tbody>
                                        <tr>
                                            <td><b>Name</b></td>
                                            <td>%s</td>
                                        </tr>
                                        <tr>
                                            <td><b>Amount</b></td>
                                            <td>₹%s</td>
                                        </tr>
                                        <tr>
                                            <td><b>Fiscal Date Range</b></td>
                                            <td>%s</td>
                                        </tr>
                                        <tr>
                                            <td><b>UTR Number</b></td>
                                            <td>%s</td>
                                        </tr>
                                    </tbody>
                                </table><br>
                                Your continued trust and support are invaluable to us as we strive to improve our services continually.<br><br>
                                Should you have any inquiries or require assistance, please don't hesitate to contact our customer support team via:
                                <ul type="disc">
                                    <li>Customer Support Number: <a href="tel:0522-3514751" style="text-decoration:none;">0522-3514751</a></li>
                                    <li>WhatsApp Number: <a href="https://wa.me/+916393209453" style="text-decoration:none;">+91-6393209453</a></li>
                                    <li>Email: <a href="mailto:support@edugorilla.com" style="text-decoration:none;">support@edugorilla.com</a></li>
                                </ul>
                                We sincerely appreciate your choice in EduGorilla.<br><br>
                                Thank you once again for your business.
                            ''' % (client_meta_data['name_brand'], from_to_date, client_meta_data['name_brand'], client_earning_data, from_to_date, utr)
                            
                            email_ds = {
                                'generic_mail_subject': 'Payment Confirmation: Payment Received of Rs.%s for Fiscal Date Range %s' % (client_earning_data, from_to_date),
                                'generic_mail_body': email_body,
                                'user_email': client_meta_data['contact_email'],
                                'company_logo_header_url' : '%s%s' % (self.settings['whitelabel_clientlist'][self.request.host]['fqdn'], self.settings['whitelabel_clientlist'][self.request.host]['logo_header']),
                                'user_name' : client_meta_data['name_brand']
                            }
                            await sendMailNotification(self.settings['pool'], 1, "GENERIC_MAIL", "USER", email_ds)
            
            response_ds = dict()
            if settlement_type == 0:
                response_ds = {
                    'status' : 1
                }
            else:
                response_ds = {'status' : 2}
            self.write_api_response(response_ds)


class Sales_Team_Target(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        action = self.get_argument('action')

        if action == 'get_all_sales_representatives':
            async with self.settings['pool'].acquire() as connection:
                '''
                Below query is very beautiful. Every detail is important. Please read it with utmost love and care.
                    1. We used "DISTINCT" as we want only the latest sale target for a particluar user.
                       Latest gets ensured because of "DESC" in "ORDER BY" used with column "target_month_start_date"
                    
                    2. Ideally we only needed "GU.ID" to be present in "DISTINCT". But there was also a requirement to
                       sort them by names alphabetically
                '''
                q = '''
                    SELECT DISTINCT ON (GU.user_name, GU.ID)
                           GU.ID AS user_id, (date_trunc('month', GUST.target_day at time zone '-05:30') at time zone '-05:30')::TEXT AS target_month_start_date,
                           SUM(target_day_revenue_goal) AS target_month_revenue, GU.user_name, GU.user_phone, GU.user_email, GU.date_created::TEXT
                    FROM eg_global_users AS GU
                    LEFT JOIN eg_global_user_sales_target AS GUST ON GUST.global_user_id = GU.ID
                    WHERE GU.access_level = ANY($1::INT[]) AND GU.origin_wl_id = (
                        SELECT origin_wl_id
                        FROM eg_global_users
                        WHERE ID = $2
                    )
                    GROUP BY GU.ID, target_month_start_date
                    ORDER BY GU.user_name, GU.ID, target_month_start_date DESC;
                    '''
                db_result = await connection.fetch(q, [5, 6, 7], self.current_user)     # Allow to transfer the clients to the users with access level 5, 6 and 7.
            response_ds = [
                (
                    user['user_id'],
                    user['user_name'],
                    user['user_phone'],
                    user['date_created'],
                    user['target_month_start_date'],
                    float(user['target_month_revenue']) if user['target_month_revenue'] else None,
                    user['user_email']
                ) for user in db_result
            ]
            return self.write_api_response(response_ds)

        elif action == 'get_representative_sales_target_data_by_id':
            representative_id = int(self.get_argument('representative_id'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT (date_trunc('month', target_day at time zone '-05:30') at time zone '-05:30')::TEXT AS target_month_start_date, SUM(target_day_revenue_goal) AS target_month_revenue
                    FROM eg_global_user_sales_target
                    WHERE global_user_id = $1
                    GROUP BY target_month_start_date
                    ORDER BY target_month_start_date;
                    '''
                db_result = await connection.fetch(q, representative_id)

            response_ds = [(node['target_month_start_date'], float(node['target_month_revenue'])) for node in db_result]
            return self.write_api_response(response_ds)

    @userAccessRoleManager
    async def post(self):
        action = self.get_argument('action')

        if action == 'save_representative_target_data':
            user_id = int(self.get_body_argument('user_id'))
            month_target_value_goal = float(self.get_body_argument('month_target_value'))
            date_day_ist_array = escape.json_decode(self.get_body_argument('date_day_ist_array'))

            target_day_revenue_goal = month_target_value_goal/len(date_day_ist_array)
            db_data_ds = [(user_id, datetime.strptime(date, "%Y-%m-%d %H:%M:%S %z"), target_day_revenue_goal) for date in date_day_ist_array]

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_global_user_sales_target(global_user_id, target_day, target_day_revenue_goal)
                        VALUES($1, $2, $3)
                        ON CONFLICT(global_user_id, target_day) DO UPDATE
                        SET target_day_revenue_goal=$3;
                        '''
                    await connection.executemany(q, db_data_ds)
            self.write_api_response(True)

        elif action == 'create_new_global_user':
            '''
            Used to Add Global Users if doesn't already exists 
            '''

            async def releasePhoneNumber(connection, exist_phone_number, attempt=1):
                """
                This function generates a random phone number starting with 000 and update with phone number which needs to be release.
                """
                try:
                    random_number = '000%s' % random.randint(1000000,9999999)
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_global_users 
                            SET user_phone = $1
                            WHERE user_phone = $2;
                            '''
                        await connection.execute(q, random_number, exist_phone_number)
                except:
                    # Used to retry for three time if the generated random number is already registered with user
                    if attempt > 3: 
                        return
                    await releasePhoneNumber(connection, exist_phone_number, attempt + 1)

            # Fetch details
            name = self.get_body_argument('name')
            email = self.get_body_argument('email')
            phone = self.get_body_argument('phone')
            date = self.get_body_argument('date')
            access_level = self.get_body_argument('access_level')
            reset_existing_phone = self.get_body_argument('reset_existing_phone', None)

            # Generate password for the new user
            password = uuid4().hex[:6]

            async with self.settings['pool'].acquire() as connection:
                # Do nothing if email or phone number already exists
                q = '''
                    SELECT user_name, user_email, user_phone
                    FROM eg_global_users 
                    WHERE user_email = $1 OR user_phone = $2;
                    '''
                db_result_user = await connection.fetchrow(q, email, phone)

                if db_result_user:
                    if db_result_user['user_email'] == email:
                        return self.write_api_response('', False, "This Email Already Belongs to a Global User")
                    elif not reset_existing_phone and db_result_user['user_phone'] == phone:
                        return self.write_api_response(dict(db_result_user))
                    elif reset_existing_phone and db_result_user['user_phone'] == phone:
                        await releasePhoneNumber(connection, phone)

                q = '''
                    SELECT meta_value 
                    FROM eg_whitelabel_client_meta 
                    WHERE client_id = $1 AND meta_key = $2;
                    '''
                logo_header = await connection.fetchval(q, 1, 'logo_header')

                # Write to DB if the user doesn't exist
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_global_users(user_name, user_pass, user_email, user_phone, access_level, origin_wl_id, date_created)
                        VALUES ($1, $2, $3, $4, $5, $6, $7);
                        '''
                    await connection.execute(q, name, self.hash_password(password), email, phone, access_level, 1, datetime.strptime(date, "%Y-%m-%d").replace(tzinfo=tz.gettz('Asia/Kolkata')).astimezone(tz.gettz('UTC')))

            # Send password via mail
            designation_for_access_level = {
                '3': 'Support Team Member',
                '6': 'Sales Team Manager',
                '7': 'BDA'
            }

            email_body = '''
                Dear %s,<br/><br/>
                You have been made a Global User with Designation %s.<br/><br/>
                Please use the password: %s with your mail (%s) to login.<br/><br/>
                Sincerely,<br/>
                The EduGorilla Team
            ''' % (name, designation_for_access_level[access_level], password, email)

            email_ds = {
                'generic_mail_subject': 'Global User Password',
                'generic_mail_body': email_body,
                'user_email': email,
                'user_name': name,
                'company_logo_header_url' : 'https://testseries.edugorilla.com%s' % logo_header
            }
            await sendMailNotification(self.settings['pool'], 1, "GENERIC_MAIL", "USER", email_ds)
            return self.write_api_response(1)

        elif action == 'remove_global_user':
            def generateRandomPhoneNumber():
                """
                This function generates a random phone number starting with 000.
                """
                random_number = '000%s' % random.randint(1000000,9999999)
                return random_number

            remove_user = int(self.get_body_argument('remove_user'))
            transfer_to_user = int(self.get_body_argument('transfer_to_user'))
            
            if remove_user == self.current_user:
                return self.write_api_response('', False, "You cannot remove yourself!")
            
            if remove_user == transfer_to_user:
                return self.write_api_response('', False, "Cannot transfer clients to the same user!")
            
            updated_number = generateRandomPhoneNumber()
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Transfer clients, set access Level to 9 and remove from global user login session
                    q = "UPDATE eg_global_user_assigned_clients SET global_user_id = $1 WHERE global_user_id = $2;"
                    await connection.execute(q, transfer_to_user, remove_user)
                    # Resetting the phone number as well for the departing member as the phone number gets allotted to another BDA.
                    q = '''
                        UPDATE eg_global_users 
                        SET access_level = $1, user_phone = $2 
                        WHERE ID = $3;
                        '''
                    await connection.execute(q, 9, updated_number, remove_user)
                    q = "DELETE FROM eg_global_login_session WHERE user_id = $1;"
                    await connection.execute(q, remove_user)
                    
            # Remove access within all client portals by updating the access level to 9 and removing from login session
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT user_email FROM eg_global_users WHERE ID = $1;"
                user_email = await connection.fetchval(q, remove_user)
                q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
                db_result_clients = await connection.fetch(q)
                async with connection.transaction():
                    # Loop through clients to update access level and remove login sessions
                    for wlc in db_result_clients:
                        q = "UPDATE eg_%s_users SET access_level = $1 WHERE user_email = $2 RETURNING ID;" % wlc['id']
                        returned_user_id = await connection.fetchval(q, 9, user_email)
                        q = "DELETE FROM eg_%s_login_session WHERE user_id = $1;" % wlc['id']
                        await connection.execute(q, returned_user_id)
                return self.write_api_response(1)

class Sales_Team_Performance(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def post(self):
        action = self.get_argument('action')

        from_date = self.get_body_argument('from_date')
        to_date = self.get_body_argument('to_date')
        sales_team_memeber_id = self.get_body_argument('user_id')

        # Process the argumnets
        if sales_team_memeber_id:
            sales_team_memeber_id = int(sales_team_memeber_id)
        if from_date and to_date:
            from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
            to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")

        if action == 'team_members_performance':
            date_unit = None

            async with self.settings['pool'].acquire() as connection:
                q = """
                    SELECT user_email
                    FROM eg_global_users
                    WHERE ID = $1;
                    """
                current_user_email = await connection.fetchval(q, self.current_user)
                emails_to_lookup = await IOLoop.current().run_in_executor(None, getLeadSquaredReporteeEmailsList, current_user_email)

                # Get all the sales people for current organization
                q = '''
                    SELECT ID, user_name, date_created::TEXT
                    FROM eg_global_users
                    WHERE access_level= ANY(array[5, 6, 7]) AND origin_wl_id = (
                        SELECT origin_wl_id
                        FROM eg_global_users
                        WHERE ID = $1
                    ) AND user_email = ANY($2::TEXT[])
                    %s;
                    ''' % ('AND ID=%s' % sales_team_memeber_id if sales_team_memeber_id else '')
                filtered_sales_team_members = await connection.fetch(q, self.current_user, emails_to_lookup)
                filtered_sales_team_members_ids = [_['id'] for _ in filtered_sales_team_members]

                # Below strings array is targetted to filter data from 3 tables: "all_wl_client_payment_transactions", "eg_global_user_sales_target", "eg_whitelabel_client"
                # In this the first table will be used to extract edugorilla earnings insight, next to extract sales person target, next to calculate onboarding client sales
                calibration_date_string = [
                    'AND WCPT.date_created BETWEEN $2 AND $3',
                    'AND WC.date_created BETWEEN $2 AND $3',
                    'AND GTANC.date_created BETWEEN $2 AND $3',
                    'AND GUST.target_day BETWEEN $2 AND $3',
                    'AND GUFT.date_created BETWEEN $2 AND $3',
                ]
                calibration_date_args = []
                if from_date:
                    # 'from_date' is already a filtered data. Hence if its present it woild also imply that 'to_date' is also present 
                    calibration_date_args = [from_date, to_date]

                # REVENUE EARNED TABLE (PACKAGE SALES): Get from_date and to_date from the server and aggregate data according to date_unit
                q = '''
                    SELECT MIN(WCPT.date_created) AS from_date, MAX(WCPT.date_created) AS to_date
                    FROM eg_global_user_assigned_clients AS GUAC
                    INNER JOIN all_wl_client_payment_transactions AS WCPT ON WCPT.origin_wl_id = GUAC.origin_wl_id
                    WHERE GUAC.global_user_id = ANY($1::int[]) %s;
                    '''
                q = q % (calibration_date_string[0] if from_date else '')
                calibrated_date_range_0 = await connection.fetchrow(q, filtered_sales_team_members_ids, *calibration_date_args)

                # REVENUE EARNED TABLE (CLIENT ONBOARDING): Get from_date and to_date from the server and aggregate data according to date_unit
                q = '''
                    SELECT MIN(WC.date_created) AS from_date, MAX(WC.date_created) AS to_date
                    FROM eg_whitelabel_clients AS WC
                    INNER JOIN eg_whitelabel_client_meta AS WCM ON WCM.client_id = WC.ID
                    INNER JOIN eg_global_user_assigned_clients AS GUAC ON GUAC.origin_wl_id = WC.ID
                    WHERE WCM.meta_key = 'client_onboard_amount' AND GUAC.global_user_id = ANY($1::int[]) %s;
                    '''
                q = q % (calibration_date_string[1] if from_date else '')
                calibrated_date_range_1 = await connection.fetchrow(q, filtered_sales_team_members_ids, *calibration_date_args)

                # REVENUE EARNED TABLE (COUPON SALES): Get from_date and to_date from the server and aggregate data according to date_unit
                q = '''
                    SELECT MIN(GTANC.date_created) AS from_date, MAX(GTANC.date_created) AS to_date
                    FROM eg_global_tracking_allot_new_coupons AS GTANC
                    WHERE GTANC.sales_representative_id = ANY($1::int[]) %s;
                    '''
                q = q % (calibration_date_string[2] if from_date else '')
                calibrated_date_range_2 = await connection.fetchrow(q, filtered_sales_team_members_ids, *calibration_date_args)

                # SALES TARGET TABLE: Get from_date and to_date from the server and aggregate data according to date_unit
                q = '''
                    SELECT MIN(GUST.target_day) AS from_date, MAX(GUST.target_day) AS to_date
                    FROM eg_global_user_sales_target AS GUST
                    WHERE GUST.global_user_id = ANY($1::int[]) %s;
                    '''
                q = q % (calibration_date_string[3] if from_date else '')
                calibrated_date_range_3 = await connection.fetchrow(q, filtered_sales_team_members_ids, *calibration_date_args)
                # FEATURES AMOUNT TABLE: Get from_date and to_date from the server and aggregate data according to date_unit
                q = '''
                    SELECT MIN(GUFT.date_created) AS from_date, MAX(GUFT.date_created) AS to_date
                    FROM eg_global_user_transaction AS GUFT
                    INNER JOIN eg_global_user_assigned_clients AS GUAC ON GUAC.origin_wl_id = GUFT.origin_wl_id
                    WHERE GUAC.global_user_id = ANY($1::int[]) %s;
                    ''' % (calibration_date_string[4] if from_date else '')
                calibrated_date_range_4 = await connection.fetchrow(q, filtered_sales_team_members_ids, *calibration_date_args)
                all_from_date = [_['from_date'] for _ in [calibrated_date_range_0, calibrated_date_range_1, calibrated_date_range_2, calibrated_date_range_3, calibrated_date_range_4] if _['from_date']]
                all_to_date = [_['to_date'] for _ in [calibrated_date_range_0, calibrated_date_range_1, calibrated_date_range_2, calibrated_date_range_3, calibrated_date_range_4] if _['to_date']]
                calibrated_date_range = [
                   min(all_from_date) if all_from_date else None,
                   max(all_to_date) if all_to_date else None,
                ]

                edugorilla_earnings_package_sales, edugorilla_earnings_client_onboarding, sales_target, db_result_enable_feature_amount = [], [], [], []
                if calibrated_date_range[0]:
                    date_unit = getDateUnitUsingDaysgap(None, [calibrated_date_range[0], calibrated_date_range[1]])

                    # Get edugorilla package sales earnings data in required timeframe
                    q = '''
                        SELECT (date_trunc('%s', WCPT.date_created at time zone '-05:30') at time zone '-05:30') AS truncated_date, GUAC.global_user_id, COALESCE(SUM(WCPT.edugorilla_earning)::FLOAT, 0) AS edugorilla_earnings_package_sales
                        FROM eg_global_user_assigned_clients AS GUAC
                        INNER JOIN all_wl_client_payment_transactions AS WCPT ON WCPT.origin_wl_id = GUAC.origin_wl_id
                        WHERE GUAC.global_user_id = ANY($1::int[]) %s
                        GROUP BY truncated_date, global_user_id
                        ORDER BY truncated_date;
                        ''' % (date_unit, calibration_date_string[0])
                    edugorilla_earnings_package_sales = await connection.fetch(q, filtered_sales_team_members_ids, *calibrated_date_range)

                    # Get edugorilla earnings data from new client onboarding in required timeframe
                    q = '''
                        SELECT WC.ID AS origin_wl_id, GUAC.global_user_id, WCM.meta_value::FLOAT AS edugorilla_earnings_client_onboarding, (date_trunc('%s', WC.date_created at time zone '-05:30') at time zone '-05:30') AS truncated_date
                        FROM eg_whitelabel_clients AS WC
                        INNER JOIN eg_whitelabel_client_meta AS WCM ON WCM.client_id = WC.ID
                        INNER JOIN eg_global_user_assigned_clients AS GUAC ON GUAC.origin_wl_id = WC.ID
                        WHERE WCM.meta_key = 'client_onboard_amount'
                              AND GUAC.global_user_id = ANY($1::int[]) %s
                        ORDER BY truncated_date;
                        ''' % (date_unit, calibration_date_string[1])
                    edugorilla_earnings_client_onboarding = await connection.fetch(q, filtered_sales_team_members_ids, *calibrated_date_range)

                    # Get edugorilla earnings data from new client coupon sales in required timeframe
                    q = '''
                        SELECT (date_trunc('%s', GTANC.date_created at time zone '-05:30') at time zone '-05:30') AS truncated_date, GTANC.sales_representative_id, SUM(GTANC.coupon_sales_amount)::FLOAT AS coupon_sales_amount
                        FROM eg_global_tracking_allot_new_coupons AS GTANC
                        WHERE GTANC.sales_representative_id = ANY($1::int[]) %s
                        GROUP BY truncated_date, sales_representative_id
                        ORDER BY truncated_date;
                        ''' % (date_unit, calibration_date_string[2])
                    edugorilla_earnings_coupon_sales = await connection.fetch(q, filtered_sales_team_members_ids, *calibrated_date_range)

                    # Get sales team target data in required timeframe
                    q = '''
                        SELECT (date_trunc('%s', GUST.target_day at time zone '-05:30') at time zone '-05:30') AS truncated_date, GUST.global_user_id, COALESCE(SUM(GUST.target_day_revenue_goal)::FLOAT, 0) AS target_day_revenue_goal
                        FROM eg_global_user_sales_target AS GUST
                        WHERE GUST.global_user_id = ANY($1::int[]) %s
                        GROUP BY truncated_date, GUST.global_user_id
                        ORDER BY truncated_date;
                        ''' % (date_unit, calibration_date_string[3])
                    sales_target = await connection.fetch(q, filtered_sales_team_members_ids, *calibrated_date_range)

                    #Get edugorilla earnings from enabling toggle feature
                    q = '''
                        SELECT GUAC.global_user_id, SUM(GUFT.transaction_amount)::FLOAT AS feature_amount, (date_trunc('%s', GUFT.date_created at time zone '-05:30') at time zone '-05:30') AS truncated_date
                        FROM eg_global_user_transaction AS GUFT
                        INNER JOIN eg_global_user_assigned_clients AS GUAC ON GUAC.origin_wl_id = GUFT.origin_wl_id
                        WHERE GUAC.global_user_id = ANY($1::int[]) %s
                        GROUP BY GUAC.global_user_id, GUFT.date_created
                        ORDER BY truncated_date;
                        ''' % (date_unit, calibration_date_string[4])
                    db_result_enable_feature_amount = await connection.fetch(q, filtered_sales_team_members_ids, *calibrated_date_range)

            # Combine the individual "earning" and "target" into single DS
            if edugorilla_earnings_package_sales or edugorilla_earnings_client_onboarding or sales_target or db_result_enable_feature_amount:
                combined_earnings_targets_ds = dict()
                for db_row in edugorilla_earnings_package_sales:
                    guid, trunc_date = db_row['global_user_id'], db_row['truncated_date']
                    if guid not in combined_earnings_targets_ds:
                        combined_earnings_targets_ds[guid] = dict()
                    if trunc_date not in combined_earnings_targets_ds[guid]:
                        # The array DS holds 4 types of data: [edugorilla_earnings_package_sales, edugorilla_earnings_client_onboarding, edugorilla_coupon_sales, target_day_revenue_goal, db_result_enable_feature_amount]
                        combined_earnings_targets_ds[guid][trunc_date] = [0, 0, 0, 0, 0]
                    combined_earnings_targets_ds[guid][trunc_date][0] += db_row['edugorilla_earnings_package_sales']

                for db_row in edugorilla_earnings_client_onboarding:
                    guid, trunc_date = db_row['global_user_id'], db_row['truncated_date']
                    if guid not in combined_earnings_targets_ds:
                        combined_earnings_targets_ds[guid] = dict()
                    if trunc_date not in combined_earnings_targets_ds[guid]:
                        # The array DS holds 4 types of data: [edugorilla_earnings_package_sales, edugorilla_earnings_client_onboarding, edugorilla_coupon_sales, target_day_revenue_goal, db_result_enable_feature_amount]
                        combined_earnings_targets_ds[guid][trunc_date] = [0, 0, 0, 0, 0]
                    combined_earnings_targets_ds[guid][trunc_date][1] += db_row['edugorilla_earnings_client_onboarding']

                for db_row in edugorilla_earnings_coupon_sales:
                    guid, trunc_date = db_row['sales_representative_id'], db_row['truncated_date']
                    if guid not in combined_earnings_targets_ds:
                        combined_earnings_targets_ds[guid] = dict()
                    if trunc_date not in combined_earnings_targets_ds[guid]:
                        # The array DS holds 4 types of data: [edugorilla_earnings_package_sales, edugorilla_earnings_client_onboarding, edugorilla_coupon_sales, target_day_revenue_goal, db_result_enable_feature_amount]
                        combined_earnings_targets_ds[guid][trunc_date] = [0, 0, 0, 0, 0]
                    combined_earnings_targets_ds[guid][trunc_date][2] += db_row['coupon_sales_amount']

                for db_row in sales_target:
                    guid, trunc_date = db_row['global_user_id'], db_row['truncated_date']
                    if guid not in combined_earnings_targets_ds:
                        combined_earnings_targets_ds[guid] = dict()
                    if trunc_date not in combined_earnings_targets_ds[guid]:
                        # The array DS holds 4 types of data: [edugorilla_earnings_package_sales, edugorilla_earnings_client_onboarding, edugorilla_coupon_sales, target_day_revenue_goal, db_result_enable_feature_amount]
                        combined_earnings_targets_ds[guid][trunc_date] = [0, 0, 0, 0, 0]
                    combined_earnings_targets_ds[guid][trunc_date][3] += db_row['target_day_revenue_goal']

                for db_row in db_result_enable_feature_amount:
                    guid, trunc_date = db_row['global_user_id'], db_row['truncated_date']
                    if guid not in combined_earnings_targets_ds:
                        combined_earnings_targets_ds[guid] = dict()
                    if trunc_date not in combined_earnings_targets_ds[guid]:
                        # The array DS holds 4 types of data: [edugorilla_earnings_package_sales, edugorilla_earnings_client_onboarding, edugorilla_coupon_sales, target_day_revenue_goal, db_result_enable_feature_amount]
                        combined_earnings_targets_ds[guid][trunc_date] = [0, 0, 0, 0, 0]
                    combined_earnings_targets_ds[guid][trunc_date][4] += db_row['feature_amount']
                # STEP 1: Sort the individual user's date because after merging the dates might go out of order
                # STEP 2: After sorting convert the into string, otherwise it will create error during JSON conversion
                for global_uid in combined_earnings_targets_ds.keys():
                    unsorted_data = combined_earnings_targets_ds[global_uid]
                    sorted_data = sorted(unsorted_data.items(), key=lambda node: node[0])
                    combined_earnings_targets_ds[global_uid] = list(map(lambda node: (str(node[0]), node[1]), sorted_data))
            else:
                combined_earnings_targets_ds = {global_uid:[] for global_uid in filtered_sales_team_members_ids}

            response_ds = {
                'date_unit': date_unit,
                'combined_earnings_targets_ds': combined_earnings_targets_ds,
                'user_id_name': [(_['id'], _['user_name'], _['date_created']) for _ in filtered_sales_team_members]
            }
            return self.write_api_response(response_ds)


class Revenue(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Get settlement relation
                q = "SELECT meta_value FROM eg_global_user_meta WHERE user_id=$1 AND meta_key='revenue_relationship';"
                revenue_relationship = await connection.fetchval(q, self.current_user)
                # Get all the settlements made
                q = "SELECT * FROM eg_global_revenue_settlement WHERE user_id=$1 ORDER BY date_created;"
                past_revenue_settlements = await connection.fetch(q, self.current_user)
        data = {
            'past_revenue_settlements': [(r['amount'], str(r['date_created'])) for r in past_revenue_settlements],
            'revenue_relationship': revenue_relationship
            }
        return self.write_api_response(data)


class AddClient(GlobalUser_BaseHandler):
    def initialize(self):
        # Some parts are written using "OrderedDict" so that when clint parses it, the order is displayed properly
        self.revenue_relationship_types = [
            # Base price model
            {
                'model_code': 1,
                # If you add any newvalues to the below dictionary make sure to also update them for all the affiliates 
                # that have the "model_code 1" relationship with us. Because then if a new client is added we will not have
                # their EduGorilla relationship, but the affiliate would be able to offer for a client.
                'model_breakdown': OrderedDict((
                    # Type A
                    ('PT_1', OrderedDict((
                        ('30', 199),
                        ('90', 399),
                        ('180', 599),
                        ('365', 699))
                    )),
                    # Type B
                    ('PT_2', OrderedDict((
                        ('30', 99),
                        ('90', 199),
                        ('180', 299),
                        ('365', 499))
                    )),
                    # Mega Package
                    ('PT_3', OrderedDict((
                        ('30', 149),
                        ('90', 249),
                        ('180', 349),
                        ('365', 599)
                    )))
                ))
            },
            # % sharing model
            {
                'model_code': 2,
                'model_breakdown': 5
            }
        ]

    @userAccessRoleManager
    async def get(self):
        action = self.get_argument("action")
        if action == "get_current_affiliate_relationship":
            async with self.settings['pool'].acquire() as connection:
                # Get the Edugorilla settlement relationship from which his current offerings can be estimated
                q = "SELECT meta_value FROM eg_global_user_meta WHERE user_id=$1 AND meta_key=$2;"
                revenue_relationship = await connection.fetchval(q, self.current_user, 'revenue_relationship')
            return self.write_api_response(revenue_relationship)

        elif action == "get_relationship_types":
            return self.write_api_response(self.revenue_relationship_types)


    @userAccessRoleManager
    async def post(self):
        pass


class PaymentAnalytics(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def post(self):
        action    = self.get_argument('action')
        from_date = self.get_body_argument('from_date')
        to_date   = self.get_body_argument('to_date')

        eg_hosttable_prefix = 1
        optional_q, optional_q_args = [], []

        # CASE: Date
        if from_date:
            q = 'date_created >= $%s' % str(len(optional_q)+1)
            from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
            optional_q.append(q); optional_q_args.append(from_date)
        if to_date:
            q = 'date_created <= $%s' % str(len(optional_q)+1)
            to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
            optional_q.append(q); optional_q_args.append(to_date)

        # Merge the cases
        optional_q = ' AND '.join(optional_q)
        mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty


        if action == 'payment_transaction_analytics':
            async with self.settings['pool'].acquire() as connection:
                # Get actual datapoint "from_date" and "to_date" from the server and aggregate data according to date_unit
                # which is calculated from days_gap between user choosen "from_date" and "to_date"
                q = '''
                    SELECT MIN(date_created) as from_date, MAX(date_created) AS to_date
                    FROM eg_%s_payment_transactions
                    %s;
                    ''' % (eg_hosttable_prefix, mod_optional_q)
                result_daterange = await connection.fetchrow(q, *optional_q_args)

                if result_daterange['from_date'] and result_daterange['to_date']:
                    # Get date unit
                    date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])

                    # Get total data
                    q = '''
                        SELECT DATE_TRUNC('%s', date_created at time zone '-05:30')::TEXT AS truncated_date, COUNT(1) total_payment_count
                        FROM eg_%s_payment_transactions
                        WHERE
                            date_created BETWEEN $1 AND $2 
                            AND amount > 0
                        GROUP BY truncated_date
                        ORDER BY truncated_date;
                        ''' % (date_unit, eg_hosttable_prefix)
                    total_payment_dataset = await connection.fetch(q, result_daterange['from_date'], result_daterange['to_date'])

                    # Get recurring data
                    q = '''
                        SELECT DATE_TRUNC('%s', PT.date_created at time zone '-05:30')::TEXT AS truncated_date, COUNT(1) recurring_payment_count
                        FROM eg_%s_payment_transactions AS PT
                        INNER JOIN (
                            SELECT user_id, COUNT(1) AS purchase_count
                            FROM eg_%s_payment_transactions
                            WHERE 
                                date_created <= $2
                                AND user_id IN (
                                    SELECT user_id
                                    FROM eg_%s_payment_transactions
                                    WHERE
                                        date_created BETWEEN $1 AND $2 
                                        AND amount > 0
                                )
                                AND amount > 0
                            GROUP BY user_id
                            HAVING COUNT(1) > 1
                        ) AS purchase_history ON purchase_history.user_id = PT.user_id
                        WHERE PT.amount > 0
                        GROUP BY truncated_date
                        ORDER BY truncated_date;
                        ''' % (date_unit, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix)
                    recurring_payment_dataset = await connection.fetch(q, result_daterange['from_date'], result_daterange['to_date'])

                else:
                    date_unit, total_payment_dataset, recurring_payment_dataset = None , [], []

            # Prepare the remodelled_dataset datasets by merging "recurring_payment_dataset" and "total_payment_dataset" into one
            total_payment_dataset = list(map(lambda node: (node['truncated_date'], node['total_payment_count']), total_payment_dataset))
            recurring_payment_dataset = dict(map(lambda node: (node['truncated_date'], node['recurring_payment_count']), recurring_payment_dataset))
            remodelled_dataset = []
            for tpd in total_payment_dataset:
                curr_date_slot = tpd[0]
                # Note: We have used "get" while dealing with "recurring_payment_dataset" becasue it can happen that for a given
                #       "curr_date_slot" there was total payment data but no recurring payment data
                total_pay_count, reccur_pay_count = tpd[1], recurring_payment_dataset.get(curr_date_slot, 0)
                remodelled_dataset.append((curr_date_slot, total_pay_count, reccur_pay_count))

            # Return response
            response_ds = {
                'data': remodelled_dataset,
                'date_unit': date_unit
            }
            return self.write_api_response(response_ds)

        elif action == 'new_users_payment':
            async with self.settings['pool'].acquire() as connection:
                # Get actual datapoint "from_date" and "to_date" from the server and aggregate data according to date_unit
                # which is calculated from days_gap between user choosen "from_date" and "to_date"
                q = '''
                    SELECT MIN(date_created) as from_date, MAX(date_created) AS to_date
                    FROM eg_%s_payment_transactions
                    %s;
                    ''' % (eg_hosttable_prefix, mod_optional_q)
                result_daterange = await connection.fetchrow(q, *optional_q_args)

                if result_daterange['from_date'] and result_daterange['to_date']:
                    # Get date unit
                    date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])

                    # Get new user payment data
                    q = '''
                        SELECT DATE_TRUNC('%s', PT.date_created at time zone '-05:30')::TEXT AS truncated_date, COUNT(1) unique_payment_count
                        FROM eg_%s_payment_transactions AS PT
                        INNER JOIN (
                            SELECT DISTINCT ON (user_id) ID
                            FROM eg_%s_payment_transactions
                            ORDER BY user_id, date_created
                        ) AS unique_transactions ON unique_transactions.ID = PT.ID
                        WHERE date_created BETWEEN $1 AND $2 AND amount > 0
                        GROUP BY truncated_date
                        ORDER BY truncated_date;
                        ''' % (date_unit, eg_hosttable_prefix, eg_hosttable_prefix)
                    result_dataset = await connection.fetch(q, result_daterange['from_date'], result_daterange['to_date'])
                else:
                    date_unit, result_dataset = None, []

            remodelled_dataset = list(map(lambda row: (row['truncated_date'], row['unique_payment_count']), result_dataset))
            # Return response
            response_ds = {
                'data': remodelled_dataset,
                'date_unit': date_unit
            }
            return self.write_api_response(response_ds)

        elif action == 'purchased_coupons_data_for_graph':

            result_dataset=[]  
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT MIN(date_created) AS from_date, MAX(date_created) AS to_date
                    FROM eg_coupon_group_payments 
                    %s
                    ''' % mod_optional_q
                result_daterange = await connection.fetchrow(q, *optional_q_args)

                if result_daterange['from_date'] and result_daterange['to_date']:
                        # Get date unit
                        date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])

                        # Get coupon payment data
                        q = '''
                            SELECT DATE_TRUNC('%s', date_created at time zone '-05:30')::TEXT AS truncated_date, SUM(quantity)::INTEGER AS total_coupons, SUM(amount)::FLOAT AS amount
                            FROM eg_coupon_group_payments
                            WHERE date_created BETWEEN $1 AND $2 
                            GROUP BY truncated_date
                            ORDER BY truncated_date;
                            ''' % date_unit

                        result_dataset = await connection.fetch(q, result_daterange['from_date'], result_daterange['to_date'])
                else:
                    date_unit, result_dataset = None, []

                remodelled_dataset = list(map(lambda row: (row['truncated_date'], row['total_coupons'], row['amount']), result_dataset))
                # Return response
                response_ds = {
                    'data': remodelled_dataset,
                    'date_unit': date_unit
                }
                return self.write_api_response(response_ds)

        elif action == 'package_transaction_analytics':
            sub_action = self.get_body_argument('package_type')

            group_by_clause, select_clause = None, None
            if sub_action == 'bundle_id':
                group_by_clause, select_clause = "EP.bundle_id, EP.pack_name", "EP.pack_name"
            elif sub_action == 'pack_validity':
                group_by_clause, select_clause = "EP.validity", "EP.validity::INTEGER"
            else:
                return self.write_api_response("", False, "Invalid sub_action")

            async with self.settings['pool'].acquire() as connection:
                # Get actual datapoint "from_date" and "to_date" from the server and aggregate data according to date_unit
                # which is calculated from days_gap between user choosen "from_date" and "to_date"
                q = '''
                    SELECT MIN(date_created) as from_date, MAX(date_created) AS to_date
                    FROM eg_%s_payment_transactions
                    %s;
                    ''' % (eg_hosttable_prefix, mod_optional_q)
                result_daterange = await connection.fetchrow(q, *optional_q_args)

                if result_daterange['from_date'] and result_daterange['to_date']:
                    # Get date unit
                    date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])

                    # Get data
                    q = '''
                        SELECT DATE_TRUNC('%s', PT.date_created at time zone '-05:30')::TEXT AS truncated_date, COUNT(1), %s
                        FROM eg_%s_payment_transactions AS PT
                        INNER JOIN eg_exam_packages AS EP ON EP.ID = PT.package_id
                        WHERE PT.date_created BETWEEN $1 AND $2 AND PT.amount > 0
                        GROUP BY truncated_date, %s
                        ORDER BY truncated_date;
                        ''' % (date_unit, select_clause, eg_hosttable_prefix, group_by_clause)
                    result_dataset = await connection.fetch(q, result_daterange['from_date'], result_daterange['to_date'])
                else:
                    date_unit, result_dataset = None, []

            # Get select column name after removing table alias and type casting information
            select_clause_col_name = select_clause.split('::')[0].split('.')[1]
            # Remodel result
            remodelled_dataset = [(res['truncated_date'], res[select_clause_col_name], res['count']) for res in result_dataset]

            # Return response
            response_ds = {
                'data': remodelled_dataset,
                'date_unit': date_unit
            }
            return self.write_api_response(response_ds)


class CohortAnalytics(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def post(self):
        eg_hosttable_prefix = 1

        action = self.get_argument('action')

        '''
        All of the logic in cohort remains un-changed except the "user_slot_query" and "base_tracking_query" part.
        The core idea of represents the metric on which a group of users are tracked.
            1. For action: "cohort_l5_activity" we track using users belonging to "signup_date" and "the tests given by them in subsequent timeperiod"
            2. For action: "cohort_payment" we track using "the number of users who made payments in a timeperiod" and "the subsequesnt payments made by them"
        That is why we deal with only ""user_slot_query" and "base_tracking_query" at action level, and rest of the logic remains unchanged

        Note: "idx_col" is later used to sort the result of UNIONIZED query formed using the "base_tracking_query"
        '''

        if action == 'cohort_l5_activity':
            user_slot_query = "SELECT ID AS user_id FROM eg_%s_users WHERE date_created BETWEEN $1 AND $2;" % eg_hosttable_prefix
            # User who gave the test at-least once in the given time-period is considered an active user
            base_tracking_query = "(SELECT %s AS idx_col, COUNT(DISTINCT(user_id)) FROM eg_%s_user_report WHERE date_submitted BETWEEN $%s AND $%s AND user_id = ANY($%s::int[]))"

        elif action == 'cohort_payment_activity':
            user_slot_query = "SELECT DISTINCT ON (user_id) user_id FROM eg_%s_payment_transactions WHERE date_created BETWEEN $1 AND $2 AND amount > 0;" % eg_hosttable_prefix
            # User who made payment at-least once in the given time-period is considered an active user
            base_tracking_query = "(SELECT %s AS idx_col, COUNT(DISTINCT(user_id)) FROM eg_%s_payment_transactions WHERE date_created BETWEEN $%s AND $%s AND user_id = ANY($%s::int[]) AND amount > 0)"

        else:
            return self.write_api_response("", False, "Invalid cohort action")


        bucket_size = self.get_body_argument('bucket_size')
        if bucket_size not in ['day', 'week', 'month']:
            return self.write_api_response("", False, "Invalid bucket size")

        def getDateRange(curr_date, prev=False):
            '''
            Function to get the start & end date of a given "bucket_size" from the current provided date,
            either in forward direction or backward direction.

            E.g: For a "month" bucket if today is "25-11-2019 12:30:00 PM" , then:
                >> Previous slot range
                    start_date = "01-10-2019 12:00:00 AM"
                    end_date   = "31-10-2019 12:59:59 PM"

                >> Next slot range
                    start_date = "01-12-2019 12:00:00 AM"
                    end_date   = "31-12-2019 12:59:59 PM"
            '''
            if bucket_size == 'day':
                if prev:
                    end_date   = curr_date - timedelta(days=1)
                    start_date = end_date
                else:
                    start_date = curr_date + timedelta(days=1)
                    end_date   = start_date
            elif bucket_size == 'week':
                if prev:
                    end_date   = curr_date - timedelta(days=curr_date.isoweekday())
                    start_date = end_date - timedelta(days=6)
                else:
                    start_date = curr_date + timedelta(days=8-curr_date.isoweekday())
                    end_date   = start_date + timedelta(days=6)
            elif bucket_size == 'month':
                if prev:
                    end_date   = curr_date - timedelta(days=curr_date.day)
                    start_date = end_date - timedelta(days=end_date.day-1)
                else:
                    curr_month_remaining_days = calendar.monthrange(curr_date.year, curr_date.month)[1] - curr_date.day
                    start_date = curr_date + timedelta(days=curr_month_remaining_days+1)
                    end_date   = start_date + timedelta(days=calendar.monthrange(start_date.year, start_date.month)[1]-1)

            # Make sure that the time part of timestamp has proper offset
            start_date = start_date.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date   = end_date.replace(hour=23, minute=59, second=59, microsecond=999999)

            return start_date, end_date

        # Number of rows, and columns. Leads to matrix of size: per_page_rows x per_page_rows
        # Idea behind naming it "per_page_rows", was to allow scrolling of heatmap into next pages with subsequent daterange
        per_page_rows = 9
        # Get current localtime
        curr_timezone = timezone(timedelta(hours=5, minutes=30))
        curr_local_time = getCurrentTime().astimezone(curr_timezone)

        response_ds = []
        async with self.settings['pool'].acquire() as connection:
            for idx_row in range(per_page_rows):
                if idx_row == 0:
                    row_date_range = getDateRange(curr_local_time, prev=True)
                else:
                    row_date_range = getDateRange(row_date_range[0], prev=True)

                # Get users in the current slot that we will monitor
                current_timeperiod_users_ids = list(map(lambda row: row['user_id'], await connection.fetch(user_slot_query, *row_date_range)))

                # Prepare the DS that will help to form the dynamic UNION query
                agg_q_str, agg_q_args = [], [current_timeperiod_users_ids]

                # Aggergate all the query string (agg_q_str) and arguments (agg_q_args) that are progression of current time peiord
                for idx_col in range(per_page_rows):
                    # Get date-range
                    if idx_col == 0:
                        col_date_range = row_date_range
                    else:
                        col_date_range = getDateRange(col_date_range[0])

                    # Aggregate query only when the end-date of given date-range is less than "curr_local_time".
                    # The front-end code is also written such then when data is not there, then that particular box is not shown on heatmap
                    if col_date_range[1] < curr_local_time:
                        # Prepare "agg_q_str" and "agg_q_args"
                        agg_q_str.append(base_tracking_query % (idx_col, eg_hosttable_prefix, len(agg_q_args)+1, len(agg_q_args)+2, 1))
                        agg_q_args.extend(col_date_range)

                # Unionize queries and add ORDER clause, and get the result
                # ORDER clause is added to make sure that result is obtained in the expected date-order
                q = " UNION ".join(agg_q_str) + " ORDER BY idx_col;"
                results = await connection.fetch(q, *agg_q_args)

                # Append data in "response_ds"
                response_ds.append({
                    'date_range': [str(row_date_range[0]), str(row_date_range[1])],
                    'data': list(map(lambda x: x['count'], results))
                })

        return self.write_api_response(response_ds)


class ExamBasedAnalytics(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        action = self.get_argument('action')

        if action == 'freshdesk_question_error_types':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT ID, question_error_type FROM eg_freshdesk_l5_question_error_types;"
                res = await connection.fetch(q)
            response_ds = [(_['id'], _['question_error_type']) for _ in res]
            self.write_api_response(response_ds)


    @userAccessRoleManager
    async def post(self):
        action    = self.get_argument('action')

        if action == 'l0_signup_intent':
            from_date = self.get_body_argument('from_date')
            to_date   = self.get_body_argument('to_date')

            eg_hosttable_prefix = 1
            optional_q, optional_q_args = [], []

            # CASE: Date
            if from_date:
                q = 'date_created >= $%s' % (len(optional_q)+1)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'date_created <= $%s' % (len(optional_q)+1)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT MIN(date_created) as from_date, MAX(date_created) AS to_date
                    FROM eg_%s_payment_transactions
                    %s;
                    ''' % (eg_hosttable_prefix, mod_optional_q)
                result_daterange = await connection.fetchrow(q, *optional_q_args)

                if result_daterange['from_date'] and result_daterange['to_date']:
                    # Get date unit
                    date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])

                    # Get data
                    q = '''
                        SELECT DATE_TRUNC('%s', EU.date_created at time zone '-05:30')::TEXT AS truncated_date, L0.ID AS l0_id, COUNT(1), L0.exam_name AS l0_name
                        FROM eg_%s_users AS EU
                        INNER JOIN eg_exams AS L2 ON L2.ID = EU.signup_l2_intent
                        INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                        INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                        WHERE EU.date_created BETWEEN $1 AND $2
                        GROUP BY truncated_date, L0.ID
                        ORDER BY truncated_date;
                        ''' % (date_unit, eg_hosttable_prefix)
                    result_dataset = await connection.fetch(q, result_daterange['from_date'], result_daterange['to_date'])
                    result_dataset = [(_['truncated_date'], _['l0_id'], _['count'], _['l0_name']) for _ in result_dataset]
                else:
                    date_unit, result_dataset = None, []

            # Return response
            response_ds = {
                'data': result_dataset,
                'date_unit': date_unit
            }
            return self.write_api_response(response_ds)

        if action == 'get_l2_exam_rating_data':
            min_rating = float(self.get_body_argument('min_rating'))
            max_rating = float(self.get_body_argument('max_rating'))
            from_date = self.get_body_argument('from_date')
            to_date   = self.get_body_argument('to_date')
            l2_id = self.get_argument('l2_id', None)
            chart = self.get_argument('chart')

            optional_q, optional_q_args = [], []

            # CASE: Date
            if from_date:
                q = 'EALER.date_created >= $%s' % (len(optional_q)+3)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'EALER.date_created <= $%s' % (len(optional_q)+3)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)

            # CASE: l2_id
            if l2_id is not None:
                l2_id = int(l2_id)
                q = 'L2.ID=$%s' % (len(optional_q)+3)
                optional_q.append(q); optional_q_args.append(l2_id)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            if chart == 'pie':
                # "total_l2_exams_to_plot" will be present only in case of pie chart
                total_l2_exams_to_plot = self.get_body_argument('total_l2_exams_to_plot')

                async with self.settings['pool'].acquire() as connection:
                    # Get last update date
                    q = "SELECT last_update_date::TEXT FROM eg_analytics_l2_exam_rating ORDER BY ID DESC LIMIT 1;"
                    last_updated_date = await connection.fetchval(q)

                    # Get data
                    q = '''
                        SELECT L2.ID AS l2_id, L1.exam_name AS l1_name, L2.exam_name AS l2_name, COUNT(1) AS rating_count, AVG(EALER.user_rating)::FLOAT AS avg_rating
                        FROM eg_analytics_l2_exam_rating AS EALER
                        INNER JOIN eg_exams AS L2 ON L2.ID=EALER.l2_id
                        INNER JOIN eg_exams AS L1 ON L1.ID=L2.parent_id
                        WHERE user_rating BETWEEN $1 AND $2 %s
                        GROUP BY L2.ID, L1.ID
                        ORDER BY avg_rating DESC, rating_count DESC LIMIT %s;
                        ''' % (mod_optional_q, total_l2_exams_to_plot)
                    result_dataset = await connection.fetch(q, min_rating, max_rating, *optional_q_args)
                result_dataset = [(_['l2_id'], _['l1_name'], _['l2_name'], _['rating_count'], _['avg_rating']) for _ in result_dataset]
                # Return response
                response_ds = {
                    'data': result_dataset,
                    'last_updated_date': last_updated_date
                }
                self.write_api_response(response_ds)

            if chart == 'line':
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT MIN(EALER.date_created) as from_date, MAX(EALER.date_created) AS to_date
                        FROM eg_analytics_l2_exam_rating AS EALER
                        INNER JOIN eg_exams AS L2 ON L2.ID=EALER.l2_id
                        WHERE user_rating BETWEEN $1 AND $2 %s;
                        ''' % mod_optional_q
                    result_daterange = await connection.fetchrow(q, min_rating, max_rating, *optional_q_args)

                    if result_daterange['from_date'] and result_daterange['to_date']:
                        # Get date unit
                        date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])

                        # Get Data
                        q = '''
                            SELECT DATE_TRUNC('%s', EALER.date_created at time zone '-05:30')::TEXT AS truncated_date, AVG(EALER.user_rating)::FLOAT AS avg_rating
                            FROM eg_analytics_l2_exam_rating AS EALER
                            INNER JOIN eg_exams AS L2 ON L2.ID=EALER.l2_id
                            WHERE EALER.user_rating BETWEEN $1 AND $2 %s
                            GROUP BY truncated_date
                            ORDER BY truncated_date;
                            ''' % (date_unit, mod_optional_q)
                        result_dataset = await connection.fetch(q, min_rating, max_rating, *optional_q_args)
                        result_dataset = [(_['truncated_date'], _['avg_rating']) for _ in result_dataset]
                    else:
                        date_unit, result_dataset = None, []

                # Return response
                response_ds = {
                    'data': result_dataset,
                    'date_unit': date_unit
                }
                return self.write_api_response(response_ds)

        if action == 'l2_freshdesk_ticket_insight':
            '''
            Ticket status are stored in the form of integer keys in the table, which maps to the following values
                2 -> open
                3 -> pending
                4 -> resolved
                5 -> closed
            '''
            ticket_status = int(self.get_body_argument('ticket_status'))
            from_date = self.get_body_argument('from_date')
            to_date   = self.get_body_argument('to_date')
            question_error_type = self.get_argument('question_error_type')
            l2_id = self.get_argument('l2_id', None)
            chart = self.get_argument('chart')

            optional_q, optional_q_args = [], []

            # CASE: Date
            if from_date:
                q = 'EFTI.date_created >= $%s' % (len(optional_q)+2)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'EFTI.date_created <= $%s' % (len(optional_q)+2)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)

            # CASE: Qusetion_error_type
            if question_error_type:
                question_error_type = int(question_error_type)
                q = 'EFTI.l5_question_error_type_id = $%s' % (len(optional_q)+2)
                optional_q.append(q); optional_q_args.append(question_error_type)

            # CASE: L2 ID
            if l2_id is not None:
                l2_id = int(l2_id)
                q = 'L2.ID = $%s' % (len(optional_q)+2)
                optional_q.append(q); optional_q_args.append(l2_id)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            if chart == 'pie':
                async with self.settings['pool'].acquire() as connection:
                    # Get last update date
                    q = "SELECT last_update_date::TEXT FROM eg_freshdesk_ticket_insight ORDER BY ID DESC LIMIT 1;"
                    earliest_last_update = await connection.fetchval(q)

                    # Get data
                    q = '''
                        SELECT L2.ID AS l2_id, L1.exam_name AS l1_name, L2.exam_name AS l2_name, COUNT(1) AS total_ticket
                        FROM eg_freshdesk_ticket_insight AS EFTI
                        INNER JOIN eg_tests AS L5 ON L5.ID = EFTI.l5_id
                        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                        INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                        INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                        WHERE EFTI.freshdesk_ticket_status = $1 %s
                        GROUP BY L2.ID, L1.ID
                        ORDER BY total_ticket DESC;
                        ''' % mod_optional_q
                    result_dataset = await connection.fetch(q, ticket_status, *optional_q_args)
                    result_dataset = [(_['total_ticket'], _['l1_name'], _['l2_name'], _['l2_id']) for _ in result_dataset]
                # Return response
                response_ds = {
                    'data': result_dataset,
                    'earliest_last_update': earliest_last_update
                }
                return self.write_api_response(response_ds)

            if chart == 'line':
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT MIN(EFTI.date_created) as from_date, MAX(EFTI.date_created) AS to_date
                        FROM eg_freshdesk_ticket_insight AS EFTI
                        INNER JOIN eg_tests AS L5 ON L5.ID = EFTI.l5_id
                        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                        INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                        WHERE EFTI.freshdesk_ticket_status = $1 %s;
                        ''' % mod_optional_q
                    result_daterange = await connection.fetchrow(q, ticket_status, *optional_q_args)

                    if result_daterange['from_date'] and result_daterange['to_date']:
                        # Get date unit
                        date_unit = getDateUnitUsingDaysgap(None, [result_daterange['from_date'], result_daterange['to_date']])

                        # Get data
                        q = '''
                            SELECT DATE_TRUNC('%s', EFTI.date_created at time zone '-05:30')::TEXT AS truncated_date, COUNT(1) AS total_ticket
                            FROM eg_freshdesk_ticket_insight AS EFTI
                            INNER JOIN eg_tests AS L5 ON L5.ID = EFTI.l5_id
                            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                            INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                            WHERE EFTI.freshdesk_ticket_status = $1 %s
                            GROUP BY truncated_date
                            ORDER BY truncated_date;
                            ''' % (date_unit, mod_optional_q)
                        result_dataset = await connection.fetch(q, ticket_status, *optional_q_args)
                        result_dataset = [(_['truncated_date'], _['total_ticket']) for _ in result_dataset]
                    else:
                        date_unit, result_dataset = None, []

                # Return response
                response_ds = {
                    'data': result_dataset,
                    'date_unit': date_unit
                }
                return self.write_api_response(response_ds)
