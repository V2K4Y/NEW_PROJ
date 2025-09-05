from base64 import urlsafe_b64decode
import os
from datetime import datetime, timedelta
from dateutil import tz
from urllib.parse import urlencode

import tornado.ioloop
from tornado.web import authenticated, escape

from settings import seo_transform, userTestAccessEligibility, getWhitelabelClientMediaLocation, sanitizePhoneNo, checkTestAlreadySubmittedForDelayedShowResultClients, getCurrentTime, checkTestReportAccessRestrictionByOtherUser, evaluateSubmittedTest, getDeviceIdsUsingXDAHeaders

from .base import BaseHandler, privdomainauthenticated
from .sso_utils import crossDomainCookie_DELETE, autoLoginSignupSSO
from .api import getPackageDetails

##############################################
# Daily News

class DailyNews(BaseHandler):
    def get(self):
        if self.isMobile():
            # Render React code for iOS mWeb
            self.render("../static/react_frontend_shaman/index.html", r_data=self.eg_hosttable_meta)
        else:
            self.render("daily_news.html", r_data=self.eg_hosttable_meta)


##############################################
# Daily Current Affairs

class CurrentAffairs(BaseHandler):
    def get(self):
        if self.isMobile():
            # Render React code for iOS mWeb
            self.render("../static/react_frontend_shaman/index.html", r_data=self.eg_hosttable_meta)
        else:
            self.render("current_affairs.html", r_data=self.eg_hosttable_meta)

class CurrentAffairSingle(BaseHandler):
    def get(self):
        if self.isMobile():
            self.render("mobile/current_affair_single.html", r_data=self.eg_hosttable_meta)
        else:
            self.render("current_affair_single.html", r_data=self.eg_hosttable_meta)


##############################################
# Login / Signup / Logout


class Login(BaseHandler):
    async def get(self):
        # If user already logged in, redirect to homepage
        if self.current_user is not None:
            if self.get_argument('next', None) is not None:
                return self.redirect(self.get_argument('next'))
            else:
                return self.redirect("/")
        # login.js will take care of any 'next' argument appended in url
        if self.isMobile():
            if self.eg_hosttable_prefix == 1006:
                return self.render('cdi_zaossa/mobile/login.html', r_data=self.eg_hosttable_meta)
            else:
                r_data = self.eg_hosttable_meta
                if self.isMobile() == 'ios':
                    async with self.settings['pool'].acquire() as connection:
                        q = 'SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;'
                        ft_ios_google_login = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_ios_google_login')
                    r_data.update({'ft_ios_google_login': ft_ios_google_login})
                
                if self.isMobile() == 'android':
                    android_package_data = self.get_cookie('android_package_ds', None)
                    android_package_ds = dict()
                    if android_package_data:
                        android_package_data = escape.json_decode(android_package_data)
                        android_package_ds['device_name'] = 'android'
                        android_package_ds['android_app_package_name'] = android_package_data[0]
                        android_package_ds['android_app_version'] = android_package_data[1]
                        async with self.settings['pool'].acquire() as connection:
                            xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile(), android_package_ds)
                            android_package_version_id = xda_device_ids_ds['android_app_package_version_id']
                            if android_package_version_id is not None:
                                q = '''
                                    SELECT social_signin_credentials
                                    FROM eg_android_app_packages AS EAAP
                                    INNER JOIN eg_android_app_package_versions AS EAAPV ON EAAPV.app_package_id = EAAP.ID
                                    WHERE EAAPV.ID=$1;
                                    '''
                                social_signin_credentials_raw = await connection.fetchval(q, android_package_version_id)
                            if social_signin_credentials_raw:
                                social_signin_credentials = escape.json_decode(social_signin_credentials_raw)
                            if social_signin_credentials.get('google_client_id'):
                                r_data.update({'ft_android_google_login': social_signin_credentials['google_client_id']})

                if self.get_argument("pwa", None):
                    '''
                    Temporary solution to hide header & footer when login page is opened.
                    This approach was opted after facing below problems:
                        1. If cookie was set on frontend, then after 2nd page load, header & footer is getting removed
                        2. If cookie was set on another proxy page before we land to login page, then PWA app UI shows URL bar temporarily

                    Note: If "pwa" in query argument is expected to show this behaviour on all URLs, then this logic needs to be written in "BaseHandler" defined in base.py.
                          Currently the first URL was login page in PWA, hence its only defined here because for later navigations the cookie gets set anyway.
                    '''
                    r_data = {**self.eg_hosttable_meta, 'hide_footer': True, 'hide_header_menu_and_popup': True}
                return self.render("mobile/login.html", r_data=r_data)
        else:
            if self.eg_hosttable_prefix == 1006:
                return self.render('cdi_zaossa/login.html', r_data=self.eg_hosttable_meta)
            else:
                return self.render("login.html", r_data=self.eg_hosttable_meta)


class Signup(BaseHandler):
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            # If user already logged in, redirect to homepage
            if self.current_user is not None:
                '''
                Below code is used to prevent the redirection on homepage page instead of target page
                due to the issue in third party tool (like MS Excel 2010).
                '''
                if self.get_argument('next', None) is not None:
                    return self.redirect(self.get_argument('next'))
                else:
                    return self.redirect("/")
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;'
                db_result_check_signup_disabled = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_disable_signup')
            if db_result_check_signup_disabled:
                current_url = self.request.uri
                # Replace the base url with login
                url = current_url.replace(current_url.split('?')[0], "/login")
                return self.redirect(url)
            # signup.js will take care of any 'next' argument appended in url
            if self.isMobile():
                r_data = self.eg_hosttable_meta
                if self.isMobile() == 'ios':
                    async with self.settings['pool'].acquire() as connection:
                        q = 'SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;'
                        ft_ios_google_login = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_ios_google_login')
                    r_data.update({'ft_ios_google_login': ft_ios_google_login})
                    
                if self.isMobile() == 'android':
                    android_package_data = self.get_cookie('android_package_ds', None)
                    android_package_ds = dict()
                    if android_package_data:
                        android_package_data = escape.json_decode(android_package_data)
                        android_package_ds['device_name'] = 'android'
                        android_package_ds['android_app_package_name'] = android_package_data[0]
                        android_package_ds['android_app_version'] = android_package_data[1]

                        async with self.settings['pool'].acquire() as connection:
                            xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile(), android_package_ds)
                            android_package_version_id = xda_device_ids_ds['android_app_package_version_id']
                            if android_package_version_id is not None:
                                q = '''
                                    SELECT social_signin_credentials
                                    FROM eg_android_app_packages AS EAAP
                                    INNER JOIN eg_android_app_package_versions AS EAAPV ON EAAPV.app_package_id = EAAP.ID
                                    WHERE EAAPV.ID=$1;
                                    '''
                                social_signin_credentials_raw = await connection.fetchval(q, android_package_version_id)
                                if social_signin_credentials_raw:
                                    social_signin_credentials = escape.json_decode(social_signin_credentials_raw)
                                    if social_signin_credentials.get('google_client_id'):
                                        r_data.update({'ft_android_google_login': social_signin_credentials['google_client_id']})
                self.render("mobile/signup.html", r_data=r_data)
            else:
                self.render("signup.html", r_data=self.eg_hosttable_meta)

        elif action == 'get_login_singup_features':
            version = self.get_argument('version', None)
            response_data = dict()
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);"
                db_result_client_features = await connection.fetch(q, self.eg_hosttable_prefix, ['ft_login_signup_tag_line_heading', 'otp_delivery_method', 'signup_form_fields', 'ft_allow_signup_customisation'])

                client_features = dict()
                for row in db_result_client_features:
                    client_features[row['meta_key']] = row['meta_value']
                
                ''' 
                    Values assigned to 'enabled_sms_provider' for following:
                        # If sms service proivder is enabled then '1' is sent in api response for sending OTP over Phone.
                        # If bypass otp is selected or email is not required then '3' is sent in api response for signup without verification.
                        # If sms service proivder is disabled and email is required then '2' is sent in api response for sending OTP over mail.
                '''
                response_data['enabled_sms_provider'] =  2
                if client_features.get('otp_delivery_method') in ['1', '4']:    # 1 for custom SMS and 4 for edugorilla SMS provider
                    response_data['enabled_sms_provider'] =  1
                elif client_features.get('otp_delivery_method') == '3': # Bypass OTP is selected
                    response_data['enabled_sms_provider'] =  3

                if client_features.get('signup_form_fields') and client_features.get('ft_allow_signup_customisation'):
                    field = escape.json_decode(client_features['signup_form_fields'])
                    if field[1][3] == False and response_data['enabled_sms_provider'] == 2:
                        response_data['enabled_sms_provider'] = 3
                    elif version is not None and field[2][3] == False and response_data['enabled_sms_provider'] == 1:
                        response_data['enabled_sms_provider'] = 2

                if client_features.get('signup_form_fields') and client_features.get('ft_allow_signup_customisation'):
                    if version is not None:
                        response_data['signup_form_fields'] = client_features['signup_form_fields']
                    else:
                        # We are making phone number mandatory in all cases to facilitate android backward compatibility
                        field = escape.json_decode(client_features['signup_form_fields'])
                        field[2][3] = True
                        response_data['signup_form_fields'] = escape.json_encode(field)

                else:
                    q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                    signup_fields_keys_data = await connection.fetchval(q,'default_signup_form_fields')
                    response_data['signup_form_fields'] = signup_fields_keys_data
                
                if client_features.get('ft_login_signup_tag_line_heading'):
                    response_data['tag_line'] = client_features['ft_login_signup_tag_line_heading']

                if not client_features.get('ft_login_signup_tag_line_heading') or (client_features.get('ft_login_signup_tag_line_heading') and not escape.json_decode(client_features['ft_login_signup_tag_line_heading']).get('tag_line')):
                    q = "SELECT key_value FROM eg_cached_data_per_portal WHERE origin_wl_id = $1 AND key_name = $2;"
                    db_result_exams_count = await connection.fetchval(q, self.eg_hosttable_prefix, 'total_exams')
                    if db_result_exams_count is None:
                        q = "SELECT COUNT(1) FROM eg_%s_exam_subscription WHERE level = 2;" % self.eg_hosttable_prefix
                        db_result_exams_count = await connection.fetchval(q)
                    if db_result_exams_count:
                        response_data['total_exams'] = db_result_exams_count
                return self.write_api_response(response_data)

