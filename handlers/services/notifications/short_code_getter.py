from .utils import datetime_Readable, datetime_UTC_ToLocal

####################################### AUDIENCE SHORTCODES GETTER ###########################################

async def AUD_USER_ByUserID(connection, eg_hosttable_prefix, user_id):
    q = "SELECT user_name, user_phone, user_email FROM eg_%s_users WHERE ID=$1;" % eg_hosttable_prefix
    res = await connection.fetchrow(q, user_id)
    q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='name_brand';"
    company_name = await connection.fetchval(q, eg_hosttable_prefix)
    DS = {'user_name': res['user_name'], 'user_phone': res['user_phone'], 'user_email': res['user_email'], 'company_name': company_name}
    return DS

async def AUD_COMPANY_ADMIN_ByUserID(connection, eg_hosttable_prefix, user_id):
    DS = AUD_USER_ByUserID(connection, eg_hosttable_prefix, user_id)
    q = "SELECT user_name FROM eg_%s_users WHERE user_level < 4;" % eg_hosttable_prefix
    company_admin_name = await connection.fetchval(q)
    DS['company_admin_name'] = company_admin_name
    return DS

#############################################################################################################


########################################## EVENTS SHORTCODES GETTER #########################################

async def EVE_USER_SIGNUP_ByUserID(connection, eg_hosttable_prefix, user_id):
    q = "SELECT date_created FROM eg_%s_users WHERE ID=$1;" % eg_hosttable_prefix
    date_created = await connection.fetchval(q, user_id)
    return {'signup_datetime':  datetime_Readable(datetime_UTC_ToLocal(date_created))}

#############################################################################################################