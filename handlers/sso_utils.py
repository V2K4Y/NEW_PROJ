"""
Utils defined below help to create a cross-domain cookie authentication flow.
This flow enables a user logged in at "abc.com", to auto-login at "def.abc.com",
where:
    • "abc.com" is Primary Domain
    • "def.abc.com" is Test Series Domain

This will require exchanging cookie for user details from between app servers of "abc.com" and "def.abc.com".
Ones user details are obtained we can invoke the function "autoLoginSignupSSO()".

Note: "autoLoginSignupSSO()" also gets called from another SSO flow, where user login is reuqired through popup.
"""

import random
import re, os, json
from uuid import uuid4

import aiohttp
from tornado.web import HTTPError
from tornado.httpclient import AsyncHTTPClient
from settings import updateTransactioAndRevenueEarning


def verifiedSSORespToOIDCFmt(sso_response):
    '''
    Extracts the "user_info" part of SSO endpoint integrations and converts it into an acceptable OIDC format.
    We are referring the format as OIDC format because the 
    
    This function is created to bridge the gap between different datastructure structures used by 2 players so that
    the common function "autoLoginSignupSSO()" can be used by both. Below description describes this difference.

        a) Player 1: "OIDC Provider" running at oauth.preparetestseries.com
            Project: https://bitbucket.org/edugorilla/oidc-provider/src/master/

            This can been seen by a call in file "handlers/openid_client.py" inside class "SSO_Auth_Callback"
            As the input is coming directly from our Provider, we don't check for consistency. Though a check can still be added.
            This is the official acceptable format.

        b) Player 2: SSO Client Endpoints
            These are endpoints created for testseries whitelabel clients, and its format corresponds as mentioned in the documentation.
            As these are coming from other clients, we have written a function "validateSSOLoginEndpointResponse()" to verifies it at stage 1.

    The format for "Player 2" is different in following aspects:
        >> As its coming from SSO endpoint it has extra keys containing message and status codes.
        >> The key names were changed to make it more human readable and friendly.

    So we are writing the below conversion. Its meant to be used for requests coming from Player 2.
    '''
    user_data = sso_response['user_info']
    user_info = {
        # All the json keys obtained in response are openid compliant except `phone`
        'user_name': user_data['name'],
        'user_email': user_data['email'],
        'user_phone': user_data['phone'],
        'picture': user_data['picture']
    }
    return user_info


