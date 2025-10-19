from .registered_notifications import (
    NOTIFICATION_USER_SIGNUP_USER, NOTIFICATION_USER_SIGNUP_COMPANY_ADMIN,
    NOTIFICATION_TEST_COMPLETE_USER,
    NOTIFICATION_PACK_PURCHASE_USER, NOTIFICATION_PACK_PURCHASE_COMPANY_ADMIN, NOTIFICATION_PACK_PURCHASE_AFFILIATE,
    NOTIFICATION_DASHBOARD_COUPONPURCHASE_COMPANY_ADMIN, NOTIFICATION_DASHBOARD_USERCREATION_USER, NOTIFICATION_FORGOT_PASSWORD_SEND_OTP_USER, NOTIFICATION_SIGNUP_EMAIL_SEND_OTP_USER, NOTIFICATION_RESET_PASSWORD_USER,
    NOTIFICATION_GENERIC_MAIL_USER
)

from .registered_delivery_agents import (
    delivery_GMAIL, delivery_sendPulse, delivery_awsSES, delivery_EMAIL_SMTP_SSL, delivery_EMAIL_SMTP
)

from os import getenv
import json
from datetime import datetime

####################################################################################################################
# Register all the notifications here
NOTIFICATIONS = dict()
NOTIFICATIONS['NOTIFICATION_USER_SIGNUP_USER'] = NOTIFICATION_USER_SIGNUP_USER
NOTIFICATIONS['NOTIFICATION_FORGOT_PASSWORD_SEND_OTP_USER'] = NOTIFICATION_FORGOT_PASSWORD_SEND_OTP_USER
NOTIFICATIONS['NOTIFICATION_SIGNUP_EMAIL_SEND_OTP_USER'] = NOTIFICATION_SIGNUP_EMAIL_SEND_OTP_USER
NOTIFICATIONS['NOTIFICATION_USER_SIGNUP_COMPANY_ADMIN'] = NOTIFICATION_USER_SIGNUP_COMPANY_ADMIN
NOTIFICATIONS['NOTIFICATION_TEST_COMPLETE_USER'] = NOTIFICATION_TEST_COMPLETE_USER
NOTIFICATIONS['NOTIFICATION_PACK_PURCHASE_USER'] = NOTIFICATION_PACK_PURCHASE_USER
NOTIFICATIONS['NOTIFICATION_PACK_PURCHASE_COMPANY_ADMIN'] = NOTIFICATION_PACK_PURCHASE_COMPANY_ADMIN
NOTIFICATIONS['NOTIFICATION_PACK_PURCHASE_AFFILIATE'] = NOTIFICATION_PACK_PURCHASE_AFFILIATE
NOTIFICATIONS['NOTIFICATION_DASHBOARD_COUPONPURCHASE_COMPANY_ADMIN'] = NOTIFICATION_DASHBOARD_COUPONPURCHASE_COMPANY_ADMIN
NOTIFICATIONS['NOTIFICATION_DASHBOARD_USERCREATION_USER'] = NOTIFICATION_DASHBOARD_USERCREATION_USER
NOTIFICATIONS['NOTIFICATION_RESET_PASSWORD_USER'] = NOTIFICATION_RESET_PASSWORD_USER
NOTIFICATIONS['NOTIFICATION_GENERIC_MAIL_USER'] = NOTIFICATION_GENERIC_MAIL_USER
####################################################################################################################

####################################################################################################################
# Register all the delivery agents here
DELIVERY_AGENTS = dict()
DELIVERY_AGENTS[0] = delivery_GMAIL
DELIVERY_AGENTS[1] = delivery_sendPulse
DELIVERY_AGENTS[2] = delivery_awsSES
DELIVERY_AGENTS[3] = delivery_EMAIL_SMTP_SSL
DELIVERY_AGENTS[4] = delivery_EMAIL_SMTP
####################################################################################################################

####################################################################################################################

