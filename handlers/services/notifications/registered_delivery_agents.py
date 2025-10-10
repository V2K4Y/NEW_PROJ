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

import re
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr
import logging
import traceback
import botocore
from datetime import datetime

def save_error(message):
    timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    log_line = "\n%s - ERROR - %s\n" % (timestamp, message)
    
    f = open("email_error.log", "a")
    try:
        f.write(log_line)
    finally:
        f.close()


def removeHTMLTags(html_string):
        return re.sub('<.*?>', '', html_string)

def generalBlockingCall(mail_data, delivery_agent_info, port):
    session = None
    status = False
    try:
        GMAIL_USER = delivery_agent_info['agent_data']['username']
        GMAIL_PASS = delivery_agent_info['agent_data']['password']
        if 'hostname' in delivery_agent_info['agent_data']:
            hostname = delivery_agent_info['agent_data']['hostname']
        else:
            hostname = 'smtp.gmail.com'
        #########################################################

        email_components = MIMEMultipart('alternative')
        email_components.set_charset("utf-8")
        # We are removing HTML tags at the moment from the Subject, because its support wasn't found
        email_components['Subject'] = removeHTMLTags(mail_data['subject'])
        email_components['From'] = mail_data['from']['email']
        email_components['To'] = mail_data['to']['email']
        email_components.attach(MIMEText(mail_data['message'], 'html'))

        to_addr = mail_data['to']['email']
        if 'cc' in mail_data:
            email_components['CC'] = ",".join(mail_data['cc']['cc_user_emails'])
            to_addr = [mail_data['to']['email'], *mail_data['cc']['cc_user_emails']]
        #########################################################
        if port == 587:
            session = smtplib.SMTP(hostname, port)
            session.starttls()
        else:
            session = smtplib.SMTP_SSL(hostname, port)
        r = session.login(GMAIL_USER, GMAIL_PASS)
        r = session.sendmail(mail_data['from']['email'], to_addr, email_components.as_string())
        status = True

    except smtplib.SMTPServerDisconnected as e:
        # Skip logging only if it is the "Connection unexpectedly closed" error 
        status = False
        pass

    except Exception as e:
        full_trace = traceback.format_exc()
        save_error("default_cred: %s\nError for Client Id : %s \n sending email with Agent code : %s to %s:\n%s" % (mail_data['default_cred'], mail_data['client_id'], delivery_agent_info['agent_code'], to_addr, full_trace))
        status = False

    finally:
        if session:
            try:
                session.quit()
            except (smtplib.SMTPServerDisconnected, AttributeError):
                # If connection is closed after failed login or error
                pass
            except Exception as e:
                save_error("default_cred: %s\nError for Client Id : %s \n closing SMTP session:\n%s" % (mail_data['default_cred'], mail_data['client_id'], traceback.format_exc()))
        
        return status


async def delivery_GMAIL(mail_data, delivery_agent_info):
    port = 465
    def blockingCall():
        status = False
        try:
            status = generalBlockingCall(mail_data, delivery_agent_info, port)
        except:
            status = False
        finally:
            return status
    return await IOLoop.current().run_in_executor(None, blockingCall)


async def delivery_EMAIL_SMTP_SSL(mail_data, delivery_agent_info):
    port = 465
    def blockingCall():
        status = False
        try:
            status = generalBlockingCall(mail_data, delivery_agent_info, port)
        except Exception as e:
            status = False
        finally:
            return status
    return await IOLoop.current().run_in_executor(None, blockingCall)


async def delivery_EMAIL_SMTP(mail_data, delivery_agent_info):
    port = 587
    def blockingCall():
        status = False
        try:
            status = generalBlockingCall(mail_data, delivery_agent_info, port)
        except Exception as e:
            status = False
        finally:
            return status
    return await IOLoop.current().run_in_executor(None, blockingCall)