async def autoLoginSignupSSO(self, oidc_fmt_user_info, just_get_user_id=False, logged_in_user_token=None):
    """
    AUTO-LOGIN / AUTO-SIGNUP

    • This function is meant to AUTO-LOGIN user if already exists, or AUTO-SIGNUP and LOGIN if its the first time.
      Hence its very important that "oidc_fmt_user_info" passed here should has been verified and in proper format.
      As of now its guaranteed that:
          1. For "OIDC Provider", DS directly used
             This can been seen by a call in file "handlers/openid_client.py" inside class "SSO_Auth_Callback"
  
          2. For "SSO Client endpoint" DS is treated with:
                  "validateSSOLoginEndpointResponse()"
                  "verifiedSSORespToOIDCFmt()"
            This can been seen by a call in current file inside function "SSOUsingCrossDomainCookie()"

    • Function argument: "just_get_user_id".
      It is used in cases when we are just interested in getting the user id after after creating a new user or getting
      id based on the passed user details.
      In such cases no cookie will be set and only "user_id" will be returened by this function.

    • Function argument: "logged_in_user_token".
      The idea of "logged_in_user_token" is to allow simultaneous login of same user on another system, without logging-out from the current system.
      You can find more about it by looking into its usage in "base.py" function "set_current_user"
    """
    ######################################################
    # Email should always be in lower case because that is how they are stored in database and uniquness check is applied with that convention.
    # This assumption is integral and used throughout the project. Therefore to ensure this integrity we can't trust external SSO API clients to ensure it, and hence we do it ourselves.
    if oidc_fmt_user_info['user_email']:
        oidc_fmt_user_info['user_email'] = oidc_fmt_user_info['user_email'].lower()

    # Check if user already exists
    user_data = None

    async with self.settings['pool'].acquire() as connection:
        if oidc_fmt_user_info['user_email']:
            # Check with user_email first
            q = "SELECT * FROM eg_%s_users WHERE user_email=$1;" % self.eg_hosttable_prefix
            user_data = await connection.fetchrow(q, oidc_fmt_user_info['user_email'])
        if not user_data and oidc_fmt_user_info['user_phone']:
            # Check with user_phone if not found with user_email
            q = "SELECT * FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
            user_data = await connection.fetchrow(q, oidc_fmt_user_info['user_phone'])
    ######################################################
    if user_data:
        # Check if "ID needs to be returned" or "cookie needs to be set for AUTO-LOGIN"
        if just_get_user_id:
            return user_data['id']
        else:
            # AUTO-LOGIN
            await self.set_current_user(user_data['id'], user_data['user_name'], user_data['access_level'], logged_in_user_token)
    else:
        # AUTO-SIGNUP
        """
        >> Its guaranteed that either 'user_phone' or 'user_email' has to be present. Both cannot be absent
           So we are filling up here before DB insert to prevent any NULL exception
        >> Also
                • email follws the general form: <...>@random.com
                • phone follws the general form: 000<...>
            So later we can ping users to update their profile based on this pattern.
        """
        if not oidc_fmt_user_info['user_email']:
            oidc_fmt_user_info['user_email'] = "%s@random.com" % oidc_fmt_user_info['user_phone']
        if not oidc_fmt_user_info['user_phone']:
            oidc_fmt_user_info['user_phone'] = "000%s" % self.hash_password(oidc_fmt_user_info['user_email'])[:7]
        if not oidc_fmt_user_info.get('user_password'):
            oidc_fmt_user_info['user_password'] = oidc_fmt_user_info['user_email'] + str(random.randint(0,100000))
        hpassword = self.hash_password(oidc_fmt_user_info['user_password'])
        
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                xda_device = "sso"
                # Get xda_device_id from eg_xda_devices
                q = "SELECT ID FROM eg_xda_devices WHERE device_name=$1;"
                xda_device_id = await connection.fetchval(q, xda_device)

                q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, xda_device_id) VALUES ($1, $2, $3, $4, $5) RETURNING ID;" % self.eg_hosttable_prefix
                uid = await connection.fetchval(q, oidc_fmt_user_info['user_name'], oidc_fmt_user_info['user_email'], hpassword, oidc_fmt_user_info['user_phone'], xda_device_id)
                q = "INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value) VALUES($1, 'city', '_ _ _'), \
                                                                            ($1, 'state', '_ _ _'), \
                                                                            ($1, 'qualification', '_ _ _'), \
                                                                            ($1, 'coi', '[]'), \
                                                                            ($1, 'profile_pic', '%s');" % (self.eg_hosttable_prefix, oidc_fmt_user_info['picture'] if oidc_fmt_user_info['picture'] else "")
                await connection.execute(q, uid)
                # Save vle id in user meta for eDwaar
                if oidc_fmt_user_info.get('vle_id'):
                    q = "INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value) VALUES ($1, $2, $3);" % self.eg_hosttable_prefix
                    await connection.execute(q, uid, 'vle_id', oidc_fmt_user_info.get('vle_id'))
        # Check if "ID needs to be returned" or "cookie needs to be set for AUTO-LOGIN"
        if just_get_user_id:
            # Set header to distinguish between login & signup
            self.set_header('x-signup', 1)
            return uid
        else:
            # AUTO-LOGIN
            await self.set_current_user(uid, oidc_fmt_user_info['user_name'], 9, logged_in_user_token)


