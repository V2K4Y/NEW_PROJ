"""
The functions defined below are duplicated from OIDC Provider project.
This is defined to create a cookie authentication flow, which implies that if a user is signed in from "abc.com",
then the same cookie can be used at "def.abc.com" to auto-login.

This will require getting user details from application server of "abc.com", and then invoking the function "autoLoginSignupSSO()",
which is also invoked when a SSO process is started using the popup.
"""

import random


async def autoLoginSignupSSO(self, json_data):
    print('>> autoLoginSignupSSO', json_data)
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