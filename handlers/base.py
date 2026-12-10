import functools
from datetime import datetime, timedelta
from hashlib import sha256
from uuid import uuid4
import urllib.parse
from urllib.parse import urlencode

import aiohttp
import bleach
from tornado.ioloop import IOLoop
from tornado.web import HTTPError, RequestHandler

from .sso_utils import SSOUsingCrossDomainCookie, expireCookie
from settings import requestHandlerErrorLogging, getIPAddress
from collections import OrderedDict

#############################################################
'''
Certain situation like authentication on test submit / OTP verification at signup can need a one time auth process,
which cannot be satisfied by the standard logged-in auth because it can expire for current operation's conclusion based on its lifetime when it was originally set.
E.g.:
    Test submit evaluation doesn't happen with auth cookie, as it may happen that login auth data expired during the process of giving test.
    That would make the login authentication on route reject the POST request, and eventual wastage of student's time.
    Instead when a test is started a unique auth is set for 6 hrs, which will allow to submit test even when user login auth is expired.

And each XDA (x-device) can have their own unique way of authenticating in those scenario. Some are cookie dependant, and some cannot rely on it (like Android apps).
So all such requirements are clubbed by the use case handles like 1 (signup), 2.(test evaluation).
And inside each handle we have an entry for each of the device mechanisms in "XDA_MECHANISMS".
And the functions should be written in such a way that, if no allowed XDA match, then "DEFAULT" should be picked up which will be a cookie based one.

Hence the advantage is, that in all the handlers like api.py, etc. they can express the auth like functionalities in an XDA independant way.
And its implementation can be taken care of by low level functions based on the device's XDA code in base.py.
'''
XDA_MECHANISMS = {
    'android': 'header_based',
    'DEFAULT': 'cookie_based'           # Default case (browser based devices)
}
MULTIUSE_AUTH_MODES = {
    # Logged-In auth (Used to verify whenther user is logged in across the api-calls)
    1: {
        'header_based': 'X-Device-Logged-In-Auth',
        'cookie_based': 'eg_user',
        'lifetime': 3                               # 3 days   (currently functional only for cookie based)
    },
    # Signup OTP auth (Used during Signup, and OTP verification)
    2: {
        'header_based': 'X-Device-Signup-Auth',
        'cookie_based': 'eg_temp_user',
        'lifetime': 0.00694                         # ~ 10 min (currently functional only for cookie based)
    },
    # Test-Evaluation auth (Used when test is submitted for evaluation)
    3: {
        'header_based': 'X-Device-Test-Auth',
        'cookie_based': 'eg_test_session',
        'lifetime': 1                            # 1 day  (currently functional only for cookie based)
    },
    # Quiz-Evaluation auth (Used when quiz is submitted for evaluation)
    4: {
        'header_based': 'X-Device-Test-Auth',
        'cookie_based': 'eg_quiz_session',
        'lifetime': 0.25                            # 1 hours  (currently functional only for cookie based)
    }

}

USER_LEVEL_12 = {
    'handlers.wl_admin': OrderedDict([
        ('LiveClasses', {'get', 'post'}),
        ('ClassroomAssistUsers', {'get', 'post'}),
        ('ClassroomAssistGroups', {'get', 'post'}),
        ('ajaxClassroomGroups', {'get', 'post'}),
        ('ajaxClassroomCreateUser', {'get', 'post'}),
        ('ClassroomAssistSchedules', {'get', 'post'}),
        ('ClassroomAssistAddOpenTests', {'get', 'post'}),
        ('SingleTestReport', {'get', 'post'}),
    ]),
    'handlers.admin': {
        'UpdateAjaxL0': {'get'},
        'UpdateAjaxL1': {'get'},
        'UpdateAjaxL2': {'get'},
        'UpdateAjaxL3': {'get'},
        'UpdateAjaxL4': {'get'},
        'UpdateAjaxL5': {'get'},
    }
}

USER_LEVEL_11 = {
    'handlers.wl_admin': OrderedDict([
        ('SignupsAnalytics', {'get', 'post'}),
        ('AllotActivationKey', {'get'}),
        ('ajaxAllotActivationKey', {'get', 'post'}),
        ('CouponsStatus', {'get', 'post'}),
        ('DiscountCoupons', {'get', 'post'}),
    ]),
}

USER_LEVEL_10 = {
    'handlers.wl_admin': OrderedDict([
        ('LiveClasses', {'get', 'post'})
    ]),
    'handlers.admin': {
        'UpdateAjaxL0': {'get'},
        'UpdateAjaxL1': {'get'},
        'UpdateAjaxL2': {'get'}
    }
}