def validateSSOLoginEndpointResponse(sso_resp):
    """
    Below fuction has a copy in "OIDC Provider" project.
    Do update it there in case of any logic change.

    TODO: THIS COPY ISN'T AHEAD OF THE VERSION IN THE OTHER PROJECT. PLEASE UPDATE THERE AND REMOVE THIS COMMENT
    """
    response_ds = [False, ""]       # [validation status, validation error message]
    if not sso_resp:
        msg = "SSO ERROR: Invalid response"
        response_ds[1] = msg
        return response_ds

    # Check primary level keys
    if not all(map(lambda x: x in sso_resp, ['status', 'msg', 'user_info'])):
        msg = "SSO ERROR: Keys missing from ['status', 'msg', 'user_info']"
        response_ds[1] = msg
        return response_ds

    # Check data-type of 'status' and 'user_info'
    if not isinstance(sso_resp['status'], bool):
        msg = "SSO ERROR: Invalid status data-type"
        response_ds[1] = msg
        return response_ds
    if not isinstance(sso_resp['user_info'], dict):
        msg = "SSO ERROR: Invalid user_info data-type"
        response_ds[1] = msg
        return response_ds

    # Check inner level keys if status is True
    if sso_resp['status']:
        if not all(map(lambda x: x in sso_resp['user_info'], ['name', 'email', 'phone', 'picture'])):
            msg = "SSO ERROR: Keys missing from ['name', 'email', 'phone', 'picture']"
            response_ds[1] = msg
            return response_ds
        # Ensure that either of phone or email is present
        phone, email = sso_resp['user_info']['phone'].strip(), sso_resp['user_info']['email'].strip()
        if not phone and not email:
            msg = "SSO ERROR: Either 'phone' or 'email' required"
            response_ds[1] = msg
            return response_ds
        # Ensure 'phone' or 'email' have correct formatting
        if phone:
            if not phone.isdigit() or len(phone) != 10:
                msg = "SSO ERROR: Invalid phone number"
                response_ds[1] = msg
                return response_ds
        if email:
            # https://stackoverflow.com/questions/742451/what-is-the-simplest-regular-expression-to-validate-emails-to-not-accept-them-bl#answer-742588
            if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', email):
                msg = "SSO ERROR: Invalid email"
                response_ds[1] = msg
                return response_ds
        # If the control came till this point, it implies everything was valid
        response_ds[0] = True

    return response_ds


