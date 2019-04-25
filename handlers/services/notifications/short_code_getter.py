from .utils import (
    datetime_Readable, datetime_UTC_ToLocal,
    integerSecondsReadable
)
import json

####################################### AUDIENCE SHORTCODES GETTER ###########################################

async def AUD_USER_ByUserID(connection, eg_hosttable_prefix, user_id):
    q = "SELECT user_name, user_phone, user_email FROM eg_%s_users WHERE ID=$1;" % eg_hosttable_prefix
    res = await connection.fetchrow(q, user_id)
    q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='name_brand';"
    company_name = await connection.fetchval(q, eg_hosttable_prefix)
    DS = {'user_name': res['user_name'], 'user_phone': res['user_phone'], 'user_email': res['user_email'], 'company_name': company_name}
    return DS

async def AUD_COMPANY_ADMIN_ByUserID(connection, eg_hosttable_prefix, user_id):
    DS = await AUD_USER_ByUserID(connection, eg_hosttable_prefix, user_id)
    q = "SELECT user_name FROM eg_%s_users WHERE user_level < 4;" % eg_hosttable_prefix
    company_admin_name = await connection.fetchval(q)
    DS['company_admin_name'] = company_admin_name
    return DS

async def AUD_USER_ByReportID(connection, eg_hosttable_prefix, report_id):
    q = "SELECT user_id FROM eg_%s_user_report WHERE ID=$1;" % eg_hosttable_prefix
    user_id = await connection.fetchval(q, report_id)
    return await AUD_USER_ByUserID(connection, eg_hosttable_prefix, user_id)

#############################################################################################################


########################################## EVENTS SHORTCODES GETTER #########################################

async def EVE_USER_SIGNUP_ByUserID(connection, eg_hosttable_prefix, user_id):
    q = "SELECT date_created FROM eg_%s_users WHERE ID=$1;" % eg_hosttable_prefix
    date_created = await connection.fetchval(q, user_id)
    return {'signup_datetime':  datetime_Readable(datetime_UTC_ToLocal(date_created))}

async def EVE_TEST_COMPLETE_ByReportID(connection, eg_hosttable_prefix, report_id):
    q = '''
        SELECT ET.test_name, ET.sect_data, UR.marks_scored, UR.time_taken, UR.date_submitted
        FROM eg_%s_user_report AS UR
        INNER JOIN eg_tests AS ET ON ET.ID = UR.test_id
        WHERE UR.ID=$1;
        ''' % eg_hosttable_prefix
    res = await connection.fetchrow(q, report_id)
    sect_data = json.loads(res['sect_data'])
    full_marks = sum(map(lambda x: x['max_marks'], sect_data.values()))
    DS = {
            'test_comp_exam_name': res['test_name'], 'test_comp_datetime': datetime_Readable(datetime_UTC_ToLocal(res['date_submitted'])),
            'test_comp_marks_scored': str(res['marks_scored']), 'test_comp_full_marks': str(full_marks),
            'test_comp_time_taken' : integerSecondsReadable(res['time_taken'])
        }
    return DS

#############################################################################################################