from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio
import json
from collections import OrderedDict

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

# Whenever, new shortcodes are added, please update their friendly name in `static/js/admin/notifications/add_message.js`. This makes it easy to add short-codes for the end-user, by just clicking on buttons.
# And because they are unique, there shouldn't be any conflict.

AUDIENCE_SHORT_CODES = OrderedDict()
AUDIENCE_SHORT_CODES['USER'] = ['user_name', 'user_phone', 'user_email', 'company_name', 'company_email', 'company_logo_header_url', 'company_website_url', 'company_facebook_url', 'company_twitter_url', 'company_youtube_url', 'company_linkedin_url']
AUDIENCE_SHORT_CODES['COMPANY_ADMIN'] = AUDIENCE_SHORT_CODES['USER'] + ['company_admin_name', 'company_admin_email']
AUDIENCE_SHORT_CODES['AFFILIATE'] = AUDIENCE_SHORT_CODES['COMPANY_ADMIN'] + ['affiliate_name', 'affiliate_phone', 'affiliate_email']
AUDIENCE_SHORT_CODES['EDUGORILLA'] = AUDIENCE_SHORT_CODES['AFFILIATE']

EVENT_SHORT_CODES = OrderedDict()
EVENT_SHORT_CODES['USER_SIGNUP'] = ['signup_datetime', 'company_exams_count', 'company_tests_count']
EVENT_SHORT_CODES['SIGNUP_EMAIL_SEND_OTP'] = ['user_email_otp']
EVENT_SHORT_CODES['FORGOT_PASSWORD_SEND_OTP'] = ['user_otp']
EVENT_SHORT_CODES['PACK_PURCHASE'] = ['pack_name', 'pack_validity', 'pack_description', 'pack_curr_price', 'pack_orig_price', 'pack_final_amount_paid', 'pack_client_earning', 'l5_test_count', 'purchase_datetime', 'payment_gateway_type', 'local_transaction_id', 'payment_gateway_transaction_id']
EVENT_SHORT_CODES['TEST_COMPLETE'] = ['test_comp_exam_name', 'test_comp_datetime', 'test_comp_marks_scored', 'test_comp_full_marks', 'test_comp_time_taken']
EVENT_SHORT_CODES['DASHBOARD_COUPONPURCHASE'] = []
EVENT_SHORT_CODES['DASHBOARD_USERCREATION'] = ['user_password']                     # "user_password" is the unhashed password that is accessible only ones during user creation
EVENT_SHORT_CODES['RESET_PASSWORD'] = ['reset_user_password']
EVENT_SHORT_CODES['GENERIC_MAIL'] = ['generic_mail_subject', 'generic_mail_body']

def ensureCodeUniqueness():
    # Aggregate all event short codes
    all_codes_events = []
    for val in EVENT_SHORT_CODES.values():
        all_codes_events.extend(list(val))
    # Aggregate all audience short codes
    all_codes_audience = []
    all_codes_audience += AUDIENCE_SHORT_CODES['USER']
    all_codes_audience += list(set(AUDIENCE_SHORT_CODES['COMPANY_ADMIN']) - set(AUDIENCE_SHORT_CODES['USER']))
    all_codes_audience += list(set(AUDIENCE_SHORT_CODES['AFFILIATE']) - set(AUDIENCE_SHORT_CODES['COMPANY_ADMIN']))
    all_codes_audience += list(set(AUDIENCE_SHORT_CODES['EDUGORILLA']) - set(AUDIENCE_SHORT_CODES['AFFILIATE']))

    # Ensure codes are unique
    all_codes = all_codes_audience + all_codes_events
    if len(all_codes) != len(set(all_codes)):
        print('@@ ERROR DUPLICATE SHORTCODE')
        raise Exception

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    # Ensure that all codes are unique
    ensureCodeUniqueness()

    async with pool.acquire() as connection:
        async with connection.transaction():
            for event_name in EVENT_SHORT_CODES.keys():
                for audience_name in AUDIENCE_SHORT_CODES.keys():
                    allowed_shortcodes = json.dumps(AUDIENCE_SHORT_CODES[audience_name] + EVENT_SHORT_CODES[event_name])
                    description = "Mail to be sent to %s at event: %s" % (audience_name, event_name)
                    q = "SELECT ID FROM eg_notifications WHERE event_name=$1 AND audience_name=$2;"
                    ne_id =  await connection.fetchval(q, event_name, audience_name)
                    if ne_id:
                        # Already exists, UPDATE
                        q = "UPDATE eg_notifications SET allowed_shortcodes=$1, description=$2 WHERE ID=$3;"
                        await connection.execute(q, allowed_shortcodes, description, ne_id)
                    else:
                        # Insert
                        q = "INSERT INTO eg_notifications(event_name, audience_name, allowed_shortcodes, description) VALUES($1, $2, $3, $4);"
                        await connection.execute(q, event_name, audience_name, allowed_shortcodes, description)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())