class Logout(BaseHandler):
    @authenticated
    async def get(self):
        ############################################################
        await self.logout_current_user()
        # If sso was enabled delete the cross domain cookie as well. Otherwise even though "test-series" cookie is expired,
        # cross domain cookie will automatically login the user again
        ft_allow_sso = False
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT ft_allow_sso FROM eg_whitelabel_clients WHERE ID = $1;"
            ft_allow_sso = await connection.fetchval(q, self.eg_hosttable_prefix)
        
        if ft_allow_sso:
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT client_login_cookie_name FROM eg_oauth2_clients WHERE origin_wl_id=$1;"
                client_login_cookie_name = await connection.fetchval(q, self.eg_hosttable_prefix)
            crossDomainCookie_DELETE(self, client_login_cookie_name)
        ############################################################
        if self.x_device_auth_mech == 'header_based':
            self.write_api_response(1)
        else:
            # redirects are significant for only browser based devices
            self.redirect("/")


##############################################
# Navigation from landing to e-catalog

class HomePage(BaseHandler):
    async def get(self):
        data = {
            'homepage_black_strip_path': '/%s/%s.json' % (os.getenv('HOMEPAGE_BLACK_STRIP_PATH'), self.eg_hosttable_prefix)
        }

        async with self.settings['pool'].acquire() as connection:
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
            db_result_homepage_customization_data = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_homepage_customization')
            active_template = escape.json_decode(db_result_homepage_customization_data)[0] if db_result_homepage_customization_data else '1'
            q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id = $1 AND meta_key = $2;"
            homepage_page_meta_desc = await connection.fetchval(q, self.eg_hosttable_prefix, 'homepage_meta_desc')

        if self.isMobile():
            if self.eg_hosttable_prefix == 369:
                return self.render('cdi_iprep/mobile/homepage_new.html', data= data, r_data=self.eg_hosttable_meta)
            elif self.eg_hosttable_prefix == 1006:
                return self.render('cdi_zaossa/mobile/homepage_new.html', data= data, r_data=self.eg_hosttable_meta)
            elif self.eg_hosttable_prefix == 3071:
                return self.render('cdi_xseedclasses/homepage_new.html', data= data, r_data=self.eg_hosttable_meta)
            else:
                if active_template in ['2', '3', '4', '5', '6']:
                    return self.render('mobile/homepage_template_2_iframe.html', r_data={**self.eg_hosttable_meta, **{'homepage_meta_desc' : homepage_page_meta_desc}})
                else:
                    return self.render('mobile/homepage_new.html', data= data, r_data={**self.eg_hosttable_meta, **{'homepage_meta_desc' : homepage_page_meta_desc}})
        else:
            if self.eg_hosttable_prefix == 369:
                return self.render('cdi_iprep/homepage_new.html', data= data, r_data=self.eg_hosttable_meta)
            elif self.eg_hosttable_prefix == 1006:
                return self.render('cdi_zaossa/homepage_new.html', data= data, r_data=self.eg_hosttable_meta)
            elif self.eg_hosttable_prefix == 3071:
                return self.render('cdi_xseedclasses/homepage_new.html', data= data, r_data=self.eg_hosttable_meta)
            else:
                if active_template in ['2', '3', '4', '5', '6']:
                    return self.render('homepage_template_2_iframe.html', r_data={**self.eg_hosttable_meta, **{'homepage_meta_desc' : homepage_page_meta_desc}})
                else:
                    return self.render('homepage_new.html', data= data, r_data={**self.eg_hosttable_meta, **{'homepage_meta_desc' : homepage_page_meta_desc}})

class ECatalog_L0Single(BaseHandler):
    async def get(self, L0_name, L0_id):
        # This db call is solely to satisfy the apetite of breadcrumbs and for meta tags.
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT COALESCE(LL0.exam_name, L0.exam_name) AS exam_name, COUNT(1) AS l5_count
                    FROM eg_exams AS L0
                    INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                    INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.id
                    INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.id
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    LEFT JOIN eg_sections AS L4 ON L4.exam_id = L2.id
                    LEFT JOIN eg_tests AS L5 ON L5.section_id = L4.id
                    LEFT JOIN eg_test_meta AS L5_META ON L5_META.id = L5.id AND L5_META.visibility = 9
                    WHERE L0.level = 0 AND L0.id = $1
                    GROUP BY L0.exam_name, LL0.exam_name;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetchrow(q, int(L0_id))
        if res:
            if seo_transform(res['exam_name']) == L0_name.lower():
                data = { 
                    'L0_name': res['exam_name'],
                    'L5_count': res['l5_count'],
                    'L0_id': L0_id,
                    'current_year': datetime.now().year
                }
            else: # This will get triggered when url doesn't match with seo_transform output
                redirect_url = "/exams/%s/%s" % (seo_transform(res['exam_name']), L0_id)
                return self.redirect(redirect_url) # Redirecting to correct seo_transform url

            if self.isMobile():
                # L0 page is currently not supported by React so if it is opened, we need to show header and footer as there could be a 'pextn' cookie that hides these elements
                if self.eg_hosttable_prefix == 3071:
                    self.render('cdi_xseedclasses/ecatalog_L0Single.html', data=data, r_data=self.eg_hosttable_meta)
                else:
                    r_data = {**self.eg_hosttable_meta, **{'hide_header_menu_and_popup': False, 'hide_footer': False}}
                    self.render('mobile/ecatalog_L0Single.html', data=data, r_data=r_data)
            else:
                if self.eg_hosttable_prefix == 369:
                    self.render('cdi_iprep/ecatalog_L0Single.html', data=data, r_data=self.eg_hosttable_meta)
                elif self.eg_hosttable_prefix == 3071:
                    self.render('cdi_xseedclasses/ecatalog_L0Single.html', data=data, r_data=self.eg_hosttable_meta)
                else:
                    self.render('ecatalog_L0Single.html', data=data, r_data=self.eg_hosttable_meta)
        else:
            return self.settings['default_handler_class'].get(self) # Explicitly generating 404 page