USER_LEVEL_8 = {
    'handlers.wl_admin': OrderedDict([*[
        ('ContentAllTest', {'get'}),
        ('ClassroomAssistUsers', {'get', 'post'}),
        ('ClassroomAssistGroups', {'get', 'post'}),
        ('ajaxClassroomGroups', {'get', 'post'}),
        ('ajaxClassroomCreateUser', {'get', 'post'}),
        ('AddQuestion', {'get', 'post'}),
        ('ExamsCalendar', {'get', 'post'}),
        ('ActivityHistory', {'get'}),
        ('CustomizeWebPages', {'get', 'post'})
    ], *list(USER_LEVEL_10['handlers.wl_admin'].items())]),
    'handlers.admin': {
        **USER_LEVEL_10['handlers.admin'],
        'UpdateAjaxL3': {'get'},
        'UpdateAjaxL4': {'get'},
        'UpdateAjaxL5': {'get'},
    },
    'handlers.api': {
        'AssetLinksHandlerAndroid': {'post'},
        "executeIAP":{'post'}
    }
}

USER_LEVEL_7 = {
    'handlers.wl_admin': OrderedDict([*[
        ('ContentAllTest', {'get', 'post'}),
        ('ImportFromDoc', {'get', 'post'}),
        ('ClassroomAssistCreateUser', {'get'}),
        ('TaxonomyCreateL3L4', {'get', 'post'}),
        ('TaxonomyCreateL5', {'get', 'post'}),
        ('ContentEditTestProperties', {'get', 'post'}),
        ('DynamicTestCreation', {'get', 'post'}),
        ('RecentExams', {'get'}),
        ('ClassroomAssistSchedules', {'get', 'post'}),
        ('ClassroomAssistAddOpenTests', {'get', 'post'}),
        ('ajaxCurrentAffairs', {'get', 'post'}),
        ('ajaxDailyNews', {'get', 'post'}),
        ('EditCategories', {'get', 'post'}),
        ('DeleteQuestion', {'get', 'post'}),
        ('SingleTestReport', {'get', 'post'}),
        ('VideoCoursePackages', {'get', 'post'}),
        ('ELibraryPackages', {'get', 'post'}),
        ('ERP', {'get', 'post'}),
        ('DIYKit', {'get'}),
        ('ChatGPTPrompts', {'get'}),
        ('ExcelTemplates', {'get'}),
        ('MarketingTools', {'get'}),
        ('BusinessToolKit', {'get'}),
        ('WebinarToolkit', {'get'}),
        ('PurchaseAddOn', {'get', 'post'})
    ], *list(USER_LEVEL_8['handlers.wl_admin'].items()),
       *[('ContentAllTest', {'get', 'post'})]]),    
    'handlers.admin': {
        **USER_LEVEL_8['handlers.admin']
    },
    'handlers.api': {
        **USER_LEVEL_8['handlers.api']
    }
}

USER_LEVEL_6 = {
    'handlers.wl_admin': OrderedDict([*[
        ('HomePage', {'get'}),
        ('CreateOffers', {'get'}),
        ('OrderStatus', {'get', 'post'}),
        ('AddExamImages', {'get', 'post'}),
        ('DuplicateCurrentAffairs', {'get', 'post'}),
        ('CurrentAffairs', {'get', 'post'}),
        ('CurrentNews', {'get', 'post'}),
        ('ExamReordering', {'get', 'post'}),
        ('SEO_L2PageTitleExamname', {'get', 'post'}),
        ('ImportFromEduGorilla', {'get', 'post'}),
        ('ContentUnsubscribe', {'get', 'post'}),
        ('ajaxPackages', {'get'}),
        ('CouponsStatus', {'get', 'post'}),
        ('PaymentOffline', {'get', 'post'}),
        ('SignupsAnalytics', {'get', 'post'}),
        ('BookAnalytics', {'get'}),
        ('TestSeriesPrintKit', {'get'}),
        ('L2ExamSummary', {'get'}),
        ('FreeTestUserDetails', {'get'}),
        ('GenerateCertificate', {'get', 'post'})
    ], *list(USER_LEVEL_7['handlers.wl_admin'].items()),
       *[('ClassroomAssistEditUser', {'get','post'})]]),
    'handlers.admin': {
        **USER_LEVEL_7['handlers.admin']
    },
    'handlers.api': {
        **USER_LEVEL_7['handlers.api']
    }
}