class Mail_Notification:
    '''
    This class is responsible for generating the mail content, and forwarding it to the mail delivery agent.
    It enriches the content of mail_data:
        • From any of the registered class in NOTIFICATIONS, which gets following Data
            {
                'subject': None,
                'message': None,
                'to'  : {'name': None, 'email': None},
            }

        • From function: updateDeliveryAgentData(), which gets following Data as well as "delivery_agent_info"
            {
                'from': {'name': None, 'email': None}
            }

    Core variables:
        • mail_data
            {
                'subject': None,
                'message': None,
                'to'  : {'name': None, 'email': None},
                'from': {'name': None, 'email': None},
                'attachments': {file_name: file_contents}           # OPTIONAL
            }

        • delivery_agent_info
            {
                'agent_code': None,
                'agent_data': None
            }

        • test_mail - This is an optional field passed when testing the mail send feature
            {
                test_msg_id: None
                send_to_name: None
                send_to_email: None
            }
    '''
    def __init__(self, connection, eg_hosttable_prefix, event_name, audience_name, data_id, test_mail=False):
        #######################################################
        # Core variables
        self.connection = connection                        # DB Connection shared with current & dependant classes
        self.eg_hosttable_prefix = eg_hosttable_prefix      # Whitelabel doamain. Can be used to replace domain specific parts
        self.event_name = event_name                        # Event name for the notification
        self.audience_name = audience_name                  # Audience name for the notification
        self.data_id = data_id                              # Data handle specific to the notification. Differes according to notification e.g. user_id, transaction id, etc.
        #######################################################
        self.notification_id = None
        #######################################################
        self.mail_data = None                               # After getting enriched from one of the Notification class, it will be passed to the delivery agent
        self.delivery_agent_info = None                     # After getting enriched in updateDeliveryAgentData(), it will be passed to the delivery agent
        self.test_mail = test_mail                          # When set as per the details, it calls registered Notification's "getTestMailData()"
        #######################################################

    async def isNotificationActive(self):
        q = "SELECT ID, enabled FROM eg_notifications WHERE event_name=$1 AND audience_name=$2;"
        res = await self.connection.fetchrow(q, self.event_name, self.audience_name)
        self.notification_id = res['id']
        return res['enabled']

    async def updateMailData(self):
        '''
        Updates the core variable "maildata"
        '''
        class_name = 'NOTIFICATION_%s_%s' % (self.event_name, self.audience_name)
        notification_cls = NOTIFICATIONS.get(class_name)
        if notification_cls:
            notification = notification_cls(self.connection, self.eg_hosttable_prefix, self.notification_id, self.data_id)
            if self.test_mail:
                timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                log_line = "%s Request completed - client id: %s inside if updateMailData\n" % (timestamp, self.eg_hosttable_prefix)
                f = open("mail_request_error.log", "a")
                try:
                    f.write(log_line)
                finally:
                    f.close()
                self.mail_data = await notification.getTestMailData(**self.test_mail)
            else:
                timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                log_line = "%s Request completed - client id: %s inside else before updateMailData\n" % (timestamp, self.eg_hosttable_prefix)
                f = open("mail_request_error.log", "a")
                try:
                    f.write(log_line)
                finally:
                    f.close()
                self.mail_data = await notification.getMailData()
                timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                log_line = "%s Request completed - client id: %s inside else after updateMailData\n" % (timestamp, self.eg_hosttable_prefix)
                f = open("mail_request_error.log", "a")
                try:
                    f.write(log_line)
                finally:
                    f.close()
        else:
            print('@@ INVALID NOTIFICATION CLASS NAME:', class_name)
            raise Exception

    async def updateDeliveryAgentData(self, current_credentials=None):
        '''
        Updated the core variable "delivery_agent_info"
        '''
        meta_data = {'name_brand': None, 'notif_email': None, 'notif_delivery_agent': None}
        q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key = ANY($2::text[]);"
        results = await self.connection.fetch(q, self.eg_hosttable_prefix, meta_data.keys())
        for res in results: meta_data[res['meta_key']] = res['meta_value']

        use_default_credentials = False
        # Update "send to email" & "delivery agent info"
        # The meta keys "notif_email" & "notif_delivery_agent" are not yet decided in whitelabel_clients_meta.
        # That's why they are obtained by get.
        if current_credentials is not None:
            meta_data['notif_delivery_agent'] = current_credentials.get("notif_delivery_agent")
            meta_data['notif_email'] = current_credentials.get("notif_email")
            use_default_credentials = current_credentials.get("default_cred") if current_credentials.get("default_cred") else False

        else:
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
            otp_delivery_method = await self.connection.fetchval(q, self.eg_hosttable_prefix, 'otp_delivery_method')
            # Send mail via default EduGorilla Credentials if the otp delivery method is 5 (EduGorilla OTP) or not set.
            if not otp_delivery_method or otp_delivery_method == '5':
                use_default_credentials = True
        self.mail_data['from'] = {'name': meta_data['name_brand'], 'email': meta_data.get('notif_email')}
        self.delivery_agent_info = meta_data.get('notif_delivery_agent')

        # If use_default_credentials is True or 'send to email' and 'delivery_agent_info' are not defined (both required from the same service provider), default to using EduGorilla for sending the details.
        if use_default_credentials or not (self.mail_data['from']['email'] and self.delivery_agent_info):
            self.mail_data['from']['email'] = getenv('DEFAULT_NOTIFICATION_EMAIL')
            self.delivery_agent_info = getenv('DEFAULT_NOTIFICATION_DELIVERY_AGENT')

        # Finally decode the JSON data
        self.delivery_agent_info = json.loads(self.delivery_agent_info)
        return use_default_credentials

    async def send(self, use_default_credentials=None):
        '''
        Final function to send mail
        '''
        DA = DELIVERY_AGENTS[self.delivery_agent_info['agent_code']]            # Get the correct delivery agent using the agent code
        self.mail_data['client_id'] = self.eg_hosttable_prefix
        self.mail_data['default_cred'] = use_default_credentials
        self.mail_data['test_mail'] = self.test_mail
        return await DA(self.mail_data, self.delivery_agent_info)               # Send the standard data format to delivery agent

    async def main(self, current_credentials=None):
        if await self.isNotificationActive():                                   # Check if notification is active
            timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            log_line = "%s Request completed - client id: %s isNotificationActive\n" % (timestamp, self.eg_hosttable_prefix)
            f = open("mail_request_error.log", "a")
            try:
                f.write(log_line)
            finally:
                f.close()

            await self.updateMailData()                                         # Update mail_data
            if self.mail_data:
                # Currently Amazon SES paused our account due to high bounce rate coming from emails being sent to "androiddemosupport@testseries.com" in large volumes.
                # Until we detect why is that case, we are disabling sending any emails to these account. Anyway these accounts are hypothetical and used for android consoles, so no point of sending emails to it.
                if self.mail_data['to']['email'].lower() in ['androiddemosupport@testseries.com', 'admin2@testseries.com', 'androidsupports@learningsolutions.com', 'educationdemo@education.com', 'smartlearning@learn.com', 'demoadvanceeducation@education.com', 'edusphere@sphere.com', 'learningera@learning.com', 'shikshasansthan@shiksha.com', 'studymate@study.com', 'galaxyeducation@galaxy.com', 'studentsolution@student.com', 'cosmiclearningcenter@cosmic.com', 'nexgeneducation@nexgen.com', 'educationmantra@mantra.com', 'edueducation@edu.com', 'insightbox@insight.com', 'visionbox@vision.com', 'wisdomvault@wisdom.com', 'claritycube@clarity.com', 'visionaryacademy@academy.com', 'learninggravity@gravitylearning.com', '928nFW@brainhubmedia.com', 'E73YK8@artofstudy.com']:
                    return
                
                timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                log_line = "%s Request complated - client id: %s to updateMailData\n" % (timestamp, self.eg_hosttable_prefix)
                f = open("mail_request_error.log", "a")
                try:
                    f.write(log_line)
                finally:
                    f.close()
                    
                use_default_credentials = await self.updateDeliveryAgentData(current_credentials) # Update delivery agent data
                timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

                log_line = "%s Sending mail - client id: %s\n" % (timestamp, self.eg_hosttable_prefix)
                f = open("mail_request_error.log", "a")
                try:
                    f.write(log_line)
                finally:
                    f.close()
                status = await self.send(use_default_credentials)                                                  # Send mail
                timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                log_line = "%s mail sent - client id: %s %s\n\n" % (timestamp, self.eg_hosttable_prefix, str(status))
                f = open("mail_request_error.log", "a")
                try:
                    f.write(log_line)
                finally:
                    f.close()
            else:
                print('>> No active message associated with the notification: "%s" <--> "%s"' % (self.event_name, self.audience_name))
        else:
            print('>> Notification is not active for: %s <--> %s' % (self.event_name, self.audience_name))
        return status

#########################################################################################################