class ECatalog_L1Single(BaseHandler):
    async def get(self, L1_id):
        # This db call is solely to satisfy the apetite of breadcrumbs.
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT L0.ID AS L0_id, COALESCE(LL0.exam_name, L0.exam_name) AS L0_name, COALESCE(LL1.exam_name, L1.exam_name) AS L1_name, COUNT(L5.ID) AS L5_count
                    FROM eg_exams AS L0
                    INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                    INNER JOIN eg_exams AS L1 ON L0.ID = L1.parent_id
                    INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                    INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    LEFT JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
                    LEFT JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    LEFT JOIN eg_test_meta AS L5_META ON L5_META.ID = L5.ID AND L5_META.visibility = 9
                    WHERE L1.ID = $1
                    GROUP BY L0.ID, L0.exam_name, L1.exam_name, LL0.exam_name, LL1.exam_name;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetchrow(q, int(L1_id))
                self.settings['log'].info(" ## DB_CALL: To get breadcrumb data for L1_id: %s" % L1_id)

        if not res: # Checking whether L1 with given L1_id exists or not
            return self.settings['default_handler_class'].get(self) # Explicitly generating 404 page if no res is found.

        data = {
            'L0_id': res['l0_id'],
            'L0_url': seo_transform(res['l0_name']),
            'L0_name': res['l0_name'],
            'L1_id': L1_id,
            'L1_name': res['l1_name'],
            'L5_count': res['l5_count'],
            'current_year': datetime.now().year
        }
        if self.isMobile():
            if self.eg_hosttable_prefix == 369:
                self.render('cdi_iprep/mobile/ecatalog_L1Single.html', data=data, r_data=self.eg_hosttable_meta)
            elif self.eg_hosttable_prefix == 3071:
                self.render('cdi_xseedclasses/ecatalog_L1Single.html', data=data, r_data=self.eg_hosttable_meta)
            else:
                # L1 page is currently not supported by React so if it is opened, we need to show header and footer as there could be a 'pextn' cookie that hides these elements
                r_data = {**self.eg_hosttable_meta, **{'hide_header_menu_and_popup': False, 'hide_footer': False}}
                self.render('mobile/ecatalog_L1Single.html', data=data, r_data=r_data)
        else:
            if self.eg_hosttable_prefix == 369:
                self.render('cdi_iprep/ecatalog_L1Single.html', data=data, r_data=self.eg_hosttable_meta)
            elif self.eg_hosttable_prefix == 3071:
                self.render('cdi_xseedclasses/ecatalog_L1Single.html', data=data, r_data=self.eg_hosttable_meta)
            else:
                self.render('ecatalog_L1Single.html', data=data, r_data=self.eg_hosttable_meta)


