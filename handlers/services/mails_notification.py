import re, time
from datetime import datetime
from dateutil import tz
import smtplib


#########################################################################################################

class Mail_Notification:
    '''
    This class primary input (db_connection, event_code, data_id)
    Its responsible for generating the mail content, and forwarding it to the mail delivery agent.
    '''
    def __init__(self, db_connection, eg_hosttable_prefix, event_code, data_id):
        #######################################################
        # Core variables
        self.db_connection = db_connection                  # DB Connection shared with current & dependant classes
        self.eg_hosttable_prefix = eg_hosttable_prefix      # Whitelabel doamain. Can be used to replace domain specific parts
        self.event_code = event_code                        # Event code for the event
        self.data_id = data_id                              # Data handle specific to the event code. Differes according to event e.g. user_id, transaction id, etc.
        #######################################################
        self.mail_data = None                               # After getting enriched from one of the Event classes, it will be passed to the delivery agent

    async def updateMailData(self):
        '''
        Based on the event code, it routes to the corresponding event class
        '''
        event = None
        # Get event object
        if self.event_code == '1001':
            event = Event_1001(self.db_connection, self.eg_hosttable_prefix, self.data_id)
        if event is None:
            # Invalid event
            raise Exception
        else:
            # Update mail_data for later use by delivery agent
            self.mail_data = await event.getMailData()

    async def main(self):
        '''
        Primary entry point to form message body and transfer to delivery agent
        '''
        await self.updateMailData()                                 # Update mail_data
        if self.mail_data is None:
            print('>> No active message associated with the event') # None implies that there is no active message currently associated with the event
        else:
            DeliverMail(self.mail_data).send()                      # Forward to delivery agent

#########################################################################################################


############################################### EVENTS ###############################################################

'''
For all the events defined below following are common defining facts about them all:
    1. Core variables common to all:
        • event_code            :   STR    : Unique code associated by event and known beforehand
        • allowed_shortcodes    :   LIST   : Shortcodes that will be replaced in message content
        • mail_data             :   DICT   : Primary variable that we are interested to get back from the Event Class
                                             It is this variable that will get transferred to the Delivery Agent. And hence its tied to it.

    2. Core methods common to all:
        • updateShortCodeValues()   : Updates the internal use dictionary "key_dict" which has values of all the above defined shortcodes.
        • updateMailData()          : Updated the message associated with the current event after replacing all the shortcodes in it.
                                      However is no message is associated with an event, "mail_data" is set to None
        • getMailData()             : This is the primary function we are interested in. It returns the "mail_data" which can then be forwarded to the delivery agent.
'''


class Event_1001:
    def __init__(self, db_connection, eg_hosttable_prefix, user_id):
        ##################################################################
        # Core variables common to all events
        self.event_code = '1001'
        self.allowed_shortcodes = ["user_name", "user_email", "curr_date"]
        self.mail_data = {'subject': None, 'message': None, 'send_to': None }
        ##################################################################
        # Internal use variables
        self.db_connection = db_connection
        self.eg_hosttable_prefix = eg_hosttable_prefix
        self.key_dict = dict()      # Will contain all the above shortcode, with their corresponding values
        ##################################################################
        # Event specific variables
        self.user_id = user_id
        ##################################################################

    async def updateShortCodeValues(self):
        # Initialize the values for "key_dict" from "allowed_shortcodes"
        q = "SELECT user_name, user_email FROM eg_%s_users WHERE id=$1;" % self.eg_hosttable_prefix
        res = await self.db_connection.fetchrow(q, self.user_id)
        self.key_dict['user_name'] = res['user_name']
        self.key_dict['user_email'] = res['user_email']
        self.key_dict['curr_date'] = getCurrentTime()

    async def updateMailData(self):
        # Update all the necessary keys in mail_data
        q = '''
            SELECT NM.subject, NM.message
            FROM eg_notification_messages AS NM
            INNER JOIN eg_notification_events AS NE ON NE.ID = NM.event_id
            WHERE NE.event_code=$1 AND NM.origin_wl_id=$2 AND NM.enabled=true;
            '''
        res = await self.db_connection.fetchrow(q, self.event_code, self.eg_hosttable_prefix)
        if res:
            self.mail_data['subject'] = preProcessor(self.key_dict, res['subject'])
            self.mail_data['message'] = preProcessor(self.key_dict, res['message'])
            self.mail_data['send_to'] = self.key_dict['user_email']
        else:
            self.mail_data = None

    async def getMailData(self):
        await self.updateShortCodeValues()
        await self.updateMailData()
        return self.mail_data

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

####################################################################################################################