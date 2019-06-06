'''
Sometimes when a transaction fails, but the payment is captured.
In those cases, this utility can be used to authorize the payment, from "eg_payment_temp_session" to "eg_payment_transactions"
'''

from dotenv import load_dotenv
from os import getenv, chdir
from os.path import dirname, join, exists, basename
import asyncpg, asyncio, sys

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


async def sendMailNotification(pool, eg_hosttable_prefix, event_name, audience_name, data_id, test_mail=None):
    '''
    Runs the slave function as "Task".
    This will take care of executing it with current event loop, returning response to current function call immediately.

    TODO: Move it out of the event loop to an external task queue or to "services.py" file
    '''
    async def slave():
        async with pool.acquire() as connection:
            notification = Mail_Notification(connection, eg_hosttable_prefix, event_name, audience_name, data_id, test_mail)
            await notification.main()
    asyncio.ensure_future(slave())


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    gateway_txnid = None
    amount = None
    eg_hosttable_prefix = 1

    # Below code os the exact replica of api.py
    gateway_type = None
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "DELETE FROM eg_%s_payment_temp_session WHERE gateway_txnid=$1 RETURNING *;" % eg_hosttable_prefix
            temp_session = await connection.fetchrow(q, gateway_txnid)
            if temp_session:
                # Obtain gateway type
                gateway_type = temp_session['gateway_type']
                # Updaing eg_payment_transactions
                q = "INSERT INTO eg_%s_payment_transactions (user_id, package_id, coupon_id, txnid, gateway_txnid, gateway_type, amount) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ID;" % eg_hosttable_prefix
                transaction_id = await connection.fetchval(q, temp_session['user_id'], temp_session['package_id'], temp_session['coupon_id'], temp_session['txnid'], temp_session['gateway_txnid'], gateway_type, amount)
                # Update coupon used count
                q = "UPDATE eg_%s_coupons SET activation_count = activation_count+1 WHERE ID=$1;" % eg_hosttable_prefix
                await connection.execute(q, temp_session['coupon_id'])
                # Updating eg_user_id_package_map
                # This is a sort of duplication, but serves a purpose of quick lookup. Read description in "util/createTables.py" under table "eg_user_id_package_map"
                q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % eg_hosttable_prefix
                await connection.execute(q, temp_session['user_id'], temp_session['package_id'], transaction_id)

    #############################################################################
    # Make dirctory changes for importing Mail_Notification
    chdir('../..')
    sys.path.append('.')
    from handlers.services.notifications.main import Mail_Notification
    #############################################################################
    # Send notification to user
    await sendMailNotification(pool, eg_hosttable_prefix, "PACK_PURCHASE", "USER", transaction_id)
    # Send notification to admin
    await sendMailNotification(pool, eg_hosttable_prefix, "PACK_PURCHASE", "COMPANY_ADMIN", transaction_id)
    if float(amount) > 0:
        # Send notification to affiliate only if amount is greater than 0
        await sendMailNotification(pool, eg_hosttable_prefix, "PACK_PURCHASE", "AFFILIATE", transaction_id)
    #############################################################################

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())