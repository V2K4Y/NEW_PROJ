"""Send the retirement notice to reviewed client contact addresses.

Dry run is the default. Python 3.5 compatible. No Tornado server is required.
"""

import argparse
import csv
import json
import os
import re
import smtplib
import ssl
import time
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from email.header import Header
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr, parseaddr
from dotenv import load_dotenv


def find_shaman_env():
    directory = os.path.dirname(os.path.abspath(__file__))
    for _ in range(5):
        candidate = os.path.join(directory, '.env')
        if (os.path.isfile(candidate) and
                os.path.isfile(os.path.join(directory, 'settings.py'))):
            return candidate
        parent = os.path.dirname(directory)
        if parent == directory:
            break
        directory = parent
    return None


SHAMAN_ENV_FILE = find_shaman_env()
if SHAMAN_ENV_FILE:
    load_dotenv(SHAMAN_ENV_FILE)

# Sender credentials: loaded from Shaman's .env. For SMTP, configure
# DEFAULT_NOTIFICATION_EMAIL and DEFAULT_NOTIFICATION_DELIVERY_AGENT there,
# or MAIL_FROM, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD.
# For SES, configure AWS_REGION and an AWS role or AWS_ACCESS_KEY_ID and
# AWS_SECRET_ACCESS_KEY. Do not copy the exposed SES key from the old module.
MAIL_FROM = os.getenv('MAIL_FROM') or os.getenv('DEFAULT_NOTIFICATION_EMAIL')
SMTP_HOST = os.getenv('SMTP_HOST')
SMTP_PORT = os.getenv('SMTP_PORT', '587')
SMTP_USER = os.getenv('SMTP_USER')
SMTP_PASSWORD = os.getenv('SMTP_PASSWORD')
DEFAULT_AGENT_JSON = os.getenv('DEFAULT_NOTIFICATION_DELIVERY_AGENT')
AWS_REGION = os.getenv('AWS_REGION')
SENDPULSE_TOKEN = {'value': None, 'expires_at': 0}

SUBJECT = 'Important Announcement: EduGorilla Platform Is Retiring'
FROM_NAME = 'EduGorilla'
BODY_TEXT = '''Dear {first_name},

We would like to inform you that we will be discontinuing our platform and services effective 31st December 2026.

We sincerely appreciate your association with us and thank you for being part of our journey.

To ensure a smooth transition, we are providing a 50-day notice period during which you can access your account, download your data, and prepare to migrate to an alternative platform.

Our support team will continue assisting customers for the next 50 days. We have provided a list of suggested alternative platforms to help you identify a suitable solution for your business.

We strongly recommend that you:

- Download your data as soon as possible.
- Watch the data download tutorial videos: 
  Hindi: https://youtu.be/7JwFm2YM0Lw
  English: https://youtu.be/HGlz7Adup0U
- Explore alternative platforms like Classplus (https://classplusapp.com), Apex Edutech (https://apexedutech.in), Graphy (https://graphy.com), and Learnyst (https://learnyst.com) etc.
- Complete your data download before the final shutdown date 31st Dec 2026.

For detailed information, please log in and check our portal.

We appreciate your understanding and cooperation during this transition.

Thank you for being with us.

Team Edugorilla'''

# Optional alternative to --csv. Add each client contact email here. If you
# do not know the person's name, omit first_name; the greeting becomes
# "Dear Customer". Never infer a name from an email address.
RECIPIENTS = [
    # {'email': 'customer@example.com', 'first_name': 'Asha'},
    {'email': 'harsh@infobay.ai', 'first_name': 'Harsh'},
]

def valid_address(value):
    value = (value or '').strip()
    parsed_name, address = parseaddr(value)
    if (not address or address != value or parsed_name or
            address.count('@') != 1 or any(c.isspace() for c in address)):
        return None
    local, domain = address.rsplit('@', 1)
    labels = domain.split('.')
    if not local or len(labels) < 2 or labels[-1].isdigit():
        return None
    if any(not re.match(r'^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$',
                        label) for label in labels):
        return None
    return address