async def SSOUsingCrossDomainCookie(self):
    """
    Auto-Login user using the cross domain login cookie.
    If cross domain cookie found, then authenticate it with the Whitelabel Client endpoint and get user details.
    Then call `autoLoginSignupSSO()` which logs-in the user with current domain's cookie.

    For all of these steps to succeed, 2 checks are critical, as they are external server dependency:
        1. A valid remote server SSO endpoint should exists for cookie exchange
        2. The user data response from SSO endpoint should be valid
    """
    # Get "client_login_cookie_name" and "client_cookie_authentication_endpoint" infromation from database
    async with self.settings['pool'].acquire() as connection:
        q = "SELECT client_login_cookie_name, client_cookie_authentication_endpoint, client_api_key FROM eg_oauth2_clients WHERE origin_wl_id=$1;"
        db_result_sso_details = await connection.fetchrow(q, self.eg_hosttable_prefix)
    if not db_result_sso_details:
        # This can happen if the sso feature was enabled but the client wasn't registered from oauth page
        return

    client_login_cookie_name = db_result_sso_details['client_login_cookie_name']
    client_cookie_authentication_endpoint = db_result_sso_details['client_cookie_authentication_endpoint']
    client_api_key = db_result_sso_details['client_api_key']

    if not client_login_cookie_name or not client_cookie_authentication_endpoint:
        # This can happen if the client was registered from the oauth page, but its cookie authentication endpoint
        # details haven't been configured yet
        return

    # Check if main domain logged in cookie exists
    client_logged_in_cookie = crossDomainCookie_GET(self, client_login_cookie_name)

    # If exists, start sso cookie authentication flow
    if client_logged_in_cookie:
        # Check 1: Ensure enpoint should exists for cookie exchange
        if not client_cookie_authentication_endpoint:
            # Don't even think of deleting the cross-domain cookie here.
            # Just because the user didn't configure the cookie authentication endpoint, doesn't mean we will logout him/her from the primary domain
            return

        # This procedure is only for client id: 431, 786, 985, 1992, 2792, 4795
        # aiohttp is not working properly for these clients
        if self.eg_hosttable_prefix in [431, 786, 985, 1992, 2792, 4795]:
            headers = {
                "Content-Type": "application/json",
                "Cookie": "%s=%s" % (client_login_cookie_name, client_logged_in_cookie[client_login_cookie_name])
            }
            if client_api_key:
                headers['Authorization'] = client_api_key
            http_client = AsyncHTTPClient()
            try:
                resp = await http_client.fetch(client_cookie_authentication_endpoint, method='POST', headers=headers, body='')
                sso_resp = json.loads(resp.body.decode("utf-8"))
            except Exception:
                # Incase if the user gives invalid URL or the server faults an error. We handle it here
                # And the cookie will eventually be cleared. So in the subsequent requests, it won't wait again.
                # Howevere the drawback is that the user will get logged out from the main site.
                sso_resp = dict()

        else :
            headers = {
                "Content-Type": "application/json"
            }
            if client_api_key:
                headers['Authorization'] = client_api_key
            # Query the endpoint for user data
            async with aiohttp.ClientSession(cookies=client_logged_in_cookie, headers=headers) as session:
                try:
                    resp = await session.post(client_cookie_authentication_endpoint)
                    sso_resp = await resp.json()
                except Exception:
                    # Incase if the user gives invalid URL or the server faults an error. We handle it here
                    # And the cookie will eventually be cleared. So in the subsequent requests, it won't wait again.
                    # Howevere the drawback is that the user will get logged out from the main site.
                    sso_resp = dict()

        # Check 2: Ensure response is in proper format
        validation_status = validateSSOLoginEndpointResponse(sso_resp)
        if validation_status[0]:
            # Convert into OIDC consumable format
            oidc_fmt_user_info = verifiedSSORespToOIDCFmt(sso_resp)
            await autoLoginSignupSSO(self, oidc_fmt_user_info)
        else:
            with open("sso_autologin_error.log", "a", encoding="utf-8") as f:
                dump = {
                    'cookies': client_logged_in_cookie,
                    'headers': headers,
                    'client_cookie_authentication_endpoint': client_cookie_authentication_endpoint,
                    'sso_resp': sso_resp,
                    'validation_status': validation_status
                }
                f.write(json.dumps(dump, default=str))
            # If the cookie was invalid, then clear it. Otherwise it will slow down every page load on testseries as this function is called with "prepare"
            # This can happen, when primary domain didn't clear the cookie on client side, but expired its session on server side
            crossDomainCookie_DELETE(self, client_login_cookie_name)


#################################### CROSS DOMAIN COOKIE GET / DELETE #########################################


def crossDomainCookie_GET(self, client_login_cookie_name):
    """
    Get the cross domain login cookie if present
    """
    if not client_login_cookie_name:
        return None
    for cookie_name in self.request.cookies.keys():
        # We have to check using in because certain cookie names are never unique. They are in patterns like: wordpress_logged_in_2f70d82fa82b02f9e9a61a7e07354e13
        if client_login_cookie_name in cookie_name:
            cookie_value = self.get_cookie(cookie_name)
            client_logged_in_cookie = {cookie_name: cookie_value}
            return client_logged_in_cookie