USER_LEVEL_5 = {
    'handlers.wl_admin': OrderedDict([*[
        ('HomePage', {'get'}),
        ('WLAdminContentExport', {'get', 'post'}),
        ('AllotActivationKey', {'get'}),
        ('UpdateSiteInfo', {'get'}),
        ('CustomizeExtraPages', {'get', 'post'}),
        ('PackagesEditPrice', {'get'}),
        ('ClassroomAssistEditUser', {'get', 'post'}),
        ('RevenueAnalytics', {'get'}),
        ('PiPackages', {'get', 'post'}),
        ('SocialLogin_SSO', {'get', 'post'}),
        ('AndroidAnalytics', {'get'}),
        ('ajaxOffers', {'get', 'post'}),
        ('ajaxUpdateSiteInfo', {'get', 'post'}),
        ('ajaxPackages', {'get', 'post'}),
        ('ajaxAllotActivationKey', {'get', 'post'}),
        ('PaymentAnalytics', {'get', 'post'}),
        ('ajaxRevenueAnalytics', {'get'}),
        ('FirebaseFetchSendNotification', {'get', 'post'}),
        ('DiscountCoupons', {'get', 'post'}),
        ('Support', {'get', 'post'}),
        ('Notification', {'get', 'post'})
    ], *list(USER_LEVEL_6['handlers.wl_admin'].items()),
       *[('ajaxPackages', {'get','post'})]]),
    'handlers.admin': {
        **USER_LEVEL_6['handlers.admin']
    },
    'handlers.api': {
        **USER_LEVEL_6['handlers.api']
    }
}

USER_ROLES = {
    # As of now these users are the people, who made some actions at some point of time,
    # and then left the company. So just to preserve their history, and keep things in an organized way
    # we designated a band for it where they wouldn't have any access but still exist.

    # Level 10 - Live Classes
    # Level 11 - Assistant
    # Level 12 - Educator
    12 : {'allowed_modules': USER_LEVEL_12},
    11 : {'allowed_modules': USER_LEVEL_11},
    10 : {'allowed_modules': USER_LEVEL_10},
    8 : {'allowed_modules': USER_LEVEL_8},
    7 : {'allowed_modules': USER_LEVEL_7},
    6 : {'allowed_modules': USER_LEVEL_6},
    5 : {'allowed_modules': USER_LEVEL_5},
    4 : {'allowed_modules': USER_LEVEL_5},
    3 : {'allowed_modules': USER_LEVEL_5},
    2 : {'allowed_modules': USER_LEVEL_5},
    1 : {'allowed_modules': USER_LEVEL_5},
    0 : {'allowed_modules': USER_LEVEL_5}
}


#############################################################

