from authlib.client.client import OAuthClient, OAUTH_CLIENT_PARAMS
from authlib.client.errors import MismatchingStateError

from .base import BaseHandler
from tornado.web import escape
from tornado.ioloop import IOLoop
import random

state_cookie_expire_time = 0.000694             # 1 min
_state_tpl = '_authlib_state_{}'


class OPENID_PROVIDER:
    ACCESS_TOKEN_ENDPOINT = "https://oauth.edugorilla.com/oauth/token"
    AUTHORIZATION_ENDPOINT = "https://oauth.edugorilla.com/oauth/authorize"
    USER_INFO_ENDPOINT = "https://oauth.edugorilla.com/api/userinfo"


async def getOAuthClient(pool, eg_hosttable_prefix):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT * FROM eg_oauth2_clients WHERE origin_wl_id=$1;"
            result = await connection.fetchrow(q, eg_hosttable_prefix)

    authlib_data_kwargs = {
        'client_id': result['client_id'],
        'client_secret': result['client_secret'],
        'access_token_url': OPENID_PROVIDER.ACCESS_TOKEN_ENDPOINT,
        'authorize_url': OPENID_PROVIDER.AUTHORIZATION_ENDPOINT,
        'client_kwargs': {
            'scope': ' '.join(escape.json_decode(result['scope']))
        }
    }
    return OAuthClient(**authlib_data_kwargs)


def getAuthCallbackURL(fqdn, request):
    def updateFQDNwithCorrectHTTP():
        """
        When fqdn is 'https' some customer can use it on 'http' if an explicit redirect is not set by the DNS of the client.
        And we cannot do the redirect job ourrselves, because we have the same server for both http / https clients.
        Hence we take 2 steps to prevent any conflict:
            1. With OIDC Client we figure out the right 'HTTP' protocol and fix the FQDN to extract correct redirect URI
            2. WIth OIDC Provider we register both the redirect URI's (http/https), so that it works with client on both cases

        Also if correct protocol wasn't figured out using headers, return original FQDN
        """
        # Normally 'X-Forwarded-Proto' is added if the request was proxied to the application server
        x_forwarded_proto = request.headers.get('X-Forwarded-Proto')
        if x_forwarded_proto == 'https':
            return fqdn.replace('http://', 'https://')
        elif x_forwarded_proto == 'http':
            return fqdn.replace('https://', 'http://')
        else:
            return fqdn
    callback_url = "%s/sso_client/auth_callback" % updateFQDNwithCorrectHTTP()
    return callback_url


class SSO_Login_Initiate(BaseHandler):
    async def get(self):
        auth_client = await getOAuthClient(self.settings['pool'], self.eg_hosttable_prefix)
        callback_url = getAuthCallbackURL(self.eg_hosttable_meta['fqdn'], self.request)
        uri, state = auth_client.generate_authorize_redirect(callback_url)
        ####################################
        # Generic adding `eg_hosttable_prefix` so that Provider knows the domain the request belongs to
        uri = "%s&eg_hosttable_prefix=%s" % (uri, self.eg_hosttable_prefix)
        ####################################
        if state:
            state_key = _state_tpl.format(self.eg_hosttable_prefix)
            self.set_secure_cookie(state_key, state, expires_days=state_cookie_expire_time)
        return self.redirect(uri)


class SSO_Auth_Callback(BaseHandler):
    async def get(self):
        params = {'code': self.get_argument('code')}
        request_state = self.get_argument('state', None)
        if request_state:
            state_key = _state_tpl.format(self.eg_hosttable_prefix)
            state = self.get_secure_cookie(state_key, max_age_days=state_cookie_expire_time).decode()
            if request_state != state:
                raise MismatchingStateError()
            else:
                params['state'] = request_state
                self.clear_cookie(state_key)

        auth_client = await getOAuthClient(self.settings['pool'], self.eg_hosttable_prefix)
        # Request 1 (Exchange code for token)
        callback_url = getAuthCallbackURL(self.eg_hosttable_meta['fqdn'], self.request)
        token = auth_client.fetch_access_token(callback_url, **params)
        #############################
        # TODO: Validate the token
        # Refer doc: https://auth0.com/docs/tokens/guides/id-token/validate-id-token
        #############################
        # Request 2 (Get User Info using the token)
        # Its data response is as documented in OIDC Provider setup.
        resp = auth_client.get(OPENID_PROVIDER.USER_INFO_ENDPOINT, token=token)
        json_data = resp.json()
        # AUTO-LOGIN / AUTO-SIGNUP
        await autoLoginSignupSSO(self, json_data)
        # TRIGGER FUNCTION IN POPUP-PARENT WINDOW OF BROWSER
        html = "<script>window.opener.SSOWindowSuccess();</script>"
        return self.write(html)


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
        hpassword = self.hash_password(json_data['user_email'] + str(random.randint(0,100000)))[:10]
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