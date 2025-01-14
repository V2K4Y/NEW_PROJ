'''
Ways in which this differs from "base.py" and why it needed independant existence

    1. Different authentication for "prepare"
        • Host authentication: Can be accessible from only on host corresponding to `whitelabel_priviledge_client_id`
        • User authentication: Happens on global user table "eg_global_users"
    
    2. Different "auth" key
        • All "auth" operations happens for key: "eg_global_user"
          This contrasts with base.py which operates on: "eg_user"
'''

from tornado.web import RequestHandler, HTTPError
from tornado.ioloop import IOLoop
import bleach
import functools
from hashlib import sha256
from uuid import uuid4
import urllib.parse
from urllib.parse import urlencode
from settings import requestHandlerErrorLogging


USER_ROLES = {
    # As of now these users are the people, who made some actions at some point of time,
    # and then left the company. So just to preserve their history, and keep things in an organized way
    # we designated a band for it where they wouldn't have any access but still exist.
    9: {
        'allowed_modules': {}
    },
    # Only analytics view access meant for extrenal team usage
    8: {
        'allowed_modules': {
            'handlers.global_user_common': {
                'Logout': {'get'},
                'PaymentAnalytics': {'get'},
                'CohortAnalytics': {'get'},
                'ExamBasedAnalytics': {'get'}
            },
            'handlers.global_user_api': {
                'PaymentAnalytics': {'post'},
                'CohortAnalytics': {'post'},
                'ExamBasedAnalytics': {'post'}
            }
        },
    },
    # Internal sales team BDAs who are only allowed to see their client sales and their performance
    # Below part is kept empty intentionally and needs to be validated to achieve above mentioned characterestic
    7: {
        'allowed_modules': {
            'handlers.global_user_common': {
                'Logout': {'get'},
                'Clients': {'get'},
                'PostSalesAutomation': {'get'},
                'WL_Client_Analytics_Sales': {'get'},
                'Sales_Team_Performance': {'get'},
                'WL_Client_Analytics_Earnings': {'get'}
            },
            'handlers.global_user_api': {
                'Clients': {'get'},
                'PostSalesAutomation': {'get', 'post'},
                'WL_Client_Analytics_Sales': {'get', 'post'},
                'Sales_Team_Performance': {'get', 'post'},
                'WL_Client_Analytics_Earnings': {'post'},
            }
        },
    },
    # Internal sales team managers who can update whitelabel client details and have most of the views associated with it visible to them
    6: {
        'allowed_modules': {
            'handlers.global_user_common': {
                'Logout': {'get'},
                'Clients': {'get'},
                'PostSalesAutomation': {'get'},
                'WL_Client_Analytics_Sales': {'get'},
                'Sales_Team_Performance': {'get'},
                'WL_Client_Analytics_Earnings': {'get'},
                'Sales_Team_Target': {'get'},
            },
            'handlers.global_user_api': {
                'Clients': {'get'},
                'PostSalesAutomation': {'get', 'post'},
                'WL_Client_Analytics_Sales': {'get', 'post'},
                'Sales_Team_Performance': {'get', 'post'},
                'Sales_Team_Target': {'get', 'post'},
                'WL_Client_Analytics_Earnings': {'post'},
            }
        },
    },
    # Internal content team managers. They have access to eduogrilla analytics as well as the home dashboard
    5: {
        'allowed_modules': {
            'handlers.global_user_common': {
                'Logout': {'get'},
                'Homepage': {'get'},
                'Clients': {'get'},
                'PostSalesAutomation': {'get'},
                'Sales_Team_Target': {'get'},
                'Sales_Team_Performance': {'get'},
                'WL_Client_Analytics_Sales': {'get'},
                'WL_Client_Analytics_Earnings': {'get'}
            },
            'handlers.global_user_api': {
                'Homepage': {'get'},
                'Clients': {'get', 'post'},
                'PostSalesAutomation': {'get', 'post'},
                'WL_Client_Analytics_Sales': {'get', 'post'},
                'WL_Client_Analytics_Settle_iOS_Transactions': {'get', 'post'},
                'WL_Client_Analytics_Earnings': {'post'},
                'Sales_Team_Target': {'get', 'post'},
                'Sales_Team_Performance': {'get', 'post'},
            }
        },
    },
    # Internal customer success members. They have rights similar to sales team managers, but have views to only the clients that are allotted to them.
    4: {
        'allowed_modules': {
            'handlers.global_user_common': {
                'Logout': {'get'},
                'Homepage': {'get'},
                'Clients': {'get'},
                'WL_Client_Analytics_Sales': {'get'}
            },
            'handlers.global_user_api': {
                'Homepage': {'get'},
                'Clients': {'get', 'post'},
                'WL_Client_Analytics_Sales': {'get', 'post'}
            }
        },
    },
    # Support team members
    3: {
        'allowed_modules': {
            'handlers.global_user_common': {
                'Logout': {'get'},
                'Homepage': {'get'},
                'Clients': {'get'},
                'PostSalesAutomation': {'get'},
                'PostSalesAutomationSupport': {'get'},
                'Sales_Team_Target': {'get'},
                'Sales_Team_Performance': {'get'},
                'WL_Client_Analytics_Sales': {'get'},
                'WL_Client_Analytics_Earnings': {'get'}
            },
            'handlers.global_user_api': {
                'Homepage': {'get'},
                'Clients': {'get', 'post'},
                'PostSalesAutomation': {'get', 'post'},
                'WL_Client_Analytics_Sales': {'get', 'post'},
                'WL_Client_Analytics_Settle_iOS_Transactions': {'get', 'post'},
                'WL_Client_Analytics_Earnings': {'post'},
                'Sales_Team_Target': {'get', 'post'},
                'Sales_Team_Performance': {'get', 'post'},
            }
        },
    },
    0: {
        'allowed_modules': {
            'handlers.global_user_common': {
                'Logout': {'get'},
                'Homepage': {'get'},
                'Clients': {'get'},
                'PostSalesAutomation': {'get'},
                'PostSalesAutomationSupport': {'get'},
                'UpcomingExams': {'get'},
                'WL_Client_Analytics_Sales': {'get'},
                'WL_Client_Analytics_Earnings': {'get'},
                'Sales_Team_Target': {'get'},
                'Sales_Team_Performance': {'get'},
                'PaymentAnalytics': {'get'},
                'CohortAnalytics': {'get'},
                'ExamBasedAnalytics': {'get'},
                'AddClient': {'get'}
            },
            'handlers.global_user_api': {
                'Homepage': {'get'},
                'Clients': {'get', 'post'},
                'PostSalesAutomation': {'get', 'post'},
                'UpcomingExams': {'get', 'post'},
                'WL_Client_Analytics_Sales': {'get', 'post'},
                'WL_Client_Analytics_Settle_iOS_Transactions': {'get', 'post'},
                'WL_Client_Analytics_Earnings': {'post'},
                'Sales_Team_Target': {'get', 'post'},
                'Sales_Team_Performance': {'get', 'post'},
                'PaymentAnalytics': {'post'},
                'CohortAnalytics': {'post'},
                'ExamBasedAnalytics': {'get', 'post'},
                'AddClient': {'get', 'post'}
            }
        },
    }
}