class BaseHandler(RequestHandler):
    def write_error(self, status_code, **kwargs):
        '''
        Over-riding default function to save the logs on error
        Docs: https://www.tornadoweb.org/en/stable/_modules/tornado/web.html#RequestHandler.write_error
        '''
        if "exc_info" in kwargs:
            requestHandlerErrorLogging(self, kwargs["exc_info"])
        self.finish(
            "<html><title>%(code)d: %(message)s</title>"
            "<body>%(code)d: %(message)s</body></html>"
            % {"code": status_code, "message": self._reason}
        )

    async def prepare(self):
        self.set_header("Access-Control-Allow-Origin", "http://localhost:3000")
        self.set_header("Access-Control-Allow-Credentials", "true")

        '''
        Overriding prepare() for acheieving 2 objectives
            1. Host Authentication: For whitelabelling
            2. Set x_device_auth_mech for device specific authentication behaviour
            3. Async User Authentication: Against the default behaviour, our prepare is async
            4. Auto-login using cross-domain cookie for SSO active client

        Following paramers are set here:
            > eg_hosttable_prefix   :   INT     : Holds the index for WL client table based on requester domain
            > eg_hosttable_meta     :   DICT    : Holds the various meta-data related to WL client based on requester domain
            > x_device_auth_mech    :   STR     : Holds the authentication mechanism based on requester device as mentioned in "XDA_MECHANISMS"
            > current_user          :   INT     : Holds user id of requester
            > current_user_name     :   STR     : Holds name of requester
            > access_level          :   INT     : Holds access level associated with requester
        '''
        # STEP 1: Host authentication
        hostname = self.request.headers.get('Host', '')
        # Redirection for www cannot be done at nginx level because there is no specific server name for the default server block
        # Hence as of now, handling it here for both type of client who onboarded with/without www
        self.eg_hosttable_prefix = self.settings['whitelabel_clientlist'].get(hostname, dict()).get('id')   # This ugly construct is just to do 2 operations into 1 (key check & value access)
        if self.eg_hosttable_prefix is None:
            hostname = hostname.replace('www.', '')
            self.eg_hosttable_prefix = self.settings['whitelabel_clientlist'].get(hostname, dict()).get('id')   # This ugly construct is just to do 2 operations into 1 (key check & value access)
            if self.eg_hosttable_prefix is None:
                raise HTTPError(403, "Host not authenticated")

        # Mobile version of homepage is a special case and should continue to show header & footer even when opened for "ios_web_mobile" or "iOS"
        if (self.isMobile() == 'ios' or self.isMobile() == 'android' or self.isMobile() == 'ios_web_mobile') and self.request.path != '/':
            # Pass additional arguments to "eg_hosttable_meta", which will adjust the AngularJS pages UI if request is coming from iOS app or mobile web powered by iOS react code
            self.eg_hosttable_meta = {**self.settings['whitelabel_clientlist'][hostname], **{'hide_header_menu_and_popup': True, 'hide_footer': True}}
        else:
            self.eg_hosttable_meta = self.settings['whitelabel_clientlist'][hostname]

        # Redirect the user to profile page to get access for only live class feature if testseries is disabled for the client portal
        if 'handlers.common' == self.__class__.__module__:
            if self.eg_hosttable_meta.get('ft_disable_testseries'):
                # These routes picked to avoid visiting the page which is related to testseries
                not_allowed_routes_class_names = ['HomePage', 'DailyNews', 'CurrentAffairs', 'ECatalog_L2Single', 'ExamArticle', 'TestApp', 'MyTests', 'BookQueryLandingPage', 'AgentDashboard', 'PromotionalLandingPage']
                if self.__class__.__name__ in not_allowed_routes_class_names:
                    return self.redirect('/my_profile')

        # STEP 2: Set x_device_auth_mech
        self.set_x_device_auth_mech()

        # STEP 3: User Authentication
        auth_data = self.auth_data_get(mode=1)
        if auth_data:
            user_id, token = auth_data
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT token, user_name, access_level, user_id FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, user_id)
            if res and res['token'] == token:
                self.current_user = res['user_id']
                self.current_user_name = res['user_name']
                self.access_level = int(res['access_level'])
            else:
                # Explicitly deleting the auth data in this case becasue some client UI like Login, Signup, Header is dependant on the presence of auth data key (independant of value).
                # This is in favour of the design that there cannot exist a wrong token on client side. And if it does otherwise, it needs to be removed.
                self.auth_data_delete(mode=1)
        else:
            self.settings['log'].info(" >> No auth data. User not signed in.")

        # STEP 4: If identity wasn't verified in previous step, check using cross-domain cookie from SSO active client
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT ft_allow_sso FROM eg_whitelabel_clients WHERE ID = $1;"
            ft_allow_sso = await connection.fetchval(q, self.eg_hosttable_prefix)
        if not self.current_user and ft_allow_sso:
            # Below route needs to be skipped from calling "SSOUsingCrossDomainCookie" because in this route Android is asking to decode an encrypted cookie for an already active user login session in its SSO window.
            # And hence if we do not prevent the call of "SSOUsingCrossDomainCookie" on that route, then it will invalidate the old session and set a new one.
            # Hence the cookie which Android will be sent after decoding, it will become invalid, and further API calls inside Android using that cookie will fail.
            if not (self.request.uri == '/api/v1/android/generic_handler' and self.get_body_argument('action', None) == 'decode_login_cookie_data'):
                await SSOUsingCrossDomainCookie(self)


    async def set_current_user(self, user_id, user_name, access_level, logged_in_user_token=None):
        '''
        • As long as its guaranteed that LoginHandler is only responsible to call set_current_user,
          there can be no tampering done with access_level being kept in eg_login_session.
          This is kept for 1 reason:
              1. To prevent additional database lookup on table "eg_user" when our primary lookup was on "eg_login_session".
                 Now it will be done during the same authentication check to the latter.
          This has 2 implications:
              1. As eg_login_sessison is only set at login.
                 So any changes (like name, access_leve) to the eg_user, will be visible only after logout & login.
                 (In almost all cases the username shouldn't be picked from the one present in eg_login_session. This is kept mostly for the menu regions,
                  that need to display user name on almost all pages.
                  For example in user_profile page, the user_name along with other details will be picked from eg_usermeta.
                  Hence its should be understood very clearly why the user_name is explicitly stored in eg_login_session.
                  Later for quick name changes to get reflected in client menu as well, profile update should update "eg_user" along with "eg_login_session")
              2. Its very important that set_current_user, is only called by LoginHandler, otherwise it can be a security risk.

        • The idea of "logged_in_user_token" is to allow simultaneous login of same user on another system, without logging-out from the current system.
          Currently this is needed for a small but important Android use-case, when an already logged in user in an Android device,
          opens a WebView in which the user needed to be logged in, without logging out from the Android device.
        '''
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                if logged_in_user_token is not None:
                    '''
                    If the login token was provided we can eliminate deleting the existing session from the table,
                    and proceed toward setting the same session again in the new device.
                    '''
                    q = "SELECT user_id FROM eg_%s_login_session WHERE token = $1;" % self.eg_hosttable_prefix
                    user_id = await connection.fetchval(q, logged_in_user_token)
                    if user_id is None:
                        raise HTTPError(403, "Invalid token")
                    else:
                        token = logged_in_user_token
                else:
                    '''
                    This sets the session in database, and auth data on client device. "user_name" is kept in table to prevent a query lookup of name from user_id
                    '''
                    # Delete any pre-existing token for that user
                    q = "DELETE FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                    await connection.execute(q, user_id)
                    # Set new token for user
                    token = uuid4().hex
                    q = "INSERT INTO eg_%s_login_session (user_id, user_name, token, access_level, ip_address) VALUES($1, $2, $3, $4, $5);" % self.eg_hosttable_prefix
                    await connection.execute(q, user_id, user_name, token, access_level, getIPAddress(self.request.headers))
        self.auth_data_set(user_id, token, mode=1)

    async def logout_current_user(self):
        auth_data = self.auth_data_get(mode=1)
        if auth_data:
            user_id = auth_data[0]
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Delete any pre-existing token for that user
                    q = "DELETE FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                    await connection.execute(q, user_id)
            # Delete auth data on client side
            self.auth_data_delete(mode=1)

    def set_x_device_auth_mech(self):
        '''
        This function is to distinguish API call coming from different apps.
        The idea is not to give them separate routes as it would fragment things.
        At a higher level, it should be outsourced to a single function, and it will figure out the nuiances.
        '''
        xda = self.request.headers.get('X-Device-Accept', None)
        if xda in XDA_MECHANISMS:
            self.x_device_auth_mech = XDA_MECHANISMS[xda]
        else:
            self.x_device_auth_mech = XDA_MECHANISMS['DEFAULT']

    def auth_data_get(self, mode):
        '''
        This function is to interpret the authentication data coming from client side and dump in a standard format,
        independant of the client device. So everything boils down to a common aspect at the lower level.
        The final dump is of the following format: user_id;token
        '''
        auth_data_raw = None
        auth_mech_value = MULTIUSE_AUTH_MODES[mode][self.x_device_auth_mech]
        if self.x_device_auth_mech == 'header_based':
            auth_data_raw = self.request.headers.get(auth_mech_value, None)
        else:
            cookie_data = self.get_secure_cookie(auth_mech_value, max_age_days=MULTIUSE_AUTH_MODES[mode]['lifetime'])
            if cookie_data:
                auth_data_raw = cookie_data.decode()
        # Normalize auth data for later verification
        if auth_data_raw:
            auth_data = auth_data_raw.split(';')
            if len(auth_data) == 2 and auth_data[0].isdigit():
                auth_data[0] = int(auth_data[0])
                return auth_data

    def auth_data_set(self, user_id, token, mode):
        '''
        For setting authentication data on client side in a device independant way
        '''
        auth_data_raw = "%s;%s" % (user_id, token)
        auth_mech_value = MULTIUSE_AUTH_MODES[mode][self.x_device_auth_mech]
        if self.x_device_auth_mech == 'header_based':
            self.set_header(auth_mech_value, auth_data_raw)
        else:
            expires_days = MULTIUSE_AUTH_MODES[mode]['lifetime']
            # Here we want to increase the lifetime of logged in auth cookie for 20x for the iOs app
            if (self.isMobile() == 'ios' or self.isMobile() == 'android') and mode == 1:
                expires_days = expires_days * 20
            self.set_secure_cookie(auth_mech_value, auth_data_raw, domain=self.eg_hosttable_meta['cookie_domain'], expires_days=expires_days)

    def auth_data_delete(self, mode):
        '''
        For deleting authentication data on client side in a device independant way
        '''
        if self.x_device_auth_mech == 'cookie_based':
            auth_mech_value = MULTIUSE_AUTH_MODES[mode][self.x_device_auth_mech]
            self.clear_cookie(auth_mech_value, domain=self.eg_hosttable_meta['cookie_domain'])
            '''
            >> Clearing cookie from current domain (this can be different than the cookie domain). It is helpful, in situations when a WL client who didn't had an SSO feature from beginning.
               Now with SSO switch, cookie domain gets changed making all the cookie operations defined in "base.py" happening on new domain.
               This leaves the cookie on old domain un-cleared, which confuses the Javascript logic which relies on "eg_user" cookie being present.
            >> Also we are using a separate function defined in "sso_utils.py" because Tornado's "clear_cookie" can't delete multiple cookie with same name.
               We have a business case for this, as cookie name is same, with "domain" and/or "path" being different
            '''
            expireCookie(self.add_header, auth_mech_value, "", "/")

    async def sanitize_input(self, x):
        if x is None or isinstance(x, int):
            return x
        return await IOLoop.current().run_in_executor(None, bleach.clean, x)

    def hash_password(self, x):
        '''
        Converts password string to a hash string.
        '''
        return sha256(x.encode()).hexdigest()[:32]

    def isMobile(self):
        '''
        Distinguish client device based on header & cookie.
        Also, as the return type of this function can be String or Boolean, we have suggested guidelines on how to correctly build logic on top of this function:
            1. If the boolean of return evaluates to false, consider it coming from desktop
            2. If the boolean of return evaluates to true, add 2 additional checks:
                >> If its value is 'ios' consider it ios
                >> If its value is not 'ios' consider it mobile
            Above 2 points can be written in below fashion:
                is_mobile = isMobile()
                if is_mobile:
                    if is_mobile == 'ios':
                        print('ios')
                    else:
                        print('web_mobile')
                else:
                    print('web_desktop')
        '''
        # If 'pextn' cookie is available, then it implies that request is coming from iPhone app or mobile web powered by iOS react code
        pextn = self.get_cookie('pextn')
        if pextn == '1':
            return 'ios'
        elif pextn == '2':
            return 'ios_web_mobile'
        elif pextn == '3':
            return 'android'

        UA = self.request.headers.get('User-Agent')
        if UA:
            # Consider iPad as a desktop view to resolve issues on pages like Login and Signup.
            if 'iPad' in UA:
                return False
            if 'Mobile' in UA:
                return True
            if 'Android' in UA:
                return True
            if 'Silk/' in UA:
                return True
            if 'Kindle' in UA:
                return True
            if 'BlackBerry' in UA:
                return True
            if 'Opera Mini' in UA:
                return True
            if 'Opera Mobi' in UA:
                return True
        return False

    def isAndroidOrIos(self):
        return self.x_device_auth_mech == 'header_based' or self.isMobile() == 'ios'

    def write_api_response(self, data, status=True, msg="", code=None, diagnostic=None):
        '''
        Function to generate a standard response for API calls

        Function parameters:
            • data      : Data to be passed to the client
            • status    : Gives high level idea of request. Can have two possible values: True / False
            • msg       : Optional message

        Response parameters:
            • status    : Same idea of function parameter. Client should only start processing, if status is True
            • code      : If status is bad, code allows for more specific tagging of error type
                            > Currently it cannot be set explicitly by parent API handlers, because the requirements are not well chalked out.
                              At this point, it can have 2 values 200 / 400
                              So exists by design, but not exploited to full potential.
            • msg       : For human response that can be shown as alerts on client device
            • result    : Contains the data for the API call.
                          As per current design, it will have following keys:
                            > user
                            > data
            • diagnostic: Optional safe troubleshooting context. It must never
                          contain credentials, source paths, SQL or exception text.

        Rules:
            1. `user` key in `result` will be None, for non-logged in users
            2. `result` key will be None, if status is not True. In that case no data will be forwarded to client even though it is passed to this function
        '''
        status = True if status == True else False      # This is just to ensure that "status" flag nature is explicitly decided by Boolean and not by implicit type-casting
        if code is None:                                # If the code is not set explicitly, then switch between 200 & 400 based on status
            code = 200 if status else 400
        resp = {
            "status": status,
            "code": code,
            "msg": msg,
            "result": {'user': None, 'data': data} if status else None
        }
        if diagnostic is not None:
            resp['diagnostic'] = diagnostic
        # Update user data if logged in
        if status and self.current_user:
            resp['result']['user'] = {
                "name": self.current_user_name,
                "level": self.access_level
            }
        self.write(resp)