def crossDomainCookie_DELETE(self, client_login_cookie_name):
    """
    Delete the cross doamin login cookie reated on primary domain.
    Otherwise it will keep using the primary domain's cookie to auto-login user even when current domain's cookie is expired.

    For wordpress installations we are going to additional lengths to delete cookie set on other paths. Because based based my experience,
    multiple cookies are set on multiple paths. So the flow used below, is an experimental researched one.
    """
    client_logged_in_cookie = crossDomainCookie_GET(self, client_login_cookie_name)
    if client_logged_in_cookie:
        # Get exact "logged_in_cookie_name" over a pattern based "client_login_cookie_name"
        logged_in_cookie_name = client_logged_in_cookie.popitem()[0]
        if os.getenv('WORDPRESS_LOGIN_COOKIE_NAME') in logged_in_cookie_name:             # For wordpress we follow an extensive flow to delete cookies
            # Delete session cookies (wordpress_logged_in_<id>, wordpress_sec_<id>)
            self.clear_cookie(name=logged_in_cookie_name, domain=self.eg_hosttable_meta['cookie_domain'], path="/")
            session_cookie_name = logged_in_cookie_name.replace('logged_in', 'sec')
            self.clear_cookie(name=session_cookie_name, domain=self.eg_hosttable_meta['cookie_domain'], path="/")
            """
            >> Delete 2 admin cookie set on admin path
            >> We are also using a separate function because Tornado's "clear_cookie" can't delete multiple cookie with same name.
            We have a business case for this, as cookie name is same, with "domain" and/or "path" being different
            """
            # Expire 1st cookie: wordpress_logged_in_<id>
            # As the name overlaps with another, hence using our separate function
            expireCookie(self.add_header, logged_in_cookie_name, self.eg_hosttable_meta['cookie_domain'], "/wp-admin")
            # Expire 2nd cookie. wordpress_<id>
            # As name is unique we can use the old function.
            admin_cookie_name = logged_in_cookie_name.replace('logged_in_', '')
            self.clear_cookie(name=admin_cookie_name, domain=self.eg_hosttable_meta['cookie_domain'], path="/wp-admin")
        else:                                                           # For non-wordpress, the standard single cookie delete is followed
            self.clear_cookie(name=logged_in_cookie_name, domain=self.eg_hosttable_meta['cookie_domain'], path="/")


###############################################################################################################


def expireCookie(add_header, cookie_name, domain, path):
    cs = '%s=""; Domain=%s; expires=Mon, 25 Nov 1994 00:00:00 GMT; Path=%s' % (cookie_name, domain, path)
    add_header("Set-Cookie", cs)


###############################################################################################################