class GlobalUser_BaseHandler(RequestHandler):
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
        '''
        Overriding prepare() for acheieving 2 objectives:
            1. Host Authentication
            2. Async User Authentication

        Following paramers are set here:
            > current_user          :   INT     : Holds user id of requester
            > current_user_name     :   STR     : Holds name of requester
            > access_level          :   INT     : Holds access level associated with requester
        '''
        hostname = self.request.headers.get('Host', '')
        # Redirection for www cannot be done at nginx level because there is no specific server name for the default server block
        # Hence as of now, handling it here for both type of client who onboarded with/without www
        eg_hosttable_prefix = self.settings['whitelabel_clientlist'].get(hostname, dict()).get('id')   # This ugly construct is just to do 2 operations into 1 (key check & value access)
        if eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
            hostname_without_www = hostname.replace('www.', '')
            eg_hosttable_prefix = self.settings['whitelabel_clientlist'].get(hostname_without_www, dict()).get('id')   # This ugly construct is just to do 2 operations into 1 (key check & value access)
            if eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                raise HTTPError(403, "Host not authenticated")


        auth_data = self.auth_data_get()
        if auth_data:
            user_id, token = auth_data
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT token, user_name, access_level, user_id FROM eg_global_login_session WHERE user_id=$1;"
                    res = await connection.fetchrow(q, user_id)
            if res and res['token'] == token:
                self.current_user = res['user_id']
                self.current_user_name = res['user_name']
                self.access_level = int(res['access_level'])
            else:
                # Explicitly deleting the auth data in this case becasue some client UI like Login, Signup, Header is dependant on the presence of auth data key (independant of value).
                # This is in favour of the design that there cannot exist a wrong token on client side. And if it does otherwise, it needs to be removed.
                self.auth_data_delete()
        else:
            self.settings['log'].info(" >> No auth data. User not signed in.")

    async def set_current_user(self, user_id, user_name, access_level):
        '''
        As long as its guaranteed that LoginHandler is only responsible to call set_current_user,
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
        '''
        # This sets the session in database, and auth data on client device.
        # Username is kept in table to prevent a query lookup of name from user_id
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Delete any pre-existing token for that user
                q = "DELETE FROM eg_global_login_session WHERE user_id=$1;"
                await connection.execute(q, user_id)
                # Set new token for user
                token = uuid4().hex
                q = "INSERT INTO eg_global_login_session (user_id, user_name, token, access_level) VALUES($1, $2, $3, $4);"
                await connection.execute(q, user_id, user_name, token, access_level)
        self.auth_data_set(user_id, token)

    async def logout_current_user(self):
        auth_data = self.auth_data_get()
        if auth_data:
            user_id = auth_data[0]
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Delete any pre-existing token for that user
                    q = "DELETE FROM eg_global_login_session WHERE user_id=$1;"
                    await connection.execute(q, user_id)
            # Delete auth data on client side
            self.auth_data_delete()

    def auth_data_get(self):
        '''
        This function is to interpret the authentication data coming from client side and dump in a standard format,
        independant of the client device. So everything boils down to a common aspect at the lower level.
        The final dump is of the following format:
        user_id;token
        '''
        auth_data_raw = None
        # 1. For browser based device
        cookie_data = self.get_secure_cookie("eg_global_user", max_age_days=3)  # As its a secure cookie, any tampering in data would lead to cookie, getting rejected. 
        if cookie_data:
            auth_data_raw = cookie_data.decode()
        # Normalize auth data for later verification
        if auth_data_raw:
            auth_data = auth_data_raw.split(';')
            if len(auth_data) == 2 and auth_data[0].isdigit():
                auth_data[0] = int(auth_data[0])
                return auth_data

    def auth_data_set(self, user_id, token):
        '''
        For setting authentication data on client side in a device independant way
        '''
        auth_data_raw = "%s;%s" % (user_id, token)
        # 1. For browser based device
        self.set_secure_cookie("eg_global_user", auth_data_raw, expires_days=3)

    def auth_data_delete(self):
        '''
        For deleting authentication data on client side in a device independant way
        '''
        # 1. For browser based device
        self.clear_cookie("eg_global_user")

    async def sanitize_input(self, x):
        if x is None:
            return x
        return await IOLoop.current().run_in_executor(None, bleach.clean, x)

    def hash_password(self, x):
        '''
        Converts password string to a hash string.
        '''
        return sha256(x.encode()).hexdigest()[:32]

    def write_api_response(self, data, status=True, msg=""):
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

        Rules:
            1. `user` key in `result` will be None, for non-logged in users
            2. `result` key will be None, if status is not True. In that case no data will be forwarded to client even though it is passed to this function
        '''
        status = True if status == True else False      # This is just to ensure that "status" flag nature is explicitly decided by Boolean and not by implicit type-casting
        resp = {
            "status": status,
            "code": 200 if status else 400,
            "msg": msg,
            "result": {'user': None, 'data': data} if status else None
        }
        # Update user data if logged in
        if status and self.current_user:
            resp['result']['user'] = {
                "name": self.current_user_name,
                "level": self.access_level
            }
        self.write(resp)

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

        UA = self.request.headers.get('User-Agent')
        if UA:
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


def userAccessRoleManager(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        # Check user login
        if not self.current_user:
            url = self.settings['login_url_global_user']
            if "?" not in url:
                if urllib.parse.urlsplit(url).scheme:
                    # if login url is absolute, make next absolute too
                    next_url = self.request.full_url()
                else:
                    assert self.request.uri is not None
                    next_url = self.request.uri
                url += "?" + urlencode(dict(next=next_url))
            return self.redirect(url)
        # Allow only if access is granted. Three paramerers are used to check that: "self.__module__", "self.__class__.__name__", "method.__name__"
        if method.__name__ in USER_ROLES[self.access_level]['allowed_modules'].\
                get(self.__module__, dict()).\
                get(self.__class__.__name__, set()):
            return method(self, *args, **kwargs)
        else:
            # If the error came due to an API, return in standard API format error, otherwise render the access denied error HTML template.
            if self.__module__ == "handlers.global_user_api":
                return self.write_api_response("", False, "You are not allowed for this action. Contact your manager.")
            else:
                return self.render('global_user/HTTP403.html')
    return wrapper