import aiohttp
import os
from dotenv import load_dotenv
from tornado.web import escape

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

async def sendGenericMailNotification(generic_mail_subject, generic_mail_body, user_ids, client_id, generic_mail_access_key, cc_user_ids = None, email_ds = None):
    json_data = {
        'action' : 'send_generic_mail_notification',
        'client_id' : client_id,
        'generic_mail_access_key' : generic_mail_access_key,
        'generic_mail_subject' : generic_mail_subject,
        'generic_mail_body' : generic_mail_body
    }
    if email_ds:
        json_data['email_ds'] = escape.json_encode(email_ds)
    else:
        json_data['user_ids'] = escape.json_encode(user_ids)
    if cc_user_ids:
        json_data['cc_user_ids'] =  escape.json_encode(cc_user_ids)
    url = '%s/api/v1/generic_handler' % os.getenv('HOME_URL')
    async with aiohttp.ClientSession() as session:
        await session.put(url, data=json_data)
        