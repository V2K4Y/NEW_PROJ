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


async def sendMailNotification(Mail_Notification, pool, eg_hosttable_prefix, event_name, audience_name, data_id, test_mail=None):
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


async def sendMailMaster(pool, eg_hosttable_prefix, transaction_id, amount):
    #############################################################################
    # Make dirctory changes for importing Mail_Notification
    chdir('../..')
    sys.path.append('.')
    from handlers.services.notifications.main import Mail_Notification
    #############################################################################
    # If mail notification is not sent explicitly. Its doesn't recognizes.
    # Send notification to user
    await sendMailNotification(Mail_Notification, pool, eg_hosttable_prefix, "PACK_PURCHASE", "USER", transaction_id)
    # Send notification to admin
    await sendMailNotification(Mail_Notification, pool, eg_hosttable_prefix, "PACK_PURCHASE", "COMPANY_ADMIN", transaction_id)
    if float(amount) > 0:
        # Send notification to affiliate only if amount is greater than 0
        await sendMailNotification(Mail_Notification, pool, eg_hosttable_prefix, "PACK_PURCHASE", "AFFILIATE", transaction_id)
        # Wait for 10 seconds to make sure all the awaited tasks are completed by event loop
        await asyncio.sleep(10)
    #############################################################################


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    gateway_txnid = 'order_CjLoIrF1kz970F'  # Required
    amount = 149                            # Required
    eg_hosttable_prefix = None              # When its None, the program automatically finds the correct client id using the "gateway_txnid" from "eg_payment_temp_session"

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Automatically find client domain if not already known
            if eg_hosttable_prefix is None:
                q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
                wl_ids = [_['id'] for _ in await connection.fetch(q)]
                for wid in wl_ids:
                    q = "SELECT COUNT(1) FROM eg_%s_payment_temp_session WHERE gateway_txnid=$1;" % wid
                    found = await connection.fetchval(q, gateway_txnid)
                    if found:
                        eg_hosttable_prefix = wid
                        print('>> Found eg_hosttable_prefix:', eg_hosttable_prefix)
                        break
                if eg_hosttable_prefix is None:
                    print(' @@ ERROR: Invalid gateway_txnid @@')
                    return

            # Below code is the exact replica of api.py
            q = "DELETE FROM eg_%s_payment_temp_session WHERE gateway_txnid=$1 RETURNING *;" % eg_hosttable_prefix
            temp_session = await connection.fetchrow(q, gateway_txnid)
            if temp_session:
                # Obtain gateway type
                gateway_type = temp_session['gateway_type']
                # Updaing eg_payment_transactions
                q = "INSERT INTO eg_%s_payment_transactions (user_id, package_id, coupon_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING ID;" % eg_hosttable_prefix
                transaction_id = await connection.fetchval(q, temp_session['user_id'], temp_session['package_id'], temp_session['coupon_id'], temp_session['txnid'], temp_session['gateway_txnid'], gateway_type, amount, temp_session['xda_device_id'], temp_session['android_app_package_version_id'])
                # Update coupon used count
                q = "UPDATE eg_%s_coupons SET activation_count = activation_count+1 WHERE ID=$1;" % eg_hosttable_prefix
                await connection.execute(q, temp_session['coupon_id'])
                # Updating eg_user_id_package_map
                # This is a sort of duplication, but serves a purpose of quick lookup. Read description in "util/createTables.py" under table "eg_user_id_package_map"
                q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % eg_hosttable_prefix
                await connection.execute(q, temp_session['user_id'], temp_session['package_id'], transaction_id)
                print(">> Successfully alloted")
            else:
                print(">> Temp session not found")

    # Send notification to users the various parties defined in api.py on successfull payments
    await sendMailMaster(pool, eg_hosttable_prefix, transaction_id, amount)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())