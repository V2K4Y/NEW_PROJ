import re, time
from datetime import datetime
from dateutil import tz
import smtplib

NOTIFICATIONS = dict()                 # All the notification classes defined below will have reference here, so that class can be invoked using a variable

#########################################################################################################

class Mail_Notification:
    '''
    This class is responsible for generating the mail content, and forwarding it to the mail delivery agent.
    '''
    def __init__(self, connection, eg_hosttable_prefix, event_name, audience_name, data_id):
        #######################################################
        # Core variables
        self.connection = connection                        # DB Connection shared with current & dependant classes
        self.eg_hosttable_prefix = eg_hosttable_prefix      # Whitelabel doamain. Can be used to replace domain specific parts
        self.event_name = event_name                        # Event name for the notification
        self.audience_name = audience_name                  # Audience name for the notification
        self.data_id = data_id                              # Data handle specific to the notification. Differes according to notification e.g. user_id, transaction id, etc.
        #######################################################
        self.notification_id = None
        self.mail_data = None                               # After getting enriched from one of the Notification class, it will be passed to the delivery agent

    async def isNotificationActive(self):
        q = "SELECT ID, enabled FROM eg_notifications WHERE event_name=$1 AND audience_name=$2;"
        res = await self.connection.fetchrow(q, self.event_name, self.audience_name)
        self.notification_id = res['id']
        return res['enabled']

    async def updateMailData(self):
        class_name = 'NOTIFICATION_%s_%s' % (self.event_name, self.audience_name)
        notification = NOTIFICATIONS.get(class_name)
        if notification:
            self.mail_data = await notification(self.connection, self.eg_hosttable_prefix, self.notification_id, self.data_id).getMailData()
        else:
            print('@@ INVALID EVENT CLASS NAME:', class_name)
            raise Exception

    async def main(self):
        if await self.isNotificationActive():
            await self.updateMailData()                                 # Update mail_data
            if self.mail_data:
                DeliverMail(self.mail_data).send()                      # Forward to delivery agent
            else:
                print('>> No active message associated with the notification')
        else:
            print('>> Notification is not active for: %s <--> %s' % (self.event_name, self.audience_name))

#########################################################################################################


############################################### EVENTS ###############################################################

'''
For all the notifications defined below following are common defining facts about them all:
    1. Core variables common to all:
        • notification_id       :   INT    : Primary key of the notification
        • shortcodes            :   DICT   : Shortcodes that will be replaced in message content
        • mail_data             :   DICT   : Primary variable that we are interested to get back from the Notification Class
                                             It is this variable that will be forwarded to the Delivery Agent.

    2. Core methods common to all:
        • updateShortcodes()    : Get all the shortcodes associated with the notification, and their values to be later used by updateMailData()
        • updateMailData()      : Updated the message associated with the current notification after replacing all the shortcodes in it with its value.
                                  However when no message is associated with an notification, its sets "mail_data" to None
        • getMailData()         : This is the primary function we are interested in. It returns the "mail_data" which can then be forwarded to the delivery agent.
'''



class NOTIFICATION_USER_SIGNUP_USER:
    def __init__(self, connection, eg_hosttable_prefix, notification_id, user_id):
        ##################################################################
        # Core variables common to all notifications
        self.notification_id = notification_id
        self.shortcodes = None
        self.mail_data = {'subject': None, 'message': None, 'send_to': None }
        ##################################################################
        # Internal use variables common to all notifications
        self.connection = connection
        self.eg_hosttable_prefix = eg_hosttable_prefix
        ##################################################################
        # Notification specific variables
        self.user_id = user_id
        ##################################################################

    async def updateShortcodes(self):
        shortcode_event_signup = await EVE_USER_SIGNUP_ByUserID(self.connection, self.eg_hosttable_prefix, self.user_id)
        shortcode_audience_user = await AUD_USER_ByUserID(self.connection, self.eg_hosttable_prefix, self.user_id)
        self.shortcodes = {**shortcode_audience_user, **shortcode_event_signup}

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
            self.mail_data['send_to'] = self.shortcodes['user_email']
        else:
            self.mail_data = None

    async def getMailData(self):
        await self.updateShortcodes()
        await self.updateMailData()
        return self.mail_data


####################################################################################################################
# Register all the notifications here
NOTIFICATIONS['NOTIFICATION_USER_SIGNUP_USER'] = NOTIFICATION_USER_SIGNUP_USER
####################################################################################################################


############################################ DELIVERY AGENT ########################################################

class DeliverMail:
    def __init__(self, mail_data):
        self.mail_data = mail_data

    def gmailSend(self):
        print('>> MAIL SEND START:')
        GMAIL_USER = ''  
        GMAIL_PASS = ''
        #########################################################
        email_components = [
            "From: %s" % GMAIL_USER,
            "To: %s" % self.mail_data['send_to'],
            "Subject: %s" % self.mail_data['subject'],
            "",
            self.mail_data['message']
            ]
        email_text = "\r\n".join(email_components)
        #########################################################
        session  = smtplib.SMTP_SSL('smtp.gmail.com', 465)
        print('  | Session started:', session)
        r = session.login(GMAIL_USER, GMAIL_PASS)
        print('  | User logged in : ', r)
        r = session.sendmail(GMAIL_USER, self.mail_data['send_to'], email_text)
        print('  | Msg sent status: ', r)

    def send(self):
        self.gmailSend()

####################################################################################################################


############################################### UTILITIES ##########################################################

def getCurrentTime():
    return datetime.utcnow().replace(tzinfo=tz.gettz('UTC')).astimezone(tz=tz.gettz('Asia/Kolkata')).strftime("%d %b %Y, %I:%M:%S %p")

def preProcessor(key_dict, message_content):
    '''
    This function is responsible for separating short_codes in message with the dynamic content.
    '''
    def replaceRegex(match, original_string):
        replace_short_code = key_dict.get(match.group(2), match.group(1))
        updated_string = original_string[:match.span()[0]] + replace_short_code
        remaining_string = original_string[match.span()[1]:]
        return [updated_string, remaining_string]

    regex = r'({{(\w+)}})'
    start_time = time.time()
    parsed_content = ""

    while True:
        curr_match = re.search(regex, message_content)
        if not curr_match:
            # Can happen that remainig part of the string has no regex. Hence without below, it would get chopped off.
            parsed_content += message_content
            break
        # Parse & Replace
        result = replaceRegex(curr_match, message_content)
        parsed_content += result[0]
        message_content = result[1]
        # Just in case if a corner condition arises, break after this runtime
        if time.time() - start_time > 0.5:
            break
    return parsed_content


####################################### AUDIENCE SHORTCODES GETTER ###########################################

async def AUD_USER_ByUserID(connection, eg_hosttable_prefix, user_id):
    q = "SELECT user_name, user_phone, user_email FROM eg_%s_users WHERE ID=$1;" % eg_hosttable_prefix
    res = await connection.fetchrow(q, user_id)
    q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='name_brand';"
    company_name = await connection.fetchval(q, eg_hosttable_prefix)
    DS = {'user_name': res['user_name'], 'user_phone': res['user_phone'], 'user_email': res['user_email'], 'company_name': company_name}
    return DS

#############################################################################################################

########################################## EVENTS SHORTCODES GETTER #########################################

async def EVE_USER_SIGNUP_ByUserID(connection, eg_hosttable_prefix, user_id):
    q = "SELECT date_created FROM eg_%s_users WHERE ID=$1;" % eg_hosttable_prefix
    date_created = await connection.fetchval(q, user_id)
    return {'date_created': date_created}

#############################################################################################################