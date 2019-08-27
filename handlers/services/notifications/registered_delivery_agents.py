"""
Its mandatory for all delievery agent functions to be Asynchronous.
All blocking calls must be run in executor.
The format of input variables are:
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
"""

from tornado.ioloop import IOLoop
import aiohttp
import smtplib, json
from base64 import b64encode
import boto3                                                    # AWS SDK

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
        mail_template = b64encode(data["text"].encode()).decode()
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
        ],
        'attachments': mail_data.get('attachments')
    }
    auth_token = await getAccessToken()     # Get auth token
    await send(auth_token, data)            # Send mail


async def delivery_awsSES(mail_data, delivery_agent_info):
    # doc:- https://boto3.amazonaws.com/v1/documentation/api/latest/reference/services/ses.html#SES.Client.send_email
    # blocking call to send email using boto3
    def sendEmail(ACCESS_KEY, SECRET_KEY, AWS_REGION, destination, body_html, source):
        # Create a new SES resource and specify a region.
        client = boto3.client('ses',aws_access_key_id=ACCESS_KEY,aws_secret_access_key=SECRET_KEY,region_name=AWS_REGION)
        # send mail
        client.send_email(Destination=destination,Message=body_html,Source=source)
    # AWS credientials
    ACCESS_KEY = 'AKIAXL2ZU3CID7QF32W6'
    SECRET_KEY = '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'
    AWS_REGION = 'us-west-2'
    CHARSET = "UTF-8"
    # To data
    destination = {
        'ToAddresses': [mail_data['to']['email']]
    }
    # From data should be in 'name <email>' fomat
    source = '%s <%s>' % (mail_data['from']['name'], mail_data['from']['email'])
    # Email body, you have to add email content and message in this format
    body_html = {
        'Body': {
            'Html': {
                'Charset': CHARSET,
                'Data': mail_data['message'],
            }
        },
        'Subject': {
            'Charset': CHARSET,
            'Data': mail_data['subject'],
        }
    }
    await IOLoop.current().run_in_executor(None, sendEmail, ACCESS_KEY, SECRET_KEY, AWS_REGION, destination, body_html, source)