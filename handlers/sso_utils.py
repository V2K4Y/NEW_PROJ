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
import re

import aiohttp
from tornado.web import HTTPError


async def autoLoginSignupSSO(self, json_data):
    """
    AUTO-LOGIN / AUTO-SIGNUP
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
                q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone) VALUES ($1, $2, $3, $4) RETURNING ID;" % self.eg_hosttable_prefix
                uid = await connection.fetchval(q, json_data['user_name'], json_data['user_email'], hpassword, json_data['user_phone'])
                q = "INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value) VALUES($1, 'city', 'Lucknow'), \
                                                                            ($1, 'state', 'Uttar Pradesh'), \
                                                                            ($1, 'qualification', '_ _ _'), \
                                                                            ($1, 'coi', '[]'), \
                                                                            ($1, 'profile_pic', '%s');" % (self.eg_hosttable_prefix, json_data['picture'] if json_data['picture'] else "")
                await connection.execute(q, uid)
        await self.set_current_user(uid, json_data['user_name'], 9)


def validateSSOLoginEndpointResponse(json_data):
    """
    Below fuction has a copy in shaman project.
    Do update it there in case of any logic change.
    """
    # Check primary level keys
    if not all(map(lambda x: x in json_data, ['status', 'msg', 'user_info'])):
        msg = "SSO ERROR: Keys missing from ['status', 'msg', 'user_info']"
        print('@@', msg); return False
    # Check type of boolean value
    if not isinstance(json_data['status'], bool):
        msg = "SSO ERROR: Invalid status type"
        print('@@', msg); return False
    # Check inner level keys if status is True
    if json_data['status']:
        if not all(map(lambda x: x in json_data['user_info'], ['name', 'email', 'phone', 'picture'])):
            msg = "SSO ERROR: Keys missing from ['name', 'email', 'phone', 'picture']"
            print('@@', msg); return False
        # Ensure that either of phone or email is present
        phone, email = json_data['user_info']['phone'].strip(), json_data['user_info']['email'].strip()
        if not phone and not email:
            msg = "SSO ERROR: Either 'phone' or 'email' required"
            print('@@', msg); return False
        # Ensure 'phone' or 'email' have correct formatting
        if phone:
            if not phone.isdigit() or len(phone) != 10:
                msg = "SSO ERROR: Invalid phone number"
                print('@@', msg); return False
        if email:
            # https://stackoverflow.com/questions/742451/what-is-the-simplest-regular-expression-to-validate-emails-to-not-accept-them-bl#answer-742588
            if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', email):
                msg = "SSO ERROR: Invalid email"
                print('@@', msg); return False
        return True


async def SSOUsingCrossDomainCookie(self):
    """
    Auto-Login user using the cross domain login cookie.
    If cross domain cookie found, then authenticate it with the Whitelabel Client endpoint and get user details.
    Then call `autoLoginSignupSSO()` which logs-in the user with current domain's cookie.

    For all of these steps to succeed, 2 checks are critical, as they are external server dependency:
        1. A valid remote server SSO endpoint should exists for cookie exchange
        2. The user data response from SSO endpoint should be valid
    
    Note:  Currently the functions are explicit for WordPress cookie authentication flow.
    """
    # Get wordpress logged in cookie
    wp_logged_in_cookie = crossDomainCookie_GET(self)

    # If exists, start sso cookie authentication flow
    if wp_logged_in_cookie:
        # Get SSO endpoint URL for cookie authentocation
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT client_cookie_authentication_endpoint FROM eg_oauth2_clients WHERE origin_wl_id=$1;"
                cookie_authentication_endpoint = await connection.fetchval(q, self.eg_hosttable_prefix)

        # Check 1: Ensure enpoint should exists for cookie exchange
        if not cookie_authentication_endpoint:
            # Don't even think of deleting the cross-domain cookie here.
            # Just because the user didn't configure the cookie authentication endpoint, doesn't mean we will logout him/her from the primary domain
            return

        # Query the endpoint for user data
        async with aiohttp.ClientSession(cookies=wp_logged_in_cookie) as session:
            resp = await session.post(cookie_authentication_endpoint)
            json_data = await resp.json()

        # Check 2: Ensure response is in proper format
        if validateSSOLoginEndpointResponse(json_data):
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
            crossDomainCookie_DELETE(self)


#################################### CROSS DOMAIN COOKIE GET / DELETE #########################################


def crossDomainCookie_GET(self):
    """
    Get the cross domain login cookie if present
    """
    for cookie_name in self.request.cookies.keys():
        if 'wordpress_logged_in_' in cookie_name:
            cookie_value = self.get_cookie(cookie_name)
            wp_logged_in_cookie = {cookie_name: cookie_value}
            return wp_logged_in_cookie


def crossDomainCookie_DELETE(self):
    """
    Delete the cross doamin login and admin cookie, created on primary domain.
    Otherwise it will keep using the primary domain's cookie to auto-login user even when current domain's cookie is expired.
    """
    wp_logged_in_cookie = crossDomainCookie_GET(self)
    if wp_logged_in_cookie:
        # Delete session cookies (wordpress_logged_in_<id>, wordpress_sec_<id>)
        logged_in_cookie_name = wp_logged_in_cookie.popitem()[0]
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


###############################################################################################################


def expireCookie(add_header, cookie_name, domain, path):
    cs = '%s=""; Domain=%s; expires=Mon, 25 Nov 1994 00:00:00 GMT; Path=%s' % (cookie_name, domain, path)
    add_header("Set-Cookie", cs)
