from tornado.ioloop import IOLoop
import aiohttp

import re, time, json
from datetime import datetime
from dateutil import tz
from os import getenv
import smtplib

NOTIFICATIONS = dict()              # All the notification classes defined below will be registered here.
DELIVERY_AGENTS = dict()            # All the delivery agents are registered here

#########################################################################################################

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
                'from': {'name': None, 'email': None}
            }

        • delivery_agent_info
            {
                'agent_code': None,
                'agent_data': None
            }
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
        #######################################################
        self.mail_data = None                               # After getting enriched from one of the Notification class, it will be passed to the delivery agent
        self.delivery_agent_info = None                     # After getting enriched in updateDeliveryAgentData(), it will be passed to the delivery agent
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
        notification = NOTIFICATIONS.get(class_name)
        if notification:
            self.mail_data = await notification(self.connection, self.eg_hosttable_prefix, self.notification_id, self.data_id).getMailData()
        else:
            print('@@ INVALID NOTIFICATION CLASS NAME:', class_name)
            raise Exception

    async def updateDeliveryAgentData(self):
        '''
        Updated the core variable "delivery_agent_info"
        '''
        meta_data = {'name_brand': None, 'notif_email': None, 'notif_delivery_agent': None}
        q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key = ANY($2::text[]);"
        results = await self.connection.fetch(q, self.eg_hosttable_prefix, meta_data.keys())
        for res in results: meta_data[res['meta_key']] = res['meta_value']

        # Update "send to email" & "delivery agent info"
        self.mail_data['from'] = {'name': meta_data['name_brand'], 'email': meta_data['notif_email']}
        self.delivery_agent_info = meta_data['notif_delivery_agent']

        # If the "send to email" & "delivery_agent_info" are not defined, fallback to EduGorilla sending details
        if not (self.mail_data['from']['email'] and self.delivery_agent_info):
            self.mail_data['from']['email'] = getenv('DEFAULT_NOTIFICATION_EMAIL')
            self.delivery_agent_info = getenv('DEFAULT_NOTIFICATION_DELIVERY_AGENT')

        # Finally decode the JSON data
        self.delivery_agent_info = json.loads(self.delivery_agent_info)

    async def send(self):
        '''
        Final function to send mail
        '''
        DA = DELIVERY_AGENTS[self.delivery_agent_info['agent_code']]            # Get the correct delivery agent using the agent code
        await DA(self.mail_data, self.delivery_agent_info)                            # Send the standard data format to delivery agent

    async def main(self):
        if await self.isNotificationActive():                                   # Check if notification is active
            await self.updateMailData()                                         # Update mail_data
            if self.mail_data:
                await self.updateDeliveryAgentData()                            # Update delivery agent data
                await self.send()                                               # Send mail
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
'''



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
            self.mail_data['to'] = {'name': self.shortcodes['user_name'], 'email': self.shortcodes['user_email']}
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


############################################### UTILITIES ##########################################################

def datetime_Readable(datetime_object):
    return datetime_object.strftime("%d %b %Y, %I:%M:%S %p")

def datetime_UTC():
    curr_utc_time = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    return curr_utc_time

def datetime_UTC_ToLocal(utc_time):
    return utc_time.astimezone(tz=tz.gettz('Asia/Kolkata'))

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
    return {'signup_datetime':  datetime_Readable(datetime_UTC_ToLocal(date_created))}

#############################################################################################################


####################################### DELIVERY AGENT LOWER LEVEL FUNCTIONS ################################

'''
Its mandatory for all delievery agent functions to be Asynchronous.
All blocking calls must be run in executor.
The format of input variables are:
    • mail_data
        {
            'subject': None,
            'message': None,
            'to'  : {'name': None, 'email': None},
            'from': {'name': None, 'email': None}
        }

    • delivery_agent_info
        {
            'agent_code': None,
            'agent_data': None
        }
'''


async def delivery_GMAIL(mail_data, delivery_agent_info):
    def blockingCall():
        print('>> MAIL SEND START')
        GMAIL_USER = ''  
        GMAIL_PASS = ''
        #########################################################
        email_components = [
            "From: %s" % GMAIL_USER,
            "To: %s" % mail_data['send_to'],
            "Subject: %s" % mail_data['subject'],
            "",
            mail_data['message']
        ]
        email_text = "\r\n".join(email_components)
        #########################################################
        session  = smtplib.SMTP_SSL('smtp.gmail.com', 465)
        print('  | Session started:', session)
        r = session.login(GMAIL_USER, GMAIL_PASS)
        print('  | User logged in : ', r)
        r = session.sendmail(GMAIL_USER, mail_data['send_to'], email_text)
        print('  | Msg sent status: ', r)
    await IOLoop.current().run_in_executor(None, blockingCall)


async def delivery_sendPulse(mail_data, delivery_agent_info):
    '''
    Docs: https://sendpulse.com/integrations/api/smtp
    '''
    async def getAccessToken():
        auth_token_url = 'https://api.sendpulse.com/oauth/access_token'
        data = {
            "grant_type": "client_credentials",
            "client_id": delivery_agent_info['agent_data']['client_id'],
            "client_secret": delivery_agent_info['agent_data']['client_secret']
        }
        async with aiohttp.ClientSession() as session:
            resp = await session.post(auth_token_url, data=data)
            data = await resp.json()
            return data['access_token']

    async def send(auth_token, data):
        mail_template = "<table></table>"
        data['html'] = mail_template
        send_url = 'https://api.sendpulse.com/smtp/emails'
        headers = {'Authorization': 'Bearer %s' % auth_token}
        mail_data = {'email': json.dumps(data)}
        async with aiohttp.ClientSession() as session:
            await session.post(send_url, data=mail_data, headers=headers)

    # Form data
    data = {
        "text": mail_data['message'],
        "subject": mail_data['subject'],
        "from": {
            "name": mail_data['from']['name'],
            "email": mail_data['from']['email']
        },
        "to": [
            {
                "name": mail_data['to']['name'],
                "email": mail_data['to']['email']
            }
        ]
    }
    auth_token = await getAccessToken()     # Get auth token
    await send(auth_token, data)            # Send mail


####################################################################################################################
# Register all the delivery agents here
DELIVERY_AGENTS[0] = delivery_GMAIL
DELIVERY_AGENTS[1] = delivery_sendPulse
####################################################################################################################
