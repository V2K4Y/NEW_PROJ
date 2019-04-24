import re, time, json
from datetime import datetime
from dateutil import tz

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