async def allotActivationKeyFunc(self, user_id, coupongroup_id=None, pack_id=None, live_class_course_id=None, video_course_id=None, ebook_course_id=None, combined_pack=False):
    '''
    To merge into the existing payment flow, we need the user login cookie for the student
    Hence follow the below algorithm:
        1. Get the latest coupon from that coupon-group
                We are choosing latest, because these tasks happen on demand currently. So I manually add a coupon, and expect that to be alloted to the user from wl_admin
                Because picking out a random coupon will null an existing coupon for a user that is not yet used
        2. Preserve the old login session of the student (otherwise the student will get logged out)
        3. Set the student, as current user to obtain login cookie
        4. Unset the student cookie from current response header (otherwise the admin will get logged out)
        5. Send a pre-payment post request to payment handler with the obtained student login cookie
        6. Call the post-paymnet handler after this
        7. Restore the old user login of the student
    '''
    user_old_login, user_cookie = None, "eg_user"
    json_data = {
        'gateway_type': 'razor'
    }

    # Get coupon code corresponding to this coupon group and check if old user login session exists
    async with self.settings['pool'].acquire() as connection:
        # Get coupon
        if combined_pack:
            q = '''
                SELECT coupon_code
                FROM eg_%s_coupons
                WHERE coupon_type = $1 AND activation_count < total_issueable AND expiry_date > NOW() AT TIME ZONE 'UTC'
                ORDER BY ID DESC LIMIT 1;
                ''' % self.eg_hosttable_prefix
            coupon_code = await connection.fetchval(q, combined_pack)
            if pack_id:
                json_data['pack_id'] = pack_id
            if live_class_course_id:
                json_data['lcco_id'] = live_class_course_id
            if video_course_id:
                json_data['vdco_id'] = video_course_id
            if ebook_course_id:
                json_data['ebco_id'] = ebook_course_id
        else:
            if live_class_course_id is not None:
                q = '''
                    SELECT coupon_code
                    FROM eg_%s_coupons
                    WHERE coupon_type = 7 AND activation_count < total_issueable AND expiry_date > NOW() AT TIME ZONE 'UTC'
                    ORDER BY ID DESC LIMIT 1;
                    ''' % self.eg_hosttable_prefix
                coupon_code = await connection.fetchval(q)
                json_data['lcco_id'] = live_class_course_id
            elif video_course_id is not None:
                q = '''
                    SELECT coupon_code
                    FROM eg_%s_coupons
                    WHERE coupon_type = 8 AND activation_count < total_issueable AND expiry_date > NOW() AT TIME ZONE 'UTC'
                    ORDER BY ID DESC LIMIT 1;
                    ''' % self.eg_hosttable_prefix
                coupon_code = await connection.fetchval(q)
                json_data['vdco_id'] = video_course_id
            elif ebook_course_id is not None:
                q = '''
                    SELECT coupon_code
                    FROM eg_%s_coupons
                    WHERE coupon_type = 9 AND activation_count < total_issueable AND expiry_date > NOW() AT TIME ZONE 'UTC'
                    ORDER BY ID DESC LIMIT 1;
                    ''' % self.eg_hosttable_prefix
                coupon_code = await connection.fetchval(q)
                json_data['ebco_id'] = ebook_course_id
            else:
                q = '''
                    SELECT coupon_code
                    FROM eg_%s_coupons
                    WHERE coupongroup_id=$1 AND activation_count < total_issueable AND expiry_date > now() AT TIME ZONE 'UTC'
                    ORDER BY ID DESC LIMIT 1;
                    ''' % self.eg_hosttable_prefix
                coupon_code = await connection.fetchval(q, coupongroup_id)
                json_data['pack_id'] = pack_id
        if coupon_code is None:
            return False
        json_data['coupon_code'] = coupon_code
        # Old user login check
        q = "SELECT token, access_level FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
        user_old_login = await connection.fetchrow(q, user_id)

    # Set the student as current user to obtain login cookie and send pre-payment post request
    # Even though we are logging the user at level 9, if the use belongs to the higher level, it won't create an issue
    # because at the time of restoring session old user aceess level value wil be taken from old session
    await self.set_current_user(user_id, "", 9)
    student_cookie_value = self._new_cookie[user_cookie].value      # obtain student cookie
    self._new_cookie.pop(user_cookie)                               # unset from current respons header

    # Pre-Payment Stage
    url = "%s/payment" % self.eg_hosttable_meta['fqdn']
    headers = {
        'cookie': "%s=%s" % (user_cookie, student_cookie_value),
        'User-Agent': "coupon_activation_serever_request"
    }
    async with aiohttp.ClientSession() as session:
        resp = await session.post(url, json=json_data, headers=headers)
        resp = await resp.json()

    if resp['status']:
        resp = resp['result']['data']
    else:
        return False, resp['msg']

    # Post-Payment Stage
    url = "%s%s" % (self.eg_hosttable_meta['fqdn'], resp['surl'])
    post_data = {
        'txnid': resp['txnid'],
        'status': 'success',
        'amount': resp['amount']
    }
    if combined_pack:
        post_data['combined_pack'] = True
    async with aiohttp.ClientSession() as session:
        payment_response = await session.post(url, data=post_data, headers=headers)

    # Restore user old login token if it existed, otherwise remove the newly created session
    if user_old_login:
        # Restore
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_%s_login_session SET token=$1, access_level=$2 WHERE user_id=$3;" % self.eg_hosttable_prefix
                await connection.execute(q, user_old_login['token'], user_old_login['access_level'], user_id)
    else:
        # Remove
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "DELETE FROM eg_%s_login_session WHERE user_id=$1;" % self.eg_hosttable_prefix
                await connection.execute(q, user_id)

    if payment_response.status == 200:
        return True, None
    else:
        return False, 'Something went wrong!'


