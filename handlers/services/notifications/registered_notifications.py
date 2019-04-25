"""
For all the notifications defined below following are common defining facts about them all:
    1. Core variables common to all:
        • notification_id       :   INT    : Primary key of the notification
        • shortcodes            :   DICT   : Shortcodes that will be replaced in message content
        • mail_data             :   DICT   : Primary variable that we are interested to get back from the Notification Class
                                             It is this variable that will be forwarded to the Delivery Agent.
                                             It will have the following DS
                                             {
                                                 'subject': None,
                                                 'message': None,
                                                 'to'  : {'name': None, 'email': None}
                                             }

    2. Core methods common to all:
        • updateShortcodes()    : Get all the shortcodes associated with the notification, and their values to be later used by updateMailData()
        • updateMailData()      : Updated the message associated with the current notification after replacing all the shortcodes in it with its value.
                                  However when no message is associated with an notification, its sets "mail_data" to None
        • getMailData()         : This is the primary function we are interested in. It returns the "mail_data" which can then be forwarded to the delivery agent.
"""

from .short_code_getter import (
    AUD_USER_ByUserID, AUD_USER_ByReportID, AUD_COMPANY_ADMIN_ByUserID,
    EVE_USER_SIGNUP_ByUserID, EVE_TEST_COMPLETE_ByReportID
)

from .utils import preProcessor

class NOTIFICATION_USER_SIGNUP_USER:
    def __init__(self, connection, eg_hosttable_prefix, notification_id, user_id):
        ##################################################################
        # Core variables common to all notifications
        self.notification_id = notification_id
        self.shortcodes = None
        self.mail_data = dict()
        ##################################################################
        # Internal use variables common to all notifications
        self.connection = connection
        self.eg_hosttable_prefix = eg_hosttable_prefix
        ##################################################################
        # Notification specific variables
        self.user_id = user_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_USER_SIGNUP_ByUserID(self.connection, self.eg_hosttable_prefix, self.user_id)
        shortcode_audience = await AUD_USER_ByUserID(self.connection, self.eg_hosttable_prefix, self.user_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        # Update all the necessary keys in mail_data
        q = '''
            SELECT subject, message
            FROM eg_notification_messages AS NM
            WHERE notification_id=$1 AND NM.origin_wl_id=$2 AND NM.enabled=true;
            '''
        res = await self.connection.fetchrow(q, self.notification_id, self.eg_hosttable_prefix)
        if res:
            self.mail_data['subject'] = preProcessor(self.shortcodes, res['subject'])
            self.mail_data['message'] = preProcessor(self.shortcodes, res['message'])
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}
        else:
            self.mail_data = None

    async def getMailData(self):
        await self.updateShortcodes()
        await self.updateMailData()
        return self.mail_data


class NOTIFICATION_USER_SIGNUP_COMPANY_ADMIN:
    def __init__(self, connection, eg_hosttable_prefix, notification_id, user_id):
        ##################################################################
        # Core variables common to all notifications
        self.notification_id = notification_id
        self.shortcodes = None
        self.mail_data = dict()
        ##################################################################
        # Internal use variables common to all notifications
        self.connection = connection
        self.eg_hosttable_prefix = eg_hosttable_prefix
        ##################################################################
        # Notification specific variables
        self.user_id = user_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_USER_SIGNUP_ByUserID(self.connection, self.eg_hosttable_prefix, self.user_id)
        shortcode_audience = await AUD_COMPANY_ADMIN_ByUserID(self.connection, self.eg_hosttable_prefix, self.user_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        # Update all the necessary keys in mail_data
        q = '''
            SELECT subject, message
            FROM eg_notification_messages AS NM
            WHERE notification_id=$1 AND NM.origin_wl_id=$2 AND NM.enabled=true;
            '''
        res = await self.connection.fetchrow(q, self.notification_id, self.eg_hosttable_prefix)
        if res:
            self.mail_data['subject'] = preProcessor(self.shortcodes, res['subject'])
            self.mail_data['message'] = preProcessor(self.shortcodes, res['message'])
            self.mail_data['to'] = {'name': self.shortcodes['company_admin_name'], 'email': self.shortcodes['company_admin_email']}
        else:
            self.mail_data = None

    async def getMailData(self):
        await self.updateShortcodes()
        await self.updateMailData()
        return self.mail_data


class NOTIFICATION_TEST_COMPLETE_USER:
    def __init__(self, connection, eg_hosttable_prefix, notification_id, report_id):
        ##################################################################
        # Core variables common to all notifications
        self.notification_id = notification_id
        self.shortcodes = None
        self.mail_data = dict()
        ##################################################################
        # Internal use variables common to all notifications
        self.connection = connection
        self.eg_hosttable_prefix = eg_hosttable_prefix
        ##################################################################
        # Notification specific variables
        self.report_id = report_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_TEST_COMPLETE_ByReportID(self.connection, self.eg_hosttable_prefix, self.report_id)
        shortcode_audience = await AUD_USER_ByReportID(self.connection, self.eg_hosttable_prefix, self.report_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        # Update all the necessary keys in mail_data
        q = '''
            SELECT subject, message
            FROM eg_notification_messages AS NM
            WHERE notification_id=$1 AND NM.origin_wl_id=$2 AND NM.enabled=true;
            '''
        res = await self.connection.fetchrow(q, self.notification_id, self.eg_hosttable_prefix)
        if res:
            self.mail_data['subject'] = preProcessor(self.shortcodes, res['subject'])
            self.mail_data['message'] = preProcessor(self.shortcodes, res['message'])
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}
        else:
            self.mail_data = None

    async def getMailData(self):
        await self.updateShortcodes()
        await self.updateMailData()
        return self.mail_data