def privdomainauthenticated(method):
    '''
    Authentication check for pages to open only on privileged client's domain
    '''
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
            return method(self, *args, **kwargs)
        raise HTTPError(403, "Not priviledged domain authenticated")
    return wrapper


def adminauthenticated(method):
    '''
    Domain independant admin check based on user level
    '''
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if self.current_user and int(self.access_level) == 0:
            return method(self, *args, **kwargs)
        raise HTTPError(403, "Not admin authenticated")
    return wrapper


'''
level 8: Content Uploaders
   01. QuestionSubmit
   02. RenderTest
'''
def userLevel8(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # if login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.uri is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next=next_url))
            self.redirect(url)
        else:
            # Check access level for the logged in user
            if int(self.access_level) <= 8:
                return method(self, *args, **kwargs)
            raise HTTPError(403, "Not admin authenticated")
    return wrapper


'''
level 7: Assistant Content Managers
   01. QuestionSubmit
   02. RenderTest
   03. Testcreate
'''
def userLevel7(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # if login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.uri is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next=next_url))
            self.redirect(url)
        else:
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                if int(self.access_level) > 5 and self.__class__.__name__ in ['ClassroomAssistEditUser', 'EditCategories']:
                    raise HTTPError(403, "Not admin authenticated")
                if int(self.access_level) > 6 and self.__class__.__name__ in ['ClassroomAssistCreateUser', 'DynamicTestCreation', 'ClassroomAssistSchedules', 'ClassroomAssistAddOpenTests', 'ContentAllTest', 'ajaxCurrentAffairs', 'ajaxDailyNews', 'VideoCoursePackages', 'ELibraryPackages']:
                    raise HTTPError(403, "Not admin authenticated")
            # Check access level for the logged in user
            if int(self.access_level) <= 7:
                return method(self, *args, **kwargs)
            raise HTTPError(403, "Not admin authenticated")
    return wrapper


'''
level 6: Managers (CSM, Content, DM)
   01. SpecialPassStat
   02. QuestionDelete
   03. QuestionSubmit
   04. TestMetaEdit
   05. PackageAllot
   06. TaxonomyCreateHome
   08. TaxonomyCreateL3
   08. TaxonomyCreateL4
   10. TaxonomyCreateL5
   12. TaxonomyRenameL3
   13. TaxonomyRenameL4
   14. TaxonomyRenameL5
   15. TaxonomyReorder
   16. UserCreate
   17. CouponsHome
   18. CouponsActiveCount
   19. CouponsGroupCheck
   20. CouponCheckBySerialRange
Note:
L1 & L2 should be kept admin authenticaed because, any name chamge at this level would also
require package name updates, which content team is not aware of.
'''

def userLevel6(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # if login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.uri is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next=next_url))
            self.redirect(url)
        else:
            # Check access level for the logged in user
            if int(self.access_level) <= 6:
                return method(self, *args, **kwargs)
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                if int(self.access_level) <= 7 and self.__class__.__name__ in ['ExamReordering', 'SEO_L2PageTitleExamname']:
                    return method(self, *args, **kwargs)
            raise HTTPError(403, "Not admin authenticated")
    return wrapper


def userLevel5(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # if login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.uri is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next=next_url))
            self.redirect(url)
        else:
            # Check access level for the logged in user
            if int(self.access_level) <= 5:
                return method(self, *args, **kwargs)
            raise HTTPError(403, "Not admin authenticated")
    return wrapper


def techTeam(method):
    '''
    We are defining custome handlers for people for specific jobs as the current authentication methods cannot 
    allow single person role access without creating a new level for it. And we are currently short of levels.
    '''
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # if login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.uri is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next=next_url))
            self.redirect(url)
        else:
            # Check access level for the logged in user
            # 1         - Shashwat
            # 4771721   - Rajat Yadav
            # 6076501   - Manish Kushwaha
            # 41385     - Anusar Srivastava
            user_ids = [1, 4771721,6076501,41385]
            if self.request.host == 'stgtestseries.edugorilla.com':
                user_ids.extend([2758522, 2758523, 2758570, 2758550, 2758544, 2758541, 2758633, 2758644, 2759110, 2758564, 2758994, 2759166, 2758566, 2759250])
            if self.current_user in user_ids:
                return method(self, *args, **kwargs)
            raise HTTPError(403, "Not admin authenticated")
    return wrapper


def techManager(method):
    '''
    We are defining custome handlers for people for specific jobs as the current authentication methods cannot 
    allow single person role access without creating a new level for it. And we are currently short of levels.
    '''
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # if login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.uri is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next=next_url))
            self.redirect(url)
        else:
            # Check access level for the logged in user
            # 1         - Shashwat
            # 4771721   - Rajat Yadav
            # 6076501   - Manish Kushwaha
            # 41385     - Anusar Srivastava
            user_ids = [1, 4771721,6076501,41385]
            if self.request.host == 'stgtestseries.edugorilla.com':
                user_ids.extend([2758522, 2758523, 2758570, 2758550, 2758544, 2758541, 2758633, 2758644, 2759110, 2758564, 2758994, 2759166, 2759233])
            if self.current_user in user_ids:
                return method(self, *args, **kwargs)
            raise HTTPError(403, "Not admin authenticated")
    return wrapper


def salesTeam(method):
    '''
    This decorator is for sales team to allow access to specific tasks.
    '''
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # If login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.uri is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next=next_url))
            self.redirect(url)
        else:
            # Check access level for logged in user
            # 1         - Shashwat
            # 120       - Rohit Manglik
            # 41385     - Anusar Srivastava
            # 1955      - Vipul Mishra
            # 5687953   - Meenakshi
            # 6076501   - Manish Kushwaha
            user_ids = [1, 120, 41385, 1955, 5687953, 6076501]
            if self.request.host == 'stgtestseries.edugorilla.com':
                user_ids.extend([2758522, 2758523, 2758570, 2758550, 2758544, 2758541, 2758633, 2758644, 2758564, 2758994, 2759166, 2759110, 2759233])
            if self.current_user in user_ids:
                return method(self, *args, **kwargs)
            raise HTTPError(403, "Not admin authenticated")
    return wrapper


def customerSupport(method):
    '''
    This decorator is for customer support to allow access to specific tasks for both sales team and CSM team.
    '''
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # If login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.url is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next_url))
            self.redirect(url)
        else:
            # Check access level for logged in user
            # 1         - Shashwat
            # 1955      - Vipul Mishra
            if self.current_user in [1, 1955, 2759110]:
                return method(self, *args, **kwargs)
            raise HTTPError(403, "Not admin authenticated")
    return wrapper


def contentTeam(method):
    '''
    This decorator is for content team to allow access to specific tasks.
    '''
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # If login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.url is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next_url))
            self.redirect(url)
        else:
            # Check access level for logged in user
            # 1         - Shashwat
            # 1436      - Shubham
            # 124663    - Atif Zaheer Khan
            # 685215    - Sanjeev Pandey
            # 1872125   - Akansha Gupta
            # 4771721   - Rajat Yadav
            user_ids = [1, 1436, 124663, 685215, 1872125, 4771721]
            if self.request.host == 'stgtestseries.edugorilla.com':
                user_ids.extend([2758550, 2758541, 2758564, 2759110, 1436, 2759233])
            if self.current_user in user_ids:
                return method(self, *args, **kwargs)
            raise HTTPError(403, "Not admin authenticated")
    return wrapper


def userAccessByRole(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        # Check user login
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # if login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else: 
                    assert self.request.uri is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next=next_url))
                if next_url == '/wl_admin/live_classes' and self.request.method == 'POST':
                    action = self.get_body_argument('action', None)
                    if action == 'update_host_last_ping':
                        live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
                        utc_timestamp = datetime.utcnow()
                        error_msg = "Client ID- %s\t(Live Class ID- %s)\n%s\n\n" % (self.eg_hosttable_prefix, live_class_schedule_id, utc_timestamp)
                        with open('static/media/wl_client/251995/live_class_logged_out_error.log', 'a', encoding="utf-8") as f:                # Logging in static folder for easy accessibility and added a random number in the path to prevent unauthorized access
                            f.write(error_msg)
                        return self.write_api_response("", False, "You have been logged out. Please go back to login.")       # Show error message during a live class if user has been logged out.
            self.redirect(url)

        # Allow only if access is granted. allowed access levels [0, 1, 2, 3, 4, 5, 6, 10, 11, 12] and Three paramerers are used to check the access metioned in ds USER_ROLES: "self.__module__", "self.__class__.__name__", "method.__name__"
        elif self.access_level != 9 and method.__name__ in USER_ROLES[self.access_level]['allowed_modules'].\
                get(self.__module__, dict()).\
                get(self.__class__.__name__, set()):
            return method(self, *args, **kwargs)
        elif self.access_level != 9:
            chk_key = "%s.%s" % (self.__module__,list(USER_ROLES[self.access_level]['allowed_modules'][self.__module__].keys())[0])
            route = list(filter(lambda x:chk_key in str(x), self.application.settings['routes']))[0]
            redirect_url = route[0] if 'initial_call' in self.request.uri else "%s?action=auto_redirect" % route[0]
            self.redirect(redirect_url)
        else:
            raise HTTPError(403, "Not admin authenticated")
    return wrapper


def wlAdminAccess(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if not self.current_user:
            # If user is not logged in, redirect to login page
            url = self.settings['login_url']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # if login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.uri is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next=next_url))
            self.redirect(url)
        else:
            # Check access level for the logged in user
            if int(self.access_level) <= 8 or int(self.access_level) == 10:
                return method(self, *args, **kwargs)
            raise HTTPError(403, "Not admin authenticated")
    return wrapper