async def allotActivationKeyWithoutNetworkCall(self, user_id, coupongroup_id, package_id):
    '''
    This function is a replication of the service provide by function "allotActivationKeyFunc" defined in this file, that activated coupon over a network request call.
    However it was having some un-predicatble behaviour like network request getting stuck and ending in timed out state.
    Hence to keep the process faster and robust we are directly updating in database from here. This has dis-adavatages like logic being repeated,
    but has to be done for now due to time and developer constraints.

    Note: Its important that this function should never be called inside an existing already opened DB connection block.
          All opened connection should be closed before calling this function.
          It's becasue it has database update queries inside a transaction. And doing it inside another connection can leading to transactions getting nested inside transactions.
          Thus to prevent side-efects its important to call this function outside existing connection and transactions.
    '''
    brand_prefix = 'EG'
    if self.eg_hosttable_meta['name_brand'] and self.eg_hosttable_prefix != int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
        brand_prefix = self.eg_hosttable_meta['name_brand'][0:2].upper()
    txnid         = '%s_%s%s' % (brand_prefix, uuid4().hex[:9], str(random.randint(0,1000)))
    gateway_type  = '-'
    xda_device    = 'sso'
    amount        = 0

    response_ds = {
        'txnid': None,
        'msg': '',
        'status': False
    }

    # To reduce the latency of an API call we are currently replicating the service provided in "api.py" for payment
    async with self.settings['pool'].acquire() as connection:
        # Get xda_device_id from eg_xda_devices
        q = "SELECT ID FROM eg_xda_devices WHERE device_name=$1;"
        xda_device_id = await connection.fetchval(q, xda_device)

        # Get coupon code for this coupon group
        q = '''
            SELECT ID
            FROM eg_%s_coupons
            WHERE coupongroup_id=$1 AND activation_count < total_issueable AND expiry_date > now() AT TIME ZONE 'UTC'
            ORDER BY ID DESC LIMIT 1;
            ''' % self.eg_hosttable_prefix
        coupon_id = await connection.fetchval(q, coupongroup_id)
        if coupon_id is None:
            response_ds['msg'] = "No coupon available for this coupon group"
            return response_ds

        '''
        TODO: It should be noted that the below logic will have a concurrency problem, where the same coupon might get activated twice
                and needs to to be fixed
        '''
        async with connection.transaction():
            # Update transactions table
            q = '''
                INSERT INTO eg_%s_payment_transactions
                    (user_id, package_id, coupon_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id, android_app_package_version_id)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                RETURNING ID;
                ''' % self.eg_hosttable_prefix
            transaction_id = await connection.fetchval(q, user_id, package_id, coupon_id, txnid, txnid, gateway_type, amount, xda_device_id, None)

            # Update coupon used count
            q = "UPDATE eg_%s_coupons SET activation_count = activation_count+1 WHERE ID=$1;" % self.eg_hosttable_prefix
            await connection.execute(q, coupon_id)

            # Updating eg_user_id_package_map
            # This is a sort of duplication, but serves a purpose of quick lookup. Read description in "util/createTables.py" under table "eg_user_id_package_map"
            q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % self.eg_hosttable_prefix
            await connection.execute(q, user_id, package_id, transaction_id)

    if transaction_id:
        response_ds['txnid'] = txnid
        response_ds['status'] = True
        # Update transaction and revenue earning
        await updateTransactioAndRevenueEarning(self.settings['pool'], self.eg_hosttable_prefix, transaction_id, gateway_type, amount, extra_order_data=None, ts_package_id=package_id)
    else:
        response_ds['msg'] = "Something went wrong when making transaction"

    return response_ds