def recipients_from_source(path):
    recipients = []
    seen = set()
    rejected = []
    if path:
        with open(path, newline='', encoding='utf-8-sig') as source:
            reader = csv.DictReader(source)
            if not reader.fieldnames or 'email' not in reader.fieldnames:
                raise ValueError('CSV requires an email column')
            rows = [(reader.line_num, row) for row in reader]
    else:
        rows = list(enumerate(RECIPIENTS, 2))
    for line_number, row in rows:
        if not isinstance(row, dict):
            rejected.append({'csv_line': line_number, 'client_id': '',
                             'domain': '', 'email': '', 'first_name': '',
                             'reason': 'recipient is not an object'})
            continue
        value = (row.get('email') or '').strip()
        address = valid_address(value)
        if not address:
            rejected.append({'csv_line': line_number,
                             'client_id': row.get('client_id') or '',
                             'domain': row.get('domain') or '',
                             'email': value,
                             'first_name': row.get('first_name') or '',
                             'reason': 'invalid or multiple email addresses'})
            continue
        key = address.lower()
        if key not in seen:
            seen.add(key)
            recipients.append({'email': address,
                               'first_name': (row.get('first_name') or '').strip(),
                               'client_id': row.get('client_id') or '',
                               'domain': row.get('domain') or ''})
    return recipients, rejected