class ECatalog_L2Single(BaseHandler):
    async def get(self, L2_id):
        # This db call is solely to satisfy the apetite of breadcrumbs.
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT L0.ID AS l0_id, COALESCE(LL0.exam_name, L0.exam_name) AS l0_name,
                           L1.ID AS l1_id, COALESCE(LL1.exam_name, L1.exam_name) AS l1_name, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name,
                           L2.seo_page_title, L2.seo_exam_name, LL2.meta_tag_data
                    FROM eg_exams AS L2
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                    WHERE L2.ID = $1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetchrow(q, int(L2_id))
                self.settings['log'].info(" ## DB_CALL: To get breadcrumb data for L2_id: %s" % L2_id)
        file_abspath = "/%s/%s/%s.json" % (os.getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH"), self.eg_hosttable_prefix, L2_id)
        priv_file_abspath = "/%s/%s/%s.json" % (os.getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH"), os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'), L2_id)

        if not res: # Checking whether L2 with given L2_id exists or not
            return self.settings['default_handler_class'].get(self) # Explicitly generating 404 page if no res is found.

        data = {
            'L0_id': res['l0_id'],
            'L0_url': seo_transform(res['l0_name']),
            'L0_name': res['l0_name'],
            'L1_id': res['l1_id'],
            'L1_name': res['l1_name'],
            'L1_url': '/ecatalog/%s/%s' % (res['l1_id'], seo_transform(res['l1_name'])),
            'L2_id': L2_id,
            'L2_name': res['l2_name'],
            'seo_page_title': None,
            'seo_l2_name': res['seo_exam_name'],
            'meta_tag_data': None,
            'L2Single_desc_path': file_abspath,
            'priv_L2Single_desc_path': priv_file_abspath,
            'current_year': datetime.now().year
        }
        # Process meta_tag_data
        meta_tag_data = escape.json_decode(res['meta_tag_data']) if res['meta_tag_data'] else None
        data['meta_tag_data'] = meta_tag_data.get('html_meta_string') if meta_tag_data else None

        # Determine seo_page_title
        if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
            data['seo_page_title'] = res['seo_page_title']
        else:
            data['seo_page_title'] = meta_tag_data.get('seo_title') if meta_tag_data else None

        if self.eg_hosttable_prefix == 489:
            data['seo_l2_name'] = res['l2_name']       # Replace seo_exam_name to exam_name

        if self.isMobile():
            if self.eg_hosttable_prefix == 369:
                self.render('cdi_iprep/mobile/ecatalog_L2Single.html', data=data, r_data=self.eg_hosttable_meta)
            elif self.eg_hosttable_prefix == 1006:
                self.render('cdi_zaossa/mobile/ecatalog_L2Single.html', data=data, r_data=self.eg_hosttable_meta)
            else:
                # If 'old_mweb_page' argument is present in the url, then render the mWeb URL else render the React code for iOS mWeb
                if self.get_argument('old_mweb_page', None):
                    self.render('mobile/ecatalog_L2Single.html', data=data, r_data=self.eg_hosttable_meta)
                else:
                    self.render('../static/react_frontend_shaman/index.html', data=data, r_data=self.eg_hosttable_meta)
        else:
            if self.eg_hosttable_prefix == 369:
                self.render('cdi_iprep/ecatalog_L2Single.html', data=data, r_data=self.eg_hosttable_meta)
            elif self.eg_hosttable_prefix == 1006:
                self.render('cdi_zaossa/ecatalog_L2Single.html', data=data, r_data=self.eg_hosttable_meta)
            else:
                self.render('ecatalog_L2Single.html', data=data, r_data=self.eg_hosttable_meta)


class ECatalog_L0_Page(BaseHandler):
    async def get(self):
        action = self.get_argument('action', None)
        
        if action is None:
            self.render('ecatalog_L0_Page.html',  r_data=self.eg_hosttable_meta)
        elif action == 'get_l0_data': 
            type = self.get_argument('type', None)
            async with self.settings['pool'].acquire() as connection:
                if type == 'mega':
                    package_id = self.get_argument('ts_pack_id', None)
                    q = '''
                        SELECT DISTINCT(L0.ID), COALESCE(LL0.exam_name, L0.exam_name) AS exam_name
                        FROM  eg_examid_package_map_theoretical AS EEPMT 
                        inner join eg_exams AS L0 ON L0.ID  = EEPMT.exam_id AND L0.level = 0
                        INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                        WHERE EEPMT.package_id = $1
                        ''' % self.eg_hosttable_prefix
                    res = await connection.fetch(q, int(package_id))
                else:
                    l0_data_q = '''
                        SELECT L0.ID, COALESCE(LL0.exam_name, L0.exam_name) AS exam_name
                        FROM eg_exams AS L0
                        INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                        WHERE L0.level = 0
                        GROUP BY L0.ID, L0.exam_name, LL0.exam_name;
                        ''' % self.eg_hosttable_prefix
                    res = await connection.fetch(l0_data_q)
            data = list()
            if res:
                for x in res:
                    data.append({
                        'id': x['id'],
                        'name': x['exam_name']
                    })
            self.write_api_response(data)


class CampaignLandingPage(BaseHandler):
    @privdomainauthenticated
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            exam_id = int(self.get_argument('exam_id'))
            package_names = list()
            # Default rating value
            rating_value = 4.83
            # Get exam name 
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT id FROM eg_sections WHERE exam_id = $1 AND LEVEL = 3 LIMIT 1;"
                l3_id = await connection.fetchval(q, exam_id)
                # Get db result
                _, _, db_result_package_ts, db_result_package_pi, db_result_book_details, db_result_video_courses, db_result_ebook_courses, db_result_live_class_courses = await getPackageDetails(self, '2', l3_id)
                q = "SELECT exam_name FROM eg_exams WHERE ID = $1;"
                exam_name = await connection.fetchval(q, exam_id)
            # Append package name if available to concatenate
            if db_result_package_ts: package_names.append("Test Series")
            if db_result_book_details: package_names.append("Books")
            if db_result_package_pi: package_names.append("Mock Interviews")
            # Prepare DS for OG required data 
            og_usefull_ds = {
                "exam_name": exam_name,
                "bundle_package_name": ' + '.join(package_names),
                "qualified_user_count": round((rating_value * 100 + 100) * 1.5),
                "rating": rating_value
            }

            rdata = self.eg_hosttable_meta
            rdata['og_data'] = og_usefull_ds
            r_data = {**rdata, **{'hide_header_menu_and_popup': True, 'hide_footer': True}}
            if self.isMobile():
                self.render('mobile/campaign_landing_page.html', r_data=r_data)
            else:
                self.render('campaign_landing_page.html', r_data=r_data)

        elif action == 'get_details':
            exam_id = int(self.get_argument('exam_id'))

            response_ds = dict()
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT id FROM eg_sections WHERE exam_id = $1 AND LEVEL = 3 LIMIT 1;"
                l3_id = await connection.fetchval(q, exam_id)

                _, ts_package_bundle_id, db_result_package_ts, db_result_package_pi, db_result_book_details, db_result_video_courses, db_result_ebook_courses, db_result_live_class_courses = await getPackageDetails(self, '2', l3_id)

                if db_result_package_ts:
                    db_result_package_ts = list(filter(lambda db_row: db_row['bundle_id'] == ts_package_bundle_id, db_result_package_ts))
                    response_ds['package_ts'] = [[_['pack_name'], _['description'], _['pack_curr_price'], _['pack_orig_price'], _['validity'], _['id']] for _ in db_result_package_ts]

                if db_result_package_pi:
                    response_ds['package_pi'] = [[_['id'], _['pi_sessions_count'], _['curr_price'], _['orig_price']] for _ in db_result_package_pi]

                if db_result_book_details:
                    # Here we hard code the actual price of the book by adding 100 in book_price. We follow this idea because at this time we have only current_price of the book.
                    response_ds['book_details'] = [[_['id'], '%s %s' % (_['book_title'], _['book_subtitle']), _['curr_price'], _['all_img_links'], _['orig_price']] for _ in db_result_book_details]

                # Get tests count and total questions count grouped by L3.
                l3_data_q = '''
                    SELECT L2.exam_name AS l2_name, L3.section_name AS l3_name, EGLT.tag_name_1 AS l3_tag_name_in_eng, COUNT(L5.ID) AS test_count, SUM(ETM.total_question_count) AS total_questions, ETM.lang_supported
                    FROM eg_exams AS L2
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    LEFT JOIN eg_l3_tag_name_mapping AS ELTNM ON ELTNM.l3_id = L3.ID
                    LEFT JOIN eg_l3_tags AS EGLT ON EGLT.ID = ELTNM.l3_tag_id
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_%s_section_subscription AS SS_L4 ON SS_L4.ID = L4.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    INNER JOIN eg_test_meta AS ETM ON L5.ID = ETM.ID
                    WHERE ETM.visibility = 9 AND L2.ID = $1 AND L4.origin_wl_id = $2
                    GROUP BY L2.ID, L3.ID, EGLT.tag_name_1, ETM.lang_supported;
                    ''' % self.eg_hosttable_prefix
                db_result_l3_data = await connection.fetch(l3_data_q, exam_id, self.eg_hosttable_prefix)

            response_ds['l3_data'] = dict()
            if db_result_l3_data:
                # As we are grouping be lang_supported in our query, it is possible that we get multiple rows for a single L3 
                # To deal with that problem we are doing restructing as below. In which each l3_name will be a key in response_ds['l3_data'] dictionary
                # And it's value will be an array holding data of that particular L3
                response_ds['l2_name'] = db_result_l3_data[0]['l2_name']
                for row in db_result_l3_data:
                    if row['l3_name'] not in response_ds['l3_data']:
                        response_ds['l3_data'][row['l3_name']] = [row['l3_name'], row['test_count'], row['total_questions'], row['l3_tag_name_in_eng'], escape.json_decode(row['lang_supported'])]
                    else:
                        response_ds['l3_data'][row['l3_name']][1] += row['test_count']
                        if row['total_questions'] is not None:
                            response_ds['l3_data'][row['l3_name']][2] += row['total_questions']
                        # We append language code only if it is not already present in the array.
                        for lang in escape.json_decode(row['lang_supported']):
                            response_ds['l3_data'][row['l3_name']][4].append(lang) if lang not in response_ds['l3_data'][row['l3_name']][4] else response_ds['l3_data'][row['l3_name']][4]

                response_ds['l3_data'] = list(response_ds['l3_data'].values())
            self.write_api_response(response_ds)

        else:
            return self.settings['default_handler_class'].get(self)

class CampaignNewLandingPage(BaseHandler):
    @privdomainauthenticated
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            exam_id = int(self.get_argument('exam_id'))
            package_names = list()
            # Default rating value
            rating_value = 4.83
            # Get exam name 
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT id FROM eg_sections WHERE exam_id = $1 AND LEVEL = 3 LIMIT 1;"
                l3_id = await connection.fetchval(q, exam_id)
                # Get db result
                _, _, db_result_package_ts, db_result_package_pi, db_result_book_details, db_result_video_courses, db_result_ebook_courses, db_result_live_class_courses = await getPackageDetails(self, '2', l3_id)
                q = "SELECT exam_name FROM eg_exams WHERE ID = $1;"
                exam_name = await connection.fetchval(q, exam_id)
            # Append package name if available to concatenate
            if db_result_package_ts: package_names.append("Test Series")
            if db_result_book_details: package_names.append("Books")
            if db_result_package_pi: package_names.append("Mock Interviews")
            # Prepare DS for OG required data 
            og_usefull_ds = {
                "exam_name": exam_name,
                "bundle_package_name": ' + '.join(package_names),
                "qualified_user_count": round((rating_value * 100 + 100) * 1.5),
                "rating": rating_value
            }

            rdata = self.eg_hosttable_meta
            rdata['og_data'] = og_usefull_ds
            r_data = {**rdata, **{'hide_header_menu_and_popup': True, 'hide_footer': True}}
            self.render('campaign_page_new.html', r_data=r_data)

        elif action == 'get_details':
            exam_id = int(self.get_argument('exam_id'))

            response_ds = dict()
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT id FROM eg_sections WHERE exam_id = $1 AND LEVEL = 3 LIMIT 1;"
                l3_id = await connection.fetchval(q, exam_id)

                _, ts_package_bundle_id, db_result_package_ts, db_result_package_pi, db_result_book_details, db_result_video_courses, db_result_ebook_courses, db_result_live_class_courses = await getPackageDetails(self, '2', l3_id)

                if db_result_package_ts:
                    db_result_package_ts = list(filter(lambda db_row: db_row['bundle_id'] == ts_package_bundle_id, db_result_package_ts))
                    response_ds['package_ts'] = [[_['pack_name'], _['description'], _['pack_curr_price'], _['pack_orig_price'], _['validity'], _['id']] for _ in db_result_package_ts]

                if db_result_package_pi:
                    PI_SESSIONS_ACTUAL_AND_CURR_PRICE_DIFF = {
                        1: 300,
                        3: 800,
                        5: 1300
                    }
                    response_ds['package_pi'] = [[_['id'], _['pi_sessions_count'], _['curr_price'], (PI_SESSIONS_ACTUAL_AND_CURR_PRICE_DIFF[_['pi_sessions_count']] + _['curr_price'])] for _ in db_result_package_pi]

                if db_result_book_details:
                    # Here we hard code the actual price of the book by adding 100 in book_price. We follow this idea because at this time we have only current_price of the book.
                    response_ds['book_details'] = [[_['id'], '%s %s' % (_['book_title'], _['book_subtitle']), _['curr_price'], _['all_img_links'], _['orig_price']] for _ in db_result_book_details]

                # Get tests count and total questions count grouped by L3.
                l3_data_q = '''
                    SELECT L2.exam_name AS l2_name, L3.section_name AS l3_name, COUNT(L5.ID) AS test_count, SUM(ETM.total_question_count) AS total_questions, ETM.lang_supported
                    FROM eg_exams AS L2
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    LEFT JOIN eg_l3_tag_name_mapping AS ELTNM ON ELTNM.l3_id = L3.ID
                    LEFT JOIN eg_l3_tags AS EGLT ON EGLT.ID = ELTNM.l3_tag_id
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_%s_section_subscription AS SS_L4 ON SS_L4.ID = L4.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    INNER JOIN eg_test_meta AS ETM ON L5.ID = ETM.ID
                    WHERE ETM.visibility = 9 AND L2.ID = $1 AND L4.origin_wl_id = $2
                    GROUP BY L2.ID, L3.ID, l3_tag, ETM.lang_supported;
                    ''' % self.eg_hosttable_prefix
                db_result_l3_data = await connection.fetch(l3_data_q, exam_id, self.eg_hosttable_prefix)

            response_ds['l3_data'] = dict()
            if db_result_l3_data:
                # As we are grouping be lang_supported in our query, it is possible that we get multiple rows for a single L3 
                # To deal with that problem we are doing restructing as below. In which each l3_name will be a key in response_ds['l3_data'] dictionary
                # And it's value will be an array holding data of that particular L3
                response_ds['l2_name'] = db_result_l3_data[0]['l2_name']
                for row in db_result_l3_data:
                    if row['l3_name'] not in response_ds['l3_data']:
                        response_ds['l3_data'][row['l3_name']] = [row['l3_name'], row['test_count'], row['total_questions'], row['l3_tag'], escape.json_decode(row['lang_supported'])]
                    else:
                        response_ds['l3_data'][row['l3_name']][1] += row['test_count']
                        if row['total_questions'] is not None:
                            response_ds['l3_data'][row['l3_name']][2] += row['total_questions']
                        # We append language code only if it is not already present in the array.
                        for lang in escape.json_decode(row['lang_supported']):
                            response_ds['l3_data'][row['l3_name']][4].append(lang) if lang not in response_ds['l3_data'][row['l3_name']][4] else response_ds['l3_data'][row['l3_name']][4]

                response_ds['l3_data'] = list(response_ds['l3_data'].values())
            self.write_api_response(response_ds)

        else:
            return self.settings['default_handler_class'].get(self)

##############################################
# Test Application

class TestApp(BaseHandler):
    @authenticated
    async def get(self, l5_id):
        l5_id = int(l5_id)
        ############################################################################################
        # Recritment Portal specific requirement
        if await checkTestAlreadySubmittedForDelayedShowResultClients(self, l5_id=l5_id):
            return self.redirect("/exams/recruitment_test_status")
       ############################################################################################
        # Check if user is eligible to open the test using any active package check, and occasional test allotment if classroom assistence is enabled.
        allowed_status, error_code, error_msg = await userTestAccessEligibility(self, l5_id)
        if not allowed_status:
            if self.x_device_auth_mech == 'header_based':
                return self.write_api_response("", False, error_msg, error_code)
            else:
                if self.isMobile():
                    return self.render("mobile/unauthorized_test_access.html", error_msg=error_msg, error_code=error_code,  r_data=self.eg_hosttable_meta)
                else:
                    return self.render("unauthorized_test_access.html", error_msg=error_msg, error_code=error_code,  r_data=self.eg_hosttable_meta)
        ############################################################################################
        # If any test session active already in database then show error first time
        # Check if a previous test exists in test session of same user
        if self.x_device_auth_mech != 'header_based':
            user_consent = self.get_argument('attempt_current_test', None)
            if user_consent:
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        # If user want to proceed for current test then delete the remaining sessions 
                        q = "DELETE FROM eg_%s_test_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                        await connection.execute(q, self.current_user)
            else:
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT COALESCE(LL5.test_name, L5.test_name) AS test_name
                        FROM eg_tests AS L5
                        LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                        WHERE L5.ID = $1;
                        ''' % self.eg_hosttable_prefix
                    current_test_name = await connection.fetchval(q, l5_id)
                    q = '''
                        SELECT COALESCE(LL5.test_name, L5.test_name) AS test_name, ETS.date_created::TEXT
                        FROM eg_%s_test_session AS ETS
                        INNER JOIN eg_tests AS L5 ON L5.ID = ETS.test_id
                        LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                        WHERE user_id = $1
                        ORDER BY ETS.date_created DESC;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    previous_test = await connection.fetchrow(q, self.current_user)
                if previous_test:
                    date_created_utc = datetime.strptime(previous_test['date_created'], '%Y-%m-%d %H:%M:%S.%f')
                    date_created_local = date_created_utc.replace(tzinfo=tz.gettz('UTC')).astimezone(tz.gettz('Asia/Kolkata'))
                    date_created_local = date_created_local.strftime('%d-%m-%Y %H:%M %p')
                    error_code = 415
                    error_msg = '''
                        <p class="nfp_P_Text" ng-bind="vernacularStaticTextContent['test_not_submitted_para']"></p>
                        <h4 id="test_confirm_url">
                            <span ng-bind="vernacularStaticTextContent['to_attempt_text'][0]"></span>
                            <span ng-bind="vernacularStaticTextContent['to_attempt_text'][1]"></span>
                            <br><br>
                            <strong>%s</strong>
                            <br><br>
                            <a href="/testapp/%s?attempt_current_test=1">
                                <button class="btn btn-success">
                                    <span ng-bind="vernacularStaticTextContent['click_here']"></span>
                                </button>
                            </a>
                        </h4>
                        <hr class="hr-line">
                        <h4 ng-bind="vernacularStaticTextContent['prev_test']"></h4>
                        <div class="table-responsive">
                            <table class="table table-bordered">
                                <thead>
                                    <tr>
                                        <th class="text-center" ng-bind="vernacularStaticTextContent['test_name']"></th>
                                        <th class="text-center" ng-bind="vernacularStaticTextContent['date_started']"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>%s</td>
                                        <td>%s</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        ''' % (current_test_name, l5_id, previous_test['test_name'], date_created_local)
                    if self.isMobile():
                        return self.render("mobile/unauthorized_test_access.html", error_msg=error_msg, error_code=error_code,  r_data=self.eg_hosttable_meta)
                    else:
                        return self.render("unauthorized_test_access.html", error_msg=error_msg, error_code=error_code,  r_data=self.eg_hosttable_meta)
        ############################################################################################
        if self.isMobile():
            if self.eg_hosttable_prefix == 369:
                self.render('cdi_iprep/mobile/test_application_mobile.html', r_data=self.eg_hosttable_meta)
            else:
                self.render('mobile/test_application_mobile.html', r_data=self.eg_hosttable_meta)
        else:
            if self.eg_hosttable_prefix == 369:
                self.render('cdi_iprep/test_application.html', r_data=self.eg_hosttable_meta)
            else:
                self.render('test_application.html', r_data=self.eg_hosttable_meta)


##############################################
# Quiz Application & Report

class QuizApp(BaseHandler):
    # Quiz Application
    @authenticated
    async def get(self, quiz_id):
        self.render('quiz_application.html', r_data=self.eg_hosttable_meta)

class QuizReport(BaseHandler):
    # Quiz Report
    @authenticated
    async def get(self, quiz_id):
        if self.isMobile():
            self.render('mobile/quiz_report.html', r_data=self.eg_hosttable_meta)
        else:
            self.render('quiz_report.html', r_data=self.eg_hosttable_meta)


##############################################
# Submitted Tests & Reports

class MyProfile(BaseHandler):
    @authenticated
    async def get(self):
        if self.isMobile():
            if self.eg_hosttable_prefix == 369:
                self.render("cdi_iprep/mobile/user_profile.html", r_data=self.eg_hosttable_meta)
            else:
                # If 'old_mweb_page' argument is present in the url, then render the mWeb URL else render the React code for iOS mWeb
                if self.get_argument('old_mweb_page', None):
                    self.render('mobile/user_profile.html', r_data=self.eg_hosttable_meta)
                else:
                    self.render('../static/react_frontend_shaman/index.html')
        else:
            if self.eg_hosttable_prefix == 369:
                self.render("cdi_iprep/user_profile.html", r_data=self.eg_hosttable_meta)
            else:
                self.render("user_profile.html", r_data=self.eg_hosttable_meta)

class EditProfile(BaseHandler):
    @authenticated
    def get(self):
        if self.isMobile():
            self.render("mobile/edit_profile.html", r_data=self.eg_hosttable_meta)
        else:
            self.render("edit_profile.html", r_data=self.eg_hosttable_meta)


class MyTests(BaseHandler):
    @authenticated
    async def get(self):
        if self.eg_hosttable_prefix == self.settings['recruitment_client_id']:
            return self.render("recruitment_test_status.html")
        if self.isMobile():
            self.render("mobile/my_tests.html", r_data=self.eg_hosttable_meta)
        else:
            self.render("my_tests.html", r_data=self.eg_hosttable_meta)


class MyReport(BaseHandler):
    @authenticated
    async def get(self, report_id):
        if await checkTestReportAccessRestrictionByOtherUser(self, report_id=int(report_id)):
            return self.redirect("/exams/restrict_test_report_access")
        if await checkTestAlreadySubmittedForDelayedShowResultClients(self, report_id=int(report_id)):
            return self.redirect("/exams/recruitment_test_status")
        if self.isMobile():
            if self.eg_hosttable_prefix == 369:
                self.render("cdi_iprep/mobile/test_report.html", r_data=self.eg_hosttable_meta)
            else:
                self.render("mobile/test_report.html", r_data=self.eg_hosttable_meta)
        else:
            if self.eg_hosttable_prefix == 369:
                self.render("cdi_iprep/test_report.html", r_data=self.eg_hosttable_meta)
            else:
                self.render("test_report.html", r_data=self.eg_hosttable_meta)


class MyReportPDF(BaseHandler):
    @authenticated
    async def get(self, report_id):
        if await checkTestReportAccessRestrictionByOtherUser(self, report_id=int(report_id)):
            return self.redirect("/exams/restrict_test_report_access")
        if await checkTestAlreadySubmittedForDelayedShowResultClients(self, report_id=int(report_id)):
            return self.redirect("/exams/recruitment_test_status")
        self.render("test_report_pdf.html", r_data=self.eg_hosttable_meta)


class RecruitmentTestStatus(BaseHandler):
    def get(self):
        self.render("recruitment_test_status.html")

class RestrictTestReportAccess(BaseHandler):
    def get(self):
        self.render("restrict_test_report.html")

# Offer Page
class AllOffers(BaseHandler):
    def get(self):
        if self.isMobile():
            self.render("temp_offers/offer_mega/offers_mobile.html", r_data=self.eg_hosttable_meta)
        else:
            self.render("temp_offers/offer_mega/offers_desktop.html", r_data=self.eg_hosttable_meta)

# Live Class Single Page
class LiveClasses(BaseHandler):
    async def get(self):
        l2_id = self.get_argument('l2_id', None)
        page_data = { 'l2_id':l2_id, 'user_name':'', 'user_email':'', 'user_phone':'', 'exam_name':''}
        async with self.settings['pool'].acquire() as connection:
            # Getting user details and L2 name
            if self.current_user is not None:
                q = "SELECT user_name, user_email, user_phone FROM eg_%s_users WHERE ID=$1;" % (self.eg_hosttable_prefix)
                user_details = await connection.fetch(q, self.current_user)
                page_data['user_name'] = user_details[0]['user_name']
                page_data['user_email'] = user_details[0]['user_email']
                page_data['user_phone'] = user_details[0]['user_phone']
            if l2_id is not None:
                q = "SELECT exam_name FROM eg_exams WHERE level = 2 AND ID = $1;"
                exam_name = await connection.fetchval(q, int(l2_id))
                page_data['exam_name'] = exam_name
        self.render("mobile/live_class_page.html", page_data=page_data, r_data=self.eg_hosttable_meta)

##############################################
# Buy exam package

class PackageDetails(BaseHandler):
    async def get(self, pack_id):
        if (self.eg_hosttable_meta['payu_exclusive'] or self.eg_hosttable_prefix not in (self.settings['whitelabel_priviledge_client_id'], 3842)) and not self.current_user and self.isMobile() != "ios":    # Don't redirect to the signup page requested by '3842'
            # For whitelabel clients redirect or payu_exclusive for privilege client redirect user to the standard signup page for signup or login
            # Don't redirect in case of iOS as login case is handled in JS file itself for iOS. It is creating issue as we don't need to open login page directly if app is not live.
            url = self.get_login_url()
            next_url = self.request.uri
            url += "?" + urlencode(dict(next=next_url))
            return self.redirect(url)
        if self.isMobile():
            if self.eg_hosttable_prefix == 369:
                self.render('cdi_iprep/mobile/package_details.html', r_data=self.eg_hosttable_meta)
            else:
                self.render('mobile/package_details.html', r_data=self.eg_hosttable_meta)
        else:
            if self.eg_hosttable_prefix == 369:
                self.render('cdi_iprep/package_details.html', r_data=self.eg_hosttable_meta)
            else:
                self.render('package_details.html', r_data=self.eg_hosttable_meta)

##############################################
# Handler for whitelabel landing page

class WhitelabelEnquiryLandingPage(BaseHandler):
    def get(self):
        self.redirect('/test-series-solution-for-coaching-classes')

class WhitelabelEnquiryNewLandingPage(BaseHandler):
    def get(self):
        self.redirect('https://gibbon.edugorilla.com/')

##############################################
# handler for bookquerylanding page
class BookQueryLandingPage(BaseHandler):
    def get(self):
        action = self.get_argument('action', None)

        if action == 'book_reward':
            if self.isMobile():
                self.render("mobile/freshdesk_book_reward.html", r_data=self.eg_hosttable_meta)
            else:
                self.render("freshdesk_book_reward.html", r_data=self.eg_hosttable_meta)
            
        elif action == 'raised_query':
            if self.isMobile():
                self.render("mobile/freshdesk_book_query.html", r_data=self.eg_hosttable_meta)
            else:
                self.render("freshdesk_book_query.html", r_data=self.eg_hosttable_meta)


# Handler for promotional landing page

class PromotionalLandingPage(BaseHandler):
    def get(self):
        self.redirect('/')      # Redirecting to homepage

##############################################
# Payment

class PaymentSuccess(BaseHandler):
    @authenticated
    def get(self):
        self.render("payment_success.html", r_data=self.eg_hosttable_meta)


class PaymentFailure(BaseHandler):
    @authenticated
    def post(self):
        furl_digest = self.get_argument('digest', None)
        self.write("<h1>The payment failed! <a href='%s'>Click here to try again</a></h1>." % urlsafe_b64decode(furl_digest).decode())

##############################################
# Used Coupon Analytics

class UsedCouponAnalytics(BaseHandler):
    '''
    This handler is responsible to show data of transactions according to the coupons
    '''
    @authenticated
    async def get(self):
        '''
        COUPON_DATA consist of Array of Coupons realted to the particular current_user
        COUPON_DATA = ["coupon_1", "coupon_2"]
        '''
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT coupon_code FROM eg_%s_coupons WHERE alloted_user_id = $1;
            ''' % self.eg_hosttable_prefix
            db_res_coupon = await connection.fetch(q, self.current_user)
        COUPON_DATA = [res['coupon_code'] for res in db_res_coupon]


        # Check coupon_code is available for the current_user if not present then return default 404 page
        if not COUPON_DATA:
            return self.settings['default_handler_class'].get(self)
        action = self.get_argument('action', None)

        if action is None:
            return self.render('analytics/used_coupon_analytics.html', rdata=self.eg_hosttable_meta)

        elif action == 'get_coupon':
            return self.write_api_response(COUPON_DATA)

        elif action == 'get_data':
            coupon_code = await self.sanitize_input(self.get_argument('coupon_code'))
            # If coupon_code is not found in COUPON_DATA then return zero data
            if coupon_code not in COUPON_DATA:
                return self.write_api_response({'total_count': 0})

            page = int(self.get_argument('page', 1))
            max_items_per_page = 50
            offset = (page - 1) * max_items_per_page
            
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EU.user_name, PT.amount::FLOAT, PT.date_created::TEXT, COUNT(1) OVER() AS total_count
                    FROM eg_%s_users AS EU
                    INNER JOIN eg_%s_payment_transactions AS PT ON PT.user_id = EU.ID
                    INNER JOIN eg_exam_packages AS EP ON EP.ID = PT.package_id
                    INNER JOIN eg_%s_coupons AS EC ON EC.ID = PT.coupon_id
                    WHERE EC.coupon_code = $1
                    ORDER BY PT.date_created DESC LIMIT $2 OFFSET $3;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetch(q, coupon_code, max_items_per_page, offset)
            
            response_ds = {
                'paged_result': [ [_['user_name'], _['amount'], _['date_created']] for _ in res],
                'total_count': res[0]['total_count'] if res else 0
            }
            return self.write_api_response(response_ds)
        
        else:
            return self.write_api_response('', False, 'Invalid Request!')

##############################################
# 404 page

class Default404Handler(BaseHandler):
    def get(self):
        self.set_status(404)
        if self.isMobile():
            self.render("mobile/404.html", r_data=self.eg_hosttable_meta)
        else:
            self.render("404.html", r_data=self.eg_hosttable_meta)
##############################################


class AboutUs(BaseHandler):
    def get(self):
        client_media_location = getWhitelabelClientMediaLocation('custom_html_pages', self.eg_hosttable_prefix)
        if self.isMobile():
            return self.render('mobile/homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})
        else: 
            return self.render('homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})


class ContactUs(BaseHandler):
    def get(self):
        client_media_location = getWhitelabelClientMediaLocation('custom_html_pages', self.eg_hosttable_prefix)
        if self.isMobile():
            return self.render('mobile/homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})
        else: 
            return self.render('homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})


class PrivacyPolicyPage(BaseHandler):
    def get(self):
        client_media_location = getWhitelabelClientMediaLocation('custom_html_pages', self.eg_hosttable_prefix)
        if self.isMobile():
            return self.render('mobile/homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})
        else: 
            return self.render('homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})


class TermsAndConditionsPage(BaseHandler):
    def get(self):
        client_media_location = getWhitelabelClientMediaLocation('custom_html_pages', self.eg_hosttable_prefix)
        if self.isMobile():
            return self.render('mobile/homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})
        else: 
            return self.render('homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})


class DisclaimerPage(BaseHandler):
    def get(self):
        client_media_location = getWhitelabelClientMediaLocation('custom_html_pages', self.eg_hosttable_prefix)
        if self.isMobile():
            return self.render('mobile/homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})
        else: 
            return self.render('homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})


class RefundPolicyPage(BaseHandler):
    def get(self):
        client_media_location = getWhitelabelClientMediaLocation('custom_html_pages', self.eg_hosttable_prefix)
        if self.isMobile():
            return self.render('mobile/homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})
        else: 
            return self.render('homepage_template_2_iframe.html', r_data = {**self.eg_hosttable_meta, **{"client_media_location": client_media_location}})


class ExamCalendar(BaseHandler):
    async def get(self):
        action = self.get_argument('action', None)
        pextn = self.get_argument('pextn', None)       # This argument is used and set as 'true' when the page is opened in Android

        if action is None:
            if self.isMobile():
                r_data = self.eg_hosttable_meta
                # When the page will open in android or iOS app or through iOS React code, the header and footer will be hidden
                # But if page is opened directly outside of React, we need to show header and footer as there could be a 'pextn' cookie that hides these elements
                if pextn:
                    r_data = {**r_data, **{'hide_header_menu_and_popup': True, 'hide_footer': True}}
                else:
                    r_data = {**self.eg_hosttable_meta, **{'hide_header_menu_and_popup': False, 'hide_footer': False}}

                self.render("mobile/exam_calendar.html", r_data=r_data)
            else:
                self.render("exam_calendar.html", r_data=self.eg_hosttable_meta)

        if action == 'get_exam_calendar_data':
            target_month = self.get_argument('target_month', None)
            response_ds = {
                'month_cal': []
            }

            if target_month is None:
                month_date_start = datetime.now(tz.gettz('Asia/Kolkata')).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
                response_ds['curr_month'] = month_date_start.strftime('%b %Y')
            else:
                month_date_start = datetime.strptime(target_month, '%b %Y').replace(tzinfo=tz.gettz('Asia/Kolkata'))

            # Logic to get next month's first date date of the month_date_start 
            if month_date_start.month < 12:
                next_month_of_date_start = month_date_start.replace(month=month_date_start.month + 1, day=1, hour=23, minute=59, second=59, microsecond=0)
            else:
                next_month_of_date_start = month_date_start.replace(year=month_date_start.year + 1, month=1, day=1, hour=23, minute=59, second=59, microsecond=0)
            # Logic to get last date of the month by getting the previous day of the next_month_of_date_start
            month_date_end = next_month_of_date_start - timedelta(1)

            db_result_exam_calendar_monthlist = None
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L2.ID AS l2_id, L2.exam_name AS l2_name, L2.image_url, EEC.date_start::TEXT, EEC.date_end::TEXT, EEC.tentative_date
                    FROM eg_exams_calendar AS EEC
                    INNER JOIN eg_exams AS L2 ON L2.ID = EEC.l2_id
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    WHERE EEC.event_type = 4 AND date_start BETWEEN $1 AND $2
                    ORDER BY EEC.date_start, l2_name;
                    ''' % self.eg_hosttable_prefix
                db_result_exam_calendar_data = await connection.fetch(q, month_date_start, month_date_end)

                if target_month is None:
                    current_time = getCurrentTime().astimezone(tz.gettz('Asia/Kolkata'))
                    first_date_of_month = datetime.strptime("%s-%s-01 00:00:00 +0530" % (current_time.year, current_time.month), "%Y-%m-%d %H:%M:%S %z")
                    q = '''
                        SELECT DATE_TRUNC('month', EEC.date_start AT TIME ZONE 'Asia/Kolkata') AS cal_months, COUNT(1) AS total_exam
                        FROM eg_exams_calendar AS EEC
                        INNER JOIN eg_exams AS L2 ON L2.ID = EEC.l2_id
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        WHERE EEC.event_type = 4 AND EEC.date_start >= $1
                        GROUP BY cal_months
                        ORDER BY cal_months ASC;
                    ''' % self.eg_hosttable_prefix
                    db_result_exam_calendar_monthlist = await connection.fetch(q, first_date_of_month)
                
            response_ds['month_cal'] = [[_['l2_id'], _['l2_name'], seo_transform(_['l2_name']), _['image_url'], _['date_start'], _['date_end'], _['tentative_date']] for _ in db_result_exam_calendar_data]
            if db_result_exam_calendar_monthlist is not None:
                response_ds['month_list'] = [[_['cal_months'].strftime('%b %Y'), _['total_exam']] for _ in db_result_exam_calendar_monthlist]

            return self.write_api_response(response_ds)


class ExamArticle(BaseHandler):
    async def get(self, url_slug):
        action = self.get_argument('action', None)
        pextn = self.get_argument('pextn', None)       # This argument is used and set as 'true' when the page is opened in Android
        render = self.get_argument('render', None)
        if action is None:
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.id AS l0_id, L0.exam_name AS l0_name, L1.id AS l1_id, L1.exam_name AS l1_name, L2.id AS l2_id, L2.exam_name AS l2_name, EEAD.seo_post_title, EEAD.visibility
                    FROM eg_exams AS L2
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id 
                    INNER JOIN eg_l2_exam_article_data AS EEAD ON EEAD.l2_id = L2.id
                    WHERE EEAD.post_url_slug = $1;
                    '''
                db_result = await connection.fetchrow(q, url_slug)
            
            if db_result:
                l2_url = '/tests/%s/%s' % (db_result['l2_id'], seo_transform(db_result['l2_name']))

                # If article is not published and not open in preview mode then we redirect to respective L2 page
                if db_result['visibility'] != 9 and render != 'preview':
                    return self.redirect(l2_url)

                data = {
                    'L0_name': db_result['l0_name'],
                    'L1_name': db_result['l1_name'],
                    'L2_name': db_result['l2_name'],
                    'L0_url': '/exams/%s/%s' % (seo_transform(db_result['l0_name']), db_result['l0_id']),
                    'L1_url': '/ecatalog/%s/%s' % (db_result['l1_id'], seo_transform(db_result['l1_name'])),
                    'L2_url': '/tests/%s/%s' % (db_result['l2_id'], seo_transform(db_result['l2_name'])),
                    'seo_post_title': db_result['seo_post_title']
                }

                if self.isMobile():
                    r_data = self.eg_hosttable_meta
                    # When the page will open in android or iOS app or through iOS React code, the header and footer will be hidden
                    # But if page is opened directly, outside of React, we need to show header and footer as there could be a 'pextn' cookie that hides these elements
                    if pextn:
                        r_data = {**r_data, **{'hide_header_menu_and_popup': True, 'hide_footer': True}}
                    else:
                        r_data = {**self.eg_hosttable_meta, **{'hide_header_menu_and_popup': False, 'hide_footer': False}}

                    self.render("mobile/exam_article.html", data=data, r_data=r_data)
                else:
                    self.render("exam_article.html", data=data, r_data=self.eg_hosttable_meta)
            
            else:
                return self.settings['default_handler_class'].get(self) # Explicitly generating 404 page

        elif action == 'get_article_details':
            get_l2_article_links = self.get_argument('get_l2_article_links', None)
            if not url_slug:
                return self.write_api_response('', False, 'Not found article ')

            mod_optional_q = ' AND visibility = 9' if render != 'preview' else ''

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT post_title, post_sidebar_title, post_body, seo_post_title, meta_tags_data, last_update::TEXT
                    FROM eg_l2_exam_article_data
                    WHERE post_url_slug = $1 %s;
                    ''' % mod_optional_q
                db_result_article_details = await connection.fetchrow(q, url_slug)

                if get_l2_article_links:
                    q = '''
                        SELECT post_title, post_url_slug, post_sidebar_title
                        FROM eg_l2_exam_article_data
                        WHERE l2_id = (SELECT ELEAD.l2_id FROM eg_l2_exam_article_data AS ELEAD WHERE ELEAD.post_url_slug = $1 limit 1) %s ORDER BY popularity;
                        ''' % mod_optional_q
                    db_result_article_links = await connection.fetch(q, url_slug)

            
            response_ds = dict()
            if db_result_article_details:
                response_ds = {
                    "post_title": db_result_article_details['post_title'],
                    "post_sidebar_title": db_result_article_details['post_sidebar_title'],
                    "post_body": db_result_article_details['post_body'],
                    "date_published": db_result_article_details['last_update'],
                    "seo_post_title": db_result_article_details['seo_post_title'],
                    "meta_tags_data": db_result_article_details['meta_tags_data'],
                    "author_name" : 'Aman Rai',
                    "author_pic" : '/static/images/pr.png?v=d1aa71ace92cbf282661374e0d2ca789'
                }
            else:
                return self.write_api_response('', False, 'This link has no article')

            if get_l2_article_links:
                response_ds['article_links'] = [[_['post_title'], _['post_url_slug'], _['post_sidebar_title']] for _ in db_result_article_links]

            return self.write_api_response(response_ds)


class AgentDashboard(BaseHandler):
    @authenticated
    async def get(self):
        action = self.get_argument('action', None)
        
        vle_page_main_url = '/agent_dashboard'
        vle_page_urls = {
            'buy_package': '%s?action=vle_buy_package' % vle_page_main_url,
            'create_user': '%s?action=vle_create_new_user' % vle_page_main_url
        }

        if action is None:
            return self.write_api_response('', False, 'Wrong URL!')

        elif action == 'vle_home':
            return self.render('vle_page.html', page_type='homepage', page_urls=vle_page_urls)

        elif action == 'vle_buy_package':
            return self.render('vle_page.html', page_type='buy_package', page_urls=vle_page_urls)
        
        elif action == 'vle_create_new_user':
            return self.render('vle_page.html', page_type='create_new_user', page_urls=vle_page_urls)
    
    @authenticated
    async def post(self):
        action = self.get_argument('action', None)

        if action == 'fetch_package_details':
            package_id = int(self.get_body_argument('package_id'))
            async with self.settings['pool'].acquire() as connection:
                # Get package details
                q = '''
                    SELECT EP.ID, EPWL.pack_name, EPWL.pack_curr_price::FLOAT AS pack_price, EP.validity::INTEGER
                    FROM eg_exam_packages AS EP
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWL ON EPWL.ID = EP.ID
                    WHERE EP.ID=$1;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, package_id)
            response_ds = dict(res) if res else dict()
            return self.write_api_response(response_ds)

        elif action == 'fetch_user_details':
            search_text = self.get_argument('search_text')
            if search_text.isdigit():
                search_column = 'user_phone'
            else:
                search_column = 'user_email'
                search_text = await self.sanitize_input(search_text)

            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT id, user_name, user_email, user_phone FROM eg_%s_users WHERE %s=$1 ORDER BY id;' % (self.eg_hosttable_prefix, search_column)
                res = await connection.fetchrow(q, search_text)
            response_ds = dict(res) if res else dict()
            return self.write_api_response(response_ds)

        elif action == 'create_new_user':
            user_name = await self.sanitize_input(self.get_body_argument('user_name'))
            user_email = await self.sanitize_input(self.get_body_argument('user_email'))
            user_phone = await sanitizePhoneNo(self.get_body_argument('user_phone'))
            user_pasword = self.get_body_argument('user_password')

            if user_name and user_email and user_phone:
                user_details = {
                    'user_name': user_name,
                    'user_email': user_email,
                    'user_phone': user_phone,
                    'user_password': user_pasword,
                    # As of now we aren't taking picture from the client. But that is a required parameter for "autoLoginSignupSSO"
                    'picture': ''
                }
                await autoLoginSignupSSO(self, user_details, just_get_user_id=True)
                self.write_api_response(1)


class Institute(BaseHandler):
    @authenticated
    async def get(self):
        action = self.get_argument("action", None)

        if action is None:
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_erp';"
                feature_enabled = await connection.fetchval(q, self.eg_hosttable_prefix)
            if feature_enabled != 1:
                return self.redirect("/")
            # For admin users we don't allow opening this page as it might expose unauthorized feature whose analysis has not been done yet.
            if self.access_level != 9:
                return self.redirect("/")
            else:
                if self.isMobile():
                    self.render('mobile/erp.html', r_data=self.eg_hosttable_meta)
                else:
                    self.render('erp.html', r_data=self.eg_hosttable_meta)

        elif action == 'quick_access_level_check':
            return self.write_api_response(1)