async def delivery_sendPulse(mail_data, delivery_agent_info):
    '''
    Docs: https://sendpulse.com/integrations/api/smtp
    '''
    async def getAccessToken():
        try:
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

        except Exception:
            full_trace = traceback.format_exc()
            save_error("default_cred: %s\nError for Client Id : %s \n obtaining SendPulse access token:\n%s" % (mail_data['default_cred'], mail_data['client_id'], full_trace))

    async def send(auth_token, data):
        try:
            mail_template = b64encode(data["text"].encode()).decode()
            data['html'] = mail_template
            send_url = 'https://api.sendpulse.com/smtp/emails'
            headers = {'Authorization': 'Bearer %s' % auth_token}
            mail_data = {'email': json.dumps(data)}
            async with aiohttp.ClientSession() as session:
                resp = await session.post(send_url, data=mail_data, headers=headers)
                resp.raise_for_status()  # Raise exception for non-2xx responses
                return True

        except Exception:
            full_trace = traceback.format_exc()
            save_error("default_cred: %s\nError for Client Id : %s \n sending email via SendPulse to %s:\n%s" % (mail_data['default_cred'], mail_data['client_id'], [to['email'] for to in data['to']], full_trace))
            return False

    try:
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
        return await send(auth_token, data)            # Send mail

    except Exception:
        full_trace = traceback.format_exc()
        save_error("default_cred: %s\nUnexpected error for Client Id : %s \n in sendpulse_email:\n%s" % (mail_data['default_cred'], mail_data['client_id'], full_trace))
        return False


async def delivery_awsSES(mail_data, delivery_agent_info):
    def removeHTMLTags(html_string):
        return re.sub('<.*?>', '', html_string)

    # doc:- https://boto3.amazonaws.com/v1/documentation/api/latest/reference/services/ses.html#SES.Client.send_email
    # blocking call to send email using boto3
    def sendEmail(ACCESS_KEY, SECRET_KEY, AWS_REGION, destination, body_html, source):
        status = False
        try:
            # Create a new SES resource and specify a region.
            client = boto3.client('ses',aws_access_key_id=ACCESS_KEY,aws_secret_access_key=SECRET_KEY,region_name=AWS_REGION)
            # send mail
            client.send_email(Destination=destination,Message=body_html,Source=source)
            status = True

        except botocore.exceptions.ClientError as e:
            error_code = e.response['Error'].get('Code')
            error_message = e.response['Error'].get('Message')
            save_error("default_cred: %s\n[SES ERROR] Code for Client Id : %s \n: %s | Message: %s\n%s" % (mail_data['default_cred'], mail_data['client_id'], error_code, error_message, traceback.format_exc()))
            status = False

        except botocore.exceptions.BotoCoreError as e:
            # Catch lower-level botocore exceptions (connection issues, timeouts, etc.)
            save_error("default_cred: %s\n[SES CORE ERROR] for Client Id : %s \n %s\n%s" % (mail_data['default_cred'], mail_data['client_id'], str(e), traceback.format_exc()))
            status = False

        except Exception as e:
            save_error("default_cred: %s\n[UNEXPECTED ERROR] for Client Id : %s \n %s\n%s" % (mail_data['default_cred'], mail_data['client_id'], str(e), traceback.format_exc()))
            status = False
        
        finally:
            return status

    # AWS credientials
    ACCESS_KEY = 'AKIAXL2ZU3CID7QF32W6'
    SECRET_KEY = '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'
    AWS_REGION = 'us-west-2'
    CHARSET = "UTF-8"

    try:
        if 'agent_data' in delivery_agent_info:
            # This key is available when client set own credentials for AWS SES Mail Service
            ACCESS_KEY = delivery_agent_info['agent_data']['access_key']
            SECRET_KEY = delivery_agent_info['agent_data']['secret_key']
            AWS_REGION = delivery_agent_info['agent_data']['aws_region']

        # To data
        destination = {
            'ToAddresses': [mail_data['to']['email']]
        }
        if 'cc' in mail_data:
            destination['CcAddresses'] = mail_data['cc']['cc_user_emails']
        # From data should be in 'name <email>' fomat
        source = formataddr((mail_data['from']['name'], mail_data['from']['email']))
        # Email body, you have to add email content and message in this format
        body_html = {
            'Body': {
                'Html': {
                    'Charset': CHARSET,
                    'Data': mail_data['message']
                }
            },
            'Subject': {
                'Charset': CHARSET,
                'Data': removeHTMLTags(mail_data['subject'])
            }
        }
        return await IOLoop.current().run_in_executor(None, sendEmail, ACCESS_KEY, SECRET_KEY, AWS_REGION, destination, body_html, source)

    except Exception as e:
        full_trace = traceback.format_exc()
        save_error("default_cred: %s\n Error for Client Id : %s \n sending email via SES to %s:\n%s" % (mail_data['default_cred'], mail_data['client_id'], mail_data.get('to', {}).get('email', 'unknown'), full_trace))
        return False