from tornado.web import RequestHandler, HTTPError
from tornado.ioloop import IOLoop
import functools
from uuid import uuid4
from datetime import datetime, timedelta
import bleach
from hashlib import sha256


class BaseHandler(RequestHandler):
    async def prepare(self):
        '''
        Overriding prepare() for acheieving 2 objectives
            1. Host Authentication: For whitelabelling
            2. Set x_device for distingusing calls among various deployed applications
            3. Async User Authentication: Against the default behaviour, our prepare is async
        
        Following paramers are set here:
            > eg_hosttable_prefix   :   INT     : Holds the index for WL client table based on requester domain
            > eg_hosttable_meta     :   DICT    : Holds the various meta-data related to WL client based on requester domain
            > x_device              :   STR     : Holds the device type of requester based on our classification (this affects auth data set & get)
            > current_user          :   INT     : Holds user id of requester
            > current_user_name     :   STR     : Holds name of requester
            > access_level          :   INT     : Holds access level associated with requester
        '''
        # STEP 1: Host authentication
        hostname = self.request.headers.get('Host', '')
        # Redirection for www cannot be done at nginx level because there is no specific server name for the default server block
        # Hence as of now, handling it here
        hostname = hostname.replace('www.', '')
        self.eg_hosttable_prefix = self.settings['whitelabel_clientlist'].get(hostname, dict()).get('id')   # This ugly construct is just to do 2 operations into 1 (key check & value access)
        if self.eg_hosttable_prefix is None:
            raise HTTPError(403, "Host not authenticated")
        self.eg_hosttable_meta = self.settings['whitelabel_clientlist'][hostname]

        # STEP 2: Set X-Device 
        self.set_x_device()

        # STEP 3: User Authentication
        auth_data = self.auth_data_get()
        if auth_data:
            user_id, token = auth_data
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT token, user_name, access_level, user_id FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                    res = await connection.fetchrow(q, user_id)
                    self.settings['log'].info(" ## DB_CALL: Verifying login session from eg_login_session.")
            if res and res['token'] == token:
                self.current_user = res['user_id']
                self.current_user_name = res['user_name']
                self.access_level = int(res['access_level'])
            else:
                # Explicitly deleting the auth data in this case becasue some client UI like Login, Signup, Header is dependant on the presence of auth data key (independant of value).
                # This is in favour of the design that there cannot exist a wrong token on client side. And if it does otherwise, it needs to be removed.
                self.settings['log'].info(" >> Auth token not existing in eg_login_session.")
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
                q = "DELETE FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                await connection.execute(q, user_id)
                # Set new token for user
                token = uuid4().hex
                q = "INSERT INTO eg_%s_login_session (user_id, user_name, token, access_level) VALUES($1, $2, $3, $4);" % self.eg_hosttable_prefix
                await connection.execute(q, user_id, user_name, token, access_level)
        self.auth_data_set(user_id, token)

    async def logout_current_user(self):
        auth_data = self.auth_data_get()
        if auth_data:
            user_id = auth_data[0]
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Delete any pre-existing token for that user
                    q = "DELETE FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                    await connection.execute(q, user_id)
            # Delete auth data on client side
            self.auth_data_delete()

    def set_x_device(self):
        '''
        This function is to distinguish API call coming from different apps.
        The idea is not to give them separate routes as it would fragment things.
        At a higher level, it should be outsourced to a single function, and it will figure out the nuiances.
        '''
        allowed_xda = {'android'}
        xda = self.request.headers.get('X-Device-Accept', None)
        if xda in allowed_xda:
            self.x_device = xda
        else:
            self.x_device = None

    def auth_data_get(self):
        '''
        This function is to interpret the authentication data coming from client side and dump in a standard format,
        independant of the client device. So everything boils down to a common aspect at the lower level.
        The final dump is of the following format:
        user_id;token
        '''
        auth_data_raw = None
        if self.x_device == 'android':
            # For android based device
            auth_data_raw = self.request.headers.get('X-Device-Auth', None)
        else:
            # For browser based device
            cookie_data = self.get_secure_cookie("eg_user", max_age_days=3)  # As its a secure cookie, any tampering in data would lead to cookie, getting rejected. 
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
        if self.x_device == 'android':
            # For android based device
            self.set_header("X-Device-Auth", auth_data_raw)
        else:
            # For browser based device
            self.set_secure_cookie("eg_user", auth_data_raw, expires_days=3)

    def auth_data_delete(self):
        '''
        For deleting authentication data on client side in a device independant way
        '''
        # 1. For browser based device
        self.clear_cookie("eg_user")

    async def sanitize_input(self, x):
        if x is None:
            return x
        return await IOLoop.current().run_in_executor(None, bleach.clean, x)

    def hash_password(self, x):
        '''
        Converts password string to a hash string.
        '''
        return sha256(x.encode()).hexdigest()[:32]

    def isMobile(self):
        '''
        Distinguish client device based on header
        '''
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

def adminauthenticated(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if self.current_user and int(self.access_level) == 0:
            return method(self, *args, **kwargs)
        raise HTTPError(403, "Not admin authenticated")
    return wrapper


'''
level 7: For content team with only responsibility to:
   01. QuestionSubmit
   02. RenderTest
'''
def userLevel7(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if self.current_user and int(self.access_level) <= 7:
            return method(self, *args, **kwargs)
        raise HTTPError(403, "Not admin authenticated")
    return wrapper


'''
level 6: For content team head with reponsibility to:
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
        if self.current_user and int(self.access_level) <= 6:
            return method(self, *args, **kwargs)
        raise HTTPError(403, "Not admin authenticated")
    return wrapper

def userLevel5(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if self.current_user and int(self.access_level) <= 5:
            return method(self, *args, **kwargs)
        raise HTTPError(403, "Not admin authenticated")
    return wrapper