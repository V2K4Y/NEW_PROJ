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
import re, os

import aiohttp
from tornado.web import HTTPError


async def autoLoginSignupSSO(self, json_data):
    """
    AUTO-LOGIN / AUTO-SIGNUP

    This function is meant to auto-login user if already exists, or sign-up if.
    Hence its very important that "json_data" passed here should has been verified of its format.
    This function is used by 2 different players each having a slighlt different format which might lead to confusion.
    
    a) Player 1: OIDC Provider running at oauth.edugorilla.com
        Project: https://bitbucket.org/edugorilla/oidc-provider/src/master/

        This can been seen by a call in file "handlers/openid_client.py" inside class "SSO_Auth_Callback"
        As the input is coming directly from our Provider, we don't check for consistency. Though a check will still be added.

    b) Player 2: SSO Client Endpoints
        These are endpoints created for testseries whitelabel clients, and its format corresponds as mentioned in the documentation.
        As these are coming from other clients, we have written a function "validateSSOLoginEndpointResponse()" that just verifies this.

    The formats for both the players is almost similar. The difference is only in the fact that just some key name have been
    modified for Player 2 to be more human redable.
    """
    ######################################################
    # Check if user already exists
    user_data = None
    async with self.settings['pool'].acquire() as connection:
        async with connection.transaction():
            if json_data['user_email']:
                # Check with user_email first
                q = "SELECT * FROM eg_%s_users WHERE user_email=$1;" % self.eg_hosttable_prefix
                user_data = await connection.fetchrow(q, json_data['user_email'])
            if not user_data and json_data['user_phone']:
                # Check with user_phone if not found with user_email
                q = "SELECT * FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
                user_data = await connection.fetchrow(q, json_data['user_phone'])
    ######################################################
    if user_data:
        # AUTO-LOGIN
        await self.set_current_user(user_data['id'], user_data['user_name'], user_data['access_level'])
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
        if not json_data['user_email']: json_data['user_email'] = "%s@random.com" % json_data['user_phone']
        if not json_data['user_phone']: json_data['user_phone'] = "000%s" % self.hash_password(json_data['user_email'])[:7]
        hpassword = self.hash_password(json_data['user_email'] + str(random.randint(0,100000)))
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                fmt_xda_device = "sso"
                q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, xda_device) VALUES ($1, $2, $3, $4, $5) RETURNING ID;" % self.eg_hosttable_prefix
                uid = await connection.fetchval(q, json_data['user_name'], json_data['user_email'], hpassword, json_data['user_phone'], fmt_xda_device)
                q = "INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value) VALUES($1, 'city', '_ _ _'), \
                                                                            ($1, 'state', '_ _ _'), \
                                                                            ($1, 'qualification', '_ _ _'), \
                                                                            ($1, 'coi', '[]'), \
                                                                            ($1, 'profile_pic', '%s');" % (self.eg_hosttable_prefix, json_data['picture'] if json_data['picture'] else "")
                await connection.execute(q, uid)
        await self.set_current_user(uid, json_data['user_name'], 9)


def validateSSOLoginEndpointResponse(json_data):
    """
    Below fuction has a copy in "OIDC Provider" project.
    Do update it there in case of any logic change.

    TODO: THIS COPY ISN'T AHEAD OF THE VERSION IN THE OTHER PROJECT. PLEASE UPDATE THERE AND REMOVE THIS COMMENT
    """
    response_ds = [False, ""]       # [validation status, validation error message]

    # Check primary level keys
    if not all(map(lambda x: x in json_data, ['status', 'msg', 'user_info'])):
        msg = "SSO ERROR: Keys missing from ['status', 'msg', 'user_info']"
        response_ds[1] = msg
        return response_ds

    # Check data-type of 'status' and 'user_info'
    if not isinstance(json_data['status'], bool):
        msg = "SSO ERROR: Invalid status data-type"
        response_ds[1] = msg
        return response_ds
    if not isinstance(json_data['user_info'], dict):
        msg = "SSO ERROR: Invalid user_info data-type"
        response_ds[1] = msg
        return response_ds

    # Check inner level keys if status is True
    if json_data['status']:
        if not all(map(lambda x: x in json_data['user_info'], ['name', 'email', 'phone', 'picture'])):
            msg = "SSO ERROR: Keys missing from ['name', 'email', 'phone', 'picture']"
            response_ds[1] = msg
            return response_ds
        # Ensure that either of phone or email is present
        phone, email = json_data['user_info']['phone'].strip(), json_data['user_info']['email'].strip()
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
        q = "SELECT client_login_cookie_name, client_cookie_authentication_endpoint FROM eg_oauth2_clients WHERE origin_wl_id=$1;"
        resp = await connection.fetchrow(q, self.eg_hosttable_prefix)
    if not resp:
        # This can happen if the sso feature was enabled but the client wasn't registered from oauth page
        return

    client_login_cookie_name = resp['client_login_cookie_name']
    client_cookie_authentication_endpoint = resp['client_cookie_authentication_endpoint']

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

        # Query the endpoint for user data
        async with aiohttp.ClientSession(cookies=client_logged_in_cookie) as session:
            try:
                resp = await session.post(client_cookie_authentication_endpoint)
                json_data = await resp.json()
            except Exception:
                # Incase if the user gives invalid URL or the server faults an error. We handle it here
                # And the cookie will eventually be cleared. So in the subsequent requests, it won't wait again.
                # Howevere the drawback is that the user will get logged out from the main site.
                json_data = dict()

        # Check 2: Ensure response is in proper format
        sso_validation_resp = validateSSOLoginEndpointResponse(json_data)
        if sso_validation_resp[0]:
            user_data = json_data['user_info']
            user_info = {
                # All the json keys obtained in response are openid compliant except `phone`
                'user_name': user_data['name'],
                'user_email': user_data['email'],
                'user_phone': user_data['phone'],
                'picture': user_data['picture']
            }
            await autoLoginSignupSSO(self, user_info)
        else:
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