def write_rejected_log(path, rejected):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    if os.name == 'posix':
        os.chmod(path, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8', newline='') as target:
        fields = ('csv_line', 'client_id', 'domain', 'email',
                  'first_name', 'reason')
        writer = csv.DictWriter(target, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rejected)


def append_failed_log(path, recipient, error):
    fields = ('client_id', 'domain', 'email', 'first_name',
              'error_type', 'error_code', 'error_message')
    needs_header = not os.path.exists(path) or os.path.getsize(path) == 0
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
    if os.name == 'posix':
        os.chmod(path, 0o600)
    code = getattr(error, 'response', {}).get('Error', {}).get('Code', '')
    detail = str(error).replace('\r', ' ').replace('\n', ' ')[:500]
    with os.fdopen(fd, 'a', encoding='utf-8', newline='') as target:
        writer = csv.DictWriter(target, fieldnames=fields)
        if needs_header:
            writer.writeheader()
        writer.writerow({
            'client_id': recipient.get('client_id', ''),
            'domain': recipient.get('domain', ''),
            'email': recipient['email'],
            'first_name': recipient.get('first_name', ''),
            'error_type': type(error).__name__,
            'error_code': code,
            'error_message': detail
        })
        target.flush()
        os.fsync(target.fileno())


def provider_wide_failure(error):
    code = getattr(error, 'response', {}).get('Error', {}).get('Code', '')
    return (code in ('AccessDenied', 'Throttling', 'AccountSendingPaused',
                     'InvalidClientTokenId', 'ExpiredToken') or
            isinstance(error, smtplib.SMTPAuthenticationError) or
            str(error).startswith(('SendPulse HTTP 401', 'SendPulse HTTP 429')))


def mail_config():
    sender = MAIL_FROM
    if not sender:
        raise ValueError('Set MAIL_FROM or DEFAULT_NOTIFICATION_EMAIL in '
                         'Shaman .env; loaded {}'.format(
                             SHAMAN_ENV_FILE or 'no .env file'))

    if SMTP_HOST:
        port = int(SMTP_PORT)
        if port not in (465, 587):
            raise ValueError('SMTP_PORT must be 465 or 587')
        if not SMTP_USER or not SMTP_PASSWORD:
            raise ValueError('Set SMTP_USER and SMTP_PASSWORD')
        return {'kind': 'smtp', 'sender': sender, 'host': SMTP_HOST,
                'port': port, 'user': SMTP_USER, 'password': SMTP_PASSWORD}

    raw = DEFAULT_AGENT_JSON
    if not raw:
        raise ValueError('Set SMTP_HOST/USER/PASSWORD or DEFAULT_NOTIFICATION_DELIVERY_AGENT')
    agent = json.loads(raw)
    code = agent.get('agent_code')
    data = agent.get('agent_data') or {}
    if code in (0, 3, 4):
        return {'kind': 'smtp', 'sender': sender,
                'host': data.get('hostname', 'smtp.gmail.com'),
                'port': 587 if code == 4 else 465,
                'user': data['username'], 'password': data['password']}
    if code == 2:
        region = data.get('aws_region') or AWS_REGION
        if not region:
            raise ValueError('Set AWS_REGION for SES delivery')
        return {'kind': 'ses', 'sender': sender,
                'region': region,
                'access_key': data.get('access_key'),
                'secret_key': data.get('secret_key')}
    if code == 1:
        if not data.get('client_id') or not data.get('client_secret'):
            raise ValueError('SendPulse client_id and client_secret are missing')
        return {'kind': 'sendpulse', 'sender': sender,
                'client_id': data['client_id'],
                'client_secret': data['client_secret']}
    raise ValueError('Unsupported DEFAULT_NOTIFICATION_DELIVERY_AGENT agent_code: {}'.format(code))


def sendpulse_post(url, form, token=None):
    headers = {'Content-Type': 'application/x-www-form-urlencoded'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    request = Request(url, data=urlencode(form).encode('utf-8'), headers=headers)
    try:
        with urlopen(request, timeout=30, context=tls_context()) as response:
            result = json.loads(response.read().decode('utf-8'))
    except HTTPError as error:
        raise RuntimeError('SendPulse HTTP {}'.format(error.code))
    if not isinstance(result, dict):
        raise RuntimeError('SendPulse returned an invalid response')
    return result


def tls_context():
    bundle = os.getenv('SENDPULSE_CA_BUNDLE')
    if not bundle and os.name == 'nt':
        import certifi
        bundle = certifi.where()
    return ssl.create_default_context(cafile=bundle)


def sendpulse_access_token(config):
    if SENDPULSE_TOKEN['value'] and time.time() < SENDPULSE_TOKEN['expires_at']:
        return SENDPULSE_TOKEN['value']
    result = sendpulse_post('https://api.sendpulse.com/oauth/access_token', {
        'grant_type': 'client_credentials',
        'client_id': config['client_id'],
        'client_secret': config['client_secret']
    })
    token = result.get('access_token')
    if not token:
        raise RuntimeError('SendPulse did not return an access token')
    SENDPULSE_TOKEN['value'] = token
    SENDPULSE_TOKEN['expires_at'] = time.time() + max(
        0, int(result.get('expires_in') or 3600) - 60)
    return token


def deliver_sendpulse(config, recipient):
    body = BODY_TEXT.replace('{first_name}', recipient['first_name'] or 'Customer')
    email = {
        'text': body,
        'subject': SUBJECT,
        'from': {'name': FROM_NAME, 'email': config['sender']},
        'to': [{'name': recipient['first_name'] or 'Customer',
                'email': recipient['email']}]
    }
    result = sendpulse_post('https://api.sendpulse.com/smtp/emails',
                            {'email': json.dumps(email)},
                            sendpulse_access_token(config))
    if result.get('result') is not True or not result.get('id'):
        raise RuntimeError('SendPulse did not accept the email')
    return result['id']


def message(sender, recipient):
    msg = MIMEMultipart('alternative')
    msg['From'] = formataddr((FROM_NAME, sender))
    msg['To'] = recipient['email']
    msg['Subject'] = str(Header(SUBJECT, 'utf-8'))
    first_name = recipient['first_name'] or 'Customer'
    body = BODY_TEXT.replace('{first_name}', first_name)
    msg.attach(MIMEText(body, 'plain', 'utf-8'))
    return msg


def deliver(config, recipient):
    if config['kind'] == 'sendpulse':
        return deliver_sendpulse(config, recipient)
    if config['kind'] == 'ses':
        import boto3
        options = {'region_name': config['region']}
        if config['access_key'] and config['secret_key']:
            options.update(aws_access_key_id=config['access_key'],
                           aws_secret_access_key=config['secret_key'])
        body = BODY_TEXT.replace('{first_name}',
                                 recipient['first_name'] or 'Customer')
        result = boto3.client('ses', **options).send_email(
            Source=formataddr((FROM_NAME, config['sender'])),
            Destination={'ToAddresses': [recipient['email']]},
            Message={
                'Subject': {'Data': SUBJECT, 'Charset': 'UTF-8'},
                'Body': {'Text': {'Data': body, 'Charset': 'UTF-8'}}
            })
        return result.get('MessageId')
    context = tls_context()
    if config['port'] == 465:
        session = smtplib.SMTP_SSL(config['host'], 465, timeout=30, context=context)
    else:
        session = smtplib.SMTP(config['host'], 587, timeout=30)
    try:
        if config['port'] == 587:
            session.ehlo()
            session.starttls(context=context)
            session.ehlo()
        session.login(config['user'], config['password'])
        session.sendmail(config['sender'], [recipient['email']],
                         message(config['sender'], recipient).as_string())
    finally:
        session.quit()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv', help='Reviewed CSV with email and optional first_name')
    parser.add_argument('--send', action='store_true', help='Enable real delivery')
    parser.add_argument('--confirm-count', type=int,
                        help='Required for bulk send; must match unique recipient count')
    parser.add_argument('--test-to', help='Send only one test message to this address')
    parser.add_argument('--test-name', default='Customer',
                        help='First name used in the test message')
    parser.add_argument('--sent-log', help='Accepted-address ledger; defaults to CSV path + .sent')
    parser.add_argument('--failed-log',
                        help='Provider-rejected addresses; defaults to CSV path + .failed.csv')
    parser.add_argument('--rejected-log',
                        help='Rows not sent; defaults to CSV path + .rejected.csv')
    parser.add_argument('--delay', type=float, default=1.0,
                        help='Seconds between bulk deliveries')
    args = parser.parse_args()
    recipients, rejected = recipients_from_source(args.csv)
    if not SUBJECT.strip() or not BODY_TEXT.strip():
        parser.error('Edit SUBJECT and BODY_TEXT at the top of this script')
    rejected_log = args.rejected_log or (
        args.csv + '.rejected.csv' if args.csv else
        os.path.join(os.path.expanduser('~'), 'client-notice.rejected.csv'))
    write_rejected_log(rejected_log, rejected)
    print('Malformed rows excluded:', len(rejected))
    print('Rejected-row record:', os.path.abspath(rejected_log))
    print('Unique recipients:', len(recipients))
    print('First five:', [row['email'] for row in recipients[:5]])
    sent_log = args.sent_log or (args.csv + '.sent' if args.csv else 'client-notice.sent')
    failed_log = args.failed_log or (
        args.csv + '.failed.csv' if args.csv else
        os.path.join(os.path.expanduser('~'), 'client-notice.failed.csv'))
    if not args.test_to and os.path.exists(sent_log):
        with open(sent_log, encoding='utf-8') as source:
            accepted = set(line.strip().lower() for line in source if line.strip())
        recipients_pending = [row for row in recipients
                              if row['email'].lower() not in accepted]
    else:
        recipients_pending = recipients
    print('Pending recipients:', len(recipients_pending))
    if not args.send:
        preview = recipients[0] if recipients else {
            'email': 'customer@example.com', 'first_name': 'Customer'}
        print('\nMESSAGE PREVIEW\n' + message('sender@example.com', preview).get_payload(0).get_payload(decode=True).decode('utf-8'))
        print('DRY RUN: no email sent')
        return
    if args.test_to:
        address = valid_address(args.test_to)
        if not address:
            parser.error('Invalid --test-to address')
        recipients = [{'email': address, 'first_name': args.test_name.strip()}]
    elif args.confirm_count != len(recipients):
        parser.error('--confirm-count must equal the printed unique recipient count')
    else:
        recipients = recipients_pending
    if not recipients:
        if not recipients_pending and (args.csv or RECIPIENTS):
            print('All recipients already recorded as accepted')
            return
        if not args.test_to:
            parser.error('No recipients')
    config = mail_config()
    failures = 0
    consecutive_failures = 0
    for index, recipient in enumerate(recipients, 1):
        try:
            message_id = deliver(config, recipient)
        except Exception as error:
            print('FAILED at {}/{}: {}: {}: {}'.format(
                index, len(recipients), recipient['email'],
                type(error).__name__, error))
            if args.test_to:
                raise SystemExit(1)
            append_failed_log(failed_log, recipient, error)
            failures += 1
            consecutive_failures += 1
            if provider_wide_failure(error) or consecutive_failures >= 20:
                print('Stopped after a provider-wide or repeated failure. '
                      'Accepted addresses remain in the sent ledger; rerun '
                      'after resolving the cause.')
                raise SystemExit(1)
            if index < len(recipients):
                time.sleep(max(0, args.delay))
            continue
        consecutive_failures = 0
        print('ACCEPTED {}/{}: {}{}'.format(
            index, len(recipients), recipient['email'],
            ' (provider message ID {})'.format(message_id) if message_id else ''))
        if not args.test_to:
            fd = os.open(sent_log, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
            with os.fdopen(fd, 'a', encoding='utf-8') as ledger:
                ledger.write(recipient['email'] + '\n')
                ledger.flush()
                os.fsync(ledger.fileno())
        if index < len(recipients):
            time.sleep(max(0, args.delay))
    if not args.test_to:
        print('Finished this run: {} accepted, {} failed.'.format(
            len(recipients) - failures, failures))
        if failures:
            print('Failed-address record:', os.path.abspath(failed_log))


if __name__ == '__main__':
    main()
