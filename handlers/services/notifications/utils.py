import re, time, json
from datetime import datetime
from dateutil import tz

def datetime_Readable(datetime_object):
    """ Convert datetime object into readable format """
    return datetime_object.strftime("%d %b %Y, %I:%M:%S %p")

def datetime_UTC():
    """ Get current UTC aware time """
    curr_utc_time = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    return curr_utc_time

def datetime_UTC_ToLocal(utc_time):
    """ Convert UTC aware time to local """
    return utc_time.astimezone(tz=tz.gettz('Asia/Kolkata'))

def preProcessor(key_dict, message_content):
    """
    This function is responsible for replacing short_codes in message with the dynamic content.
    """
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

def integerSecondsReadable(seconds):
    """ Convert seconds in readable datetime """
    append_s = lambda x: "s" if x > 1 else ""
    if seconds < 60:
        return "%s second%s" % (seconds, append_s(seconds))
    elif 60 <= seconds < 3600:
        min, sec = divmod(seconds, 60)
        return "%s minute%s %s second%s" % (min, append_s(min), sec, append_s(sec))
    else:
        min, sec = divmod(seconds, 60)
        hour, min = divmod(min, 60)
        return "%s hour%s %s minute%s %s second%s" % (hour, append_s(hour), min, append_s(min), sec, append_s(sec))

def paymentGatewayTypeReadable(gateway_type):
    """Get the short-form payment gateway type names into readable full form"""
    if gateway_type == "payu":
        return "PayUmoney"
    elif gateway_type == "razor":
        return "Razorpay"
    elif gateway_type == "paypl":
        return "PayPal"
    else:
        return gateway_type

def convertJSONPackDescriptionTOHTML(pack_descr, product_type):
    """
    Convert the JSON "pack_descr" in exam_package_wl_client to HTML
    The JSON will have the below 2 keys:
        'descendents': JSON of 3 levels data
        'description': Simple line description complementing the above
    """
    html = ""
    if pack_descr:
        pack_descr = json.loads(pack_descr)
        if product_type == "package":
            descendents = pack_descr['descendents']
            jas = ""
            for JA, JBs in descendents.items():
                jbs = ""
                for JB, JCs in JBs.items():
                    if len(JCs) == 1:
                        jbs += "<li>%s</li>" % JB
                    else:
                        jcs = ''.join(["<li>%s</li>" % _ for _ in JCs])
                        jbs += "<li>%s<ul>%s</ul></li>" % (JB, jcs)
                jas += "<li>%s<ul>%s</ul></li>" % (JA, jbs)
            html = "%s %s" % (pack_descr['description'], jas)
        else:
            html = pack_descr.get('description', '')
    return html