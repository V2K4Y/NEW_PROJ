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
        • getTestMailData()     : This is an optional function that is called by class "Mail_Notification", when its core variable "test_mail" is set

And all notifications should inherit from base class: NOTIFICATION
"""

from .short_code_getter import (
    AUD_USER_BY_user_id, AUD_USER_BY_report_id, AUD_USER_BY_payment_transaction_id, AUD_USER_BY_temp_user_id,
    AUD_COMPANY_ADMIN_BY_user_id, AUD_COMPANY_ADMIN_BY_payment_transaction_id, AUD_AFFILIATE_BY_payment_transaction_id,
    EVE_USER_SIGNUP_BY_user_id, EVE_TEST_COMPLETE_BY_report_id, EVE_PACK_PURCHASE_BY_payment_transaction_id,
    EVE_FORGOT_PASSWORD_SEND_OTP_BY_user_id, EVE_SIGNUP_EMAIL_SEND_OTP_BY_user_id
)

from .utils import preProcessor
from datetime import datetime


async def getMailSubjectMessage(connection, shortcodes, notification_id, eg_hosttable_prefix, test_msg_id=None):
    """
    Get the `subject` & `message` of mail body.
    This part is common to all notifications, hence kept as a separate function.

    Its last parameter `test_msg_id` becomes handful when sending `test_mails`. In that case instead of picking,
    the single active message associated with the notification, it picks out the message of choice from `eg_notification_messages`
    """
    if test_msg_id is not None:
        # Test mail
        q = "SELECT subject, message FROM eg_notification_messages WHERE ID=$1;"
        db_result_notification_messages = await connection.fetch(q, test_msg_id)
    else:
        q = '''
            SELECT subject, message
            FROM eg_notification_messages AS NM
            WHERE notification_id=$1 AND NM.origin_wl_id = ANY($2::INT[]) AND NM.enabled = TRUE
            ORDER BY NM.origin_wl_id DESC;
            '''
        db_result_notification_messages = await connection.fetch(q, notification_id, [1, eg_hosttable_prefix])

    if len(db_result_notification_messages):
        # The idea of 0 index is linked with the idea of "ORDER BY NM.origin_wl_id DESC" logic, which implies that
        # when we haven't defined a custom message for a client, then we should fallback to the notifiction message defined by EduGorilla.
        # Hence when a message is defined for a client the first index will have client's message, and 2nd will be for edugorilla, and when no message is defined then EduGorilla message will be at 1st index.
        db_result_message_to_use = db_result_notification_messages[0]
        # This is partial mail data as it lacks 'to' & 'from', which will be updated later
        partial_mail_data = {
            'subject': preProcessor(shortcodes, db_result_message_to_use['subject']),
            'message': preProcessor(shortcodes, db_result_message_to_use['message'])
            }
        return partial_mail_data
    # return None is important, as its explicitly checked
    return None


class NOTIFICATION:
    '''
    All notifications should inherit from base class: NOTIFICATION
    '''
    def __init__(self, connection, eg_hosttable_prefix, notification_id):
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

    async def updateShortcodes(self):
        raise NotImplementedError

    async def updateMailData(self):
        raise NotImplementedError

    async def getMailData(self):
        await self.updateShortcodes()
        timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        log_line = "%s Request completed - client id: %s updateShortcodes\n" % (timestamp, self.eg_hosttable_prefix)
        f = open("mail_request_error.log", "a")
        try:
            f.write(log_line)
        finally:
            f.close()
        await self.updateMailData()
        timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        log_line = "%s Request completed - client id: %s getMailSubjectMessage\n" % (timestamp, self.eg_hosttable_prefix)
        f = open("mail_request_error.log", "a")
        try:
            f.write(log_line)
        finally:
            f.close()
        return self.mail_data

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        raise NotImplementedError


class NOTIFICATION_USER_SIGNUP_USER(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, user_id):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        self.user_id = user_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_USER_SIGNUP_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        shortcode_audience = await AUD_USER_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        self.user_id = 1                    # 1 is choosen for historical purpose
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data


class NOTIFICATION_FORGOT_PASSWORD_SEND_OTP_USER(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, user_id):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        self.user_id = user_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_FORGOT_PASSWORD_SEND_OTP_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        shortcode_audience = await AUD_USER_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        self.user_id = 1                    # 1 is choosen for historical purpose
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data

class NOTIFICATION_SIGNUP_EMAIL_SEND_OTP_USER(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, user_id):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        self.user_id = user_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_SIGNUP_EMAIL_SEND_OTP_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        shortcode_audience = await AUD_USER_BY_temp_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        self.user_id = 1                    # 1 is choosen for historical purpose
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data


class NOTIFICATION_USER_SIGNUP_COMPANY_ADMIN(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, user_id):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        self.user_id = user_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_USER_SIGNUP_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        shortcode_audience = await AUD_COMPANY_ADMIN_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['company_admin_name'], 'email': self.shortcodes['company_admin_email']}

    async def getMailData(self):
        await self.updateShortcodes()
        await self.updateMailData()
        return self.mail_data

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        self.user_id = 1                    # 1 is choosen for historical purpose
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data


class NOTIFICATION_TEST_COMPLETE_USER(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, report_id):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        self.report_id = report_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_TEST_COMPLETE_BY_report_id(self.connection, self.eg_hosttable_prefix, self.report_id)
        shortcode_audience = await AUD_USER_BY_report_id(self.connection, self.eg_hosttable_prefix, self.report_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        # Choose a random report
        self.report_id = await self.connection.fetchval("SELECT ID FROM eg_%s_reports" % self.eg_hosttable_prefix)
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data


class NOTIFICATION_PACK_PURCHASE_USER(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, payment_transaction_id):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        self.payment_transaction_id = payment_transaction_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_PACK_PURCHASE_BY_payment_transaction_id(self.connection, self.eg_hosttable_prefix, self.payment_transaction_id)
        shortcode_audience = await AUD_USER_BY_payment_transaction_id(self.connection, self.eg_hosttable_prefix, self.payment_transaction_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        # Choose a random report
        self.payment_transaction_id = await self.connection.fetchval("SELECT ID FROM eg_%s_payment_transactions" % self.eg_hosttable_prefix)
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data


class NOTIFICATION_PACK_PURCHASE_COMPANY_ADMIN(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, payment_transaction_id):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        self.payment_transaction_id = payment_transaction_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_PACK_PURCHASE_BY_payment_transaction_id(self.connection, self.eg_hosttable_prefix, self.payment_transaction_id)
        shortcode_audience = await AUD_COMPANY_ADMIN_BY_payment_transaction_id(self.connection, self.eg_hosttable_prefix, self.payment_transaction_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['company_admin_name'], 'email': self.shortcodes['company_admin_email']}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        # Choose a random report
        self.payment_transaction_id = await self.connection.fetchval("SELECT ID FROM eg_%s_payment_transactions" % self.eg_hosttable_prefix)
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data


class NOTIFICATION_PACK_PURCHASE_AFFILIATE(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, payment_transaction_id):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        self.payment_transaction_id = payment_transaction_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = await EVE_PACK_PURCHASE_BY_payment_transaction_id(self.connection, self.eg_hosttable_prefix, self.payment_transaction_id)
        shortcode_audience = await AUD_AFFILIATE_BY_payment_transaction_id(self.connection, self.eg_hosttable_prefix, self.payment_transaction_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['affiliate_name'], 'email': self.shortcodes['affiliate_email']}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        # Choose a random report
        self.payment_transaction_id = await self.connection.fetchval("SELECT ID FROM eg_%s_payment_transactions" % self.eg_hosttable_prefix)
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data


class NOTIFICATION_DASHBOARD_COUPONPURCHASE_COMPANY_ADMIN(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, ds_couponpurchase):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        '''
        ds_couponpurchase = {
            'user_id': None,
            'date_created': None
        }
        '''
        if not ds_couponpurchase:
            # In testing cases, ds_couponpurchase is: ""
            ds_couponpurchase = {'user_id': None, 'date_created': None}
        self.user_id = ds_couponpurchase['user_id']
        self.date_created = ds_couponpurchase['date_created']
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = dict()
        shortcode_audience = await AUD_COMPANY_ADMIN_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['company_admin_name'], 'email': self.shortcodes['company_admin_email']}
            self.mail_data['attachments'] = await self.getCSVData()

    async def getCSVData(self):
        q = "SELECT coupongroup_id, coupon_code FROM eg_%s_coupons WHERE date_created=$1;" % self.eg_hosttable_prefix
        coupons = await self.connection.fetch(q, self.date_created)
        q = '''
            SELECT EP.validity
            FROM eg_coupongroup_package_map AS CPM
            INNER JOIN eg_exam_packages AS EP ON EP.ID = CPM.package_id
            WHERE CPM.coupongroup_id=$1 LIMIT 1;
            '''
        validity = await self.connection.fetchval(q, coupons[0]['coupongroup_id'])
        headers = ','.join(['No.', 'Duration (days)', 'Coupon Code'])
        rows = [','.join([str(idx+1), str(validity), cp['coupon_code']]) for idx, cp in enumerate(coupons)]
        csv_data = headers + '\n' + '\n'.join(rows)
        return {'coupons.csv': csv_data}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        # Choose a random coupon generation date
        self.user_id = 1                    # 1 is choosen for historical purpose
        self.date_created = await self.connection.fetchval("SELECT date_created FROM eg_%s_coupons ORDER BY ID DESC" % self.eg_hosttable_prefix)
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
            self.mail_data['attachments'] = await self.getCSVData()
        return self.mail_data


class NOTIFICATION_DASHBOARD_USERCREATION_USER(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, ds_userdetails):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        '''
        ds_userdetails = {
            'user_id': None,
            'user_password': None
        }
        '''
        if not ds_userdetails:
            # In testing cases, ds_userdetails is: ""
            ds_userdetails = {'user_id': None, 'user_password': None}
        self.user_id = ds_userdetails['user_id']
        self.user_password = ds_userdetails['user_password']
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = {'user_password': self.user_password}
        shortcode_audience = await AUD_USER_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        # Choose a random coupon generation date
        self.user_id = 1                    # 1 is choosen for historical purpose
        self.user_password = 'grace_kind_humble'
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data


class NOTIFICATION_RESET_PASSWORD_USER(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, ds_userdetails):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        '''
        ds_userdetails = {
            'user_id': None,
            'user_password': None
        }
        '''
        if not ds_userdetails:
            # In testing cases, ds_userdetails is: ""
            ds_userdetails = {'user_id': None, 'user_password': None}
        self.user_id = ds_userdetails['user_id']
        self.user_password = ds_userdetails['user_password']
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = {'reset_user_password': self.user_password}
        shortcode_audience = await AUD_USER_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        # Choose a random coupon generation date
        self.user_id = 1                    # 1 is choosen for historical purpose
        self.user_password = 'grace_kind_humble'
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data


class NOTIFICATION_GENERIC_MAIL_USER(NOTIFICATION):
    def __init__(self, connection, eg_hosttable_prefix, notification_id, ds_userdetails):
        super().__init__(connection, eg_hosttable_prefix, notification_id)
        ##################################################################
        # Notification specific variables
        '''
        ds_userdetails = {
            'user_id': None,
            'generic_mail_subject': None,
            'generic_mail_body': None
        }
        '''
        if not ds_userdetails:
            # In testing cases, ds_userdetails is: ""
            ds_userdetails = {'user_id': None, 'generic_mail_subject': None, 'generic_mail_body': None}
        self.user_id = ds_userdetails.get('user_id')
        self.cc_user_ids = ds_userdetails.get('cc_user_ids')
        self.cc_user_emails = ds_userdetails.get('cc_user_emails')
        self.generic_mail_subject = ds_userdetails['generic_mail_subject']
        self.generic_mail_body = ds_userdetails['generic_mail_body']
        self.combined_pack = ds_userdetails.get('combined_pack') # Required in case of combined pack purchase
        self.ds_userdetails = ds_userdetails
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event = {'generic_mail_subject': self.generic_mail_subject, 'generic_mail_body': self.generic_mail_body}
        if 'user_email' in self.ds_userdetails:   # If target_email is given then send the mail notification directly without going via user_id
            shortcode_audience = self.ds_userdetails
        else:
            shortcode_audience = await AUD_USER_BY_user_id(self.connection, self.eg_hosttable_prefix, self.user_id, self.cc_user_ids, self.cc_user_emails)
        self.shortcodes = {**shortcode_event, **shortcode_audience}

    async def updateMailData(self):
        if self.combined_pack:
            self.mail_data = {'subject': self.generic_mail_subject, 'message' : self.generic_mail_body}
        else:
            self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix)
        if self.mail_data:
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}
            if 'cc_user_emails' in self.shortcodes:
                self.mail_data['cc'] = {'cc_user_emails' : self.shortcodes['cc_user_emails']}

    async def getTestMailData(self, test_msg_id, send_to_name, send_to_email):
        self.user_id = 1                    # 1 is choosen for historical purpose
        await self.updateShortcodes()
        self.mail_data = await getMailSubjectMessage(self.connection, self.shortcodes, self.notification_id, self.eg_hosttable_prefix, test_msg_id)
        if self.mail_data:          # Update the "mail_data_to" with the person trying to test
            self.mail_data['to'] = {'name': send_to_name, 'email': send_to_email}
        return self.mail_data