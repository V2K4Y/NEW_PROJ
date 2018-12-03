from tornado.web import RequestHandler, HTTPError
from tornado.ioloop import IOLoop
import functools
from uuid import uuid4
from datetime import datetime, timedelta
import bleach
from hashlib import sha256


class BaseHandler(RequestHandler):
    # Over-riding the default behaviour as our authentication requires async call
    # Also making host authentication common part of all routes
    async def prepare(self):
        '''
        Overriding prepare() for acheieving 2 objectives
            1. Async Behaviour: Against the default behaviour, our prepare is async
            2. Host Authentication: For whitelabelling
        '''
        # Host authentication
        hostname = self.request.headers.get('Host')
        # Redirection for www cannot be done at nginx level because there is no specific server name for the default server block
        # Hence as of now, handling it here
        hostname = hostname.replace('www.', '')
        self.eg_hosttable_prefix = self.settings['whitelabel_clientlist'].get(hostname, dict()).get('id')
        if self.eg_hosttable_prefix is None:
            raise HTTPError(403, "Host not authenticated")
        # Cookie authentication
        self.eg_hosttable_meta = self.settings['whitelabel_clientlist'][hostname]
        cookie_data = self.get_secure_cookie("eg_user", max_age_days=0.25)
        if cookie_data:
            user_id, c_token = cookie_data.decode().split(";")
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT token, user_name, access_level, user_id FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                    res = await connection.fetchrow(q, int(user_id))    # As its a secure cookie, any tampering in data would lead to cookie, getting rejected. 
                    self.settings['log'].info(" ## DB_CALL: Verifying login session from eg_login_session.")
            if res and res['token'] == c_token:
                self.current_user = res['user_id']
                self.current_user_name = res['user_name']
                self.access_level = res['access_level']
            else:
                # Explicitly expiring the eg_user cookie in this case becasue the Login / Signup is dependant on the presence
                # of eg_user cookie being present. Hence if the cookie is expired without logout, clear from browser.
                self.settings['log'].info(" >> Cookie token not existing in eg_login_session.")
                self.clear_cookie("eg_user")
        else:
             self.settings['log'].info(" >> No login cookie exists.")

    '''
    As long as its guaranteed that LoginHandler is only responsible to call set_current_user,
    there can be no tampering done with access_level being kept in eg_login_session, instead of being picked from eg_user.
    This is kept for 1 reason:
        1. To prevent database call to check user access level on every page, as it can be done during the same call of cookie check to eg_login_session.
    This has 2 implications:
        1. As eg_login_sessison is only set at login.
           So any changes (like name, access_leve) to the eg_user, will be visible only after logout & login.
           (In almost all cases the username shouldn't be picked from the one present in eg_login_session. This is kept mostly for the menu regions,
            that need to display user name on almost all pages.
            For example in user_profile page, the user_name along with other details will be picked from eg_usermeta.
            Hence its should be understood very clearly why the user_name is explicitly stored in eg_login_session.)
        2. Its very important that set_current_user, is only called by LoginHandler, otherwise it can be a security risk.
    '''
    async def set_current_user(self, user_id, user_name, access_level):
        # This sets the session in database, and also sets cookie in user's browser
        # Username is kept in table to prevent a query lookup of name from user_id
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Delete any pre-existing token for that user
                q = "DELETE FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                await connection.execute(q, user_id)
                # Set the new token for that user
                # Asynchronicity unverified, hence running in executor
                token = await IOLoop.current().run_in_executor(None, uuid4)
                token = token.hex
                q = "INSERT INTO eg_%s_login_session (user_id, user_name, token, access_level) VALUES($1, $2, $3, $4);" % self.eg_hosttable_prefix
                await connection.execute(q, user_id, user_name, token, access_level)
        cookie_data = "%s;%s" % (user_id, token)
        self.set_secure_cookie("eg_user", cookie_data, expires_days=0.25)

    async def logout_current_user(self):
        cookie_data = self.get_secure_cookie("eg_user")
        if cookie_data:
            user_id = cookie_data.decode().split(";")[0]
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Delete any pre-existing token for that user
                    q = "DELETE FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                    await connection.execute(q, int(user_id))
            # Expire the cookie
            self.clear_cookie("eg_user")

    async def sanitize_input(self, x):
        if x is None:
            return x
        return await IOLoop.current().run_in_executor(None, bleach.clean, x)

    '''
    Utility to convert password string to a hash string.
    '''
    def hash_password(self, x):
        return sha256(x.encode()).hexdigest()[:32]

    def isMobile(self):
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


'''
level 5: For whitelabel admins
'''
def userLevel4(method):
    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        if self.current_user and int(self.access_level) <= 4:
            return method(self, *args, **kwargs)
        raise HTTPError(403, "Not admin authenticated")
    return wrapper