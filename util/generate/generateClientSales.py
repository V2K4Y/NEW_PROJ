from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio
import csv, os, glob
from dateutil import tz
from collections import OrderedDict
from shutil import rmtree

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

GATEWAYTYPE_FULLNAMES = {
    'payu': 'PayU',
    'razor': 'Razorpay',
    'paytm': 'PayTM',
    'paypl': 'PayPal',
    '-': '-',
    'COD': 'Cash on delivery'
}

BASE_FOLDER = 'client_settlements'
if not os.path.exists(BASE_FOLDER):
    os.mkdir(BASE_FOLDER)

def datetime_Readable(datetime_object):
    return datetime_object.strftime("%d %b %Y, %I:%M:%S %p")

def datetime_UTC_ToLocal(utc_time):
    return utc_time.astimezone(tz=tz.gettz('Asia/Kolkata'))

def calculateGST(amount):
    # GST Charges: 18% of amount
    return amount - (amount * 0.18)

def calculateGateWayCharges(amount):
    # GateWay Charges: 2% of amount
    return amount - (amount * 0.02)

def calculateRevenueSettlement(amount):
    # Revenue Settlement Charges: 50% of amount
    return amount - (amount * 0.5)

async def perClient(connection, wl_client_id, client_domain):
    q = '''
        SELECT EU.user_name, EU.user_phone, EP.pack_name, PT.amount::FLOAT, PT.date_created, PT.gateway_type, PT.txnid, PT.gateway_txnid
        FROM eg_%s_payment_transactions AS PT
        INNER JOIN eg_exam_packages AS EP ON EP.ID = PT.package_id
        INNER JOIN eg_%s_users AS EU ON EU.ID = PT.user_id
        ORDER BY date_created;
        ''' % (wl_client_id, wl_client_id)
    results = await connection.fetch(q)

    if not results:
        return

    my_month = lambda x: datetime_UTC_ToLocal(x['date_created']).strftime('%b_%Y')
    safe_filename = lambda x: "".join([_ for _ in x if _.isalpha() or _.isdigit() or _==' ' or _ == '.']).rstrip()

    overall_total = 0
    last_month, month_wise = None, OrderedDict()

    for res in results:
        curr_month = my_month(res)
        gst = calculateGST(res['amount'])
        gateway_charges = calculateGateWayCharges(gst)
        revenue_settlement = calculateRevenueSettlement(gateway_charges)

        if last_month != curr_month:
            month_wise[my_month(res)] = {
                'total': 0,
                'gst_total': 0,
                'gateway_charges_total': 0,
                'revenue_settlement_total': 0,
                'data': []
            }
        month_wise[curr_month]['data'].append([
            res['user_name'],
            res['user_phone'],
            res['pack_name'],
            res['amount'],
            datetime_Readable(datetime_UTC_ToLocal(res['date_created'])),
            GATEWAYTYPE_FULLNAMES[res['gateway_type']],
            res['gateway_txnid'],
            '',
            gst,
            gateway_charges,
            revenue_settlement
        ])
        month_wise[curr_month]['total'] += res['amount']
        month_wise[curr_month]['gst_total'] += gst
        month_wise[curr_month]['gateway_charges_total'] += gateway_charges
        month_wise[curr_month]['revenue_settlement_total'] += revenue_settlement

        last_month = curr_month
        overall_total += res['amount']

    if overall_total == 0:
        return

    folder_path = "%s/%s" % (BASE_FOLDER, safe_filename(client_domain))
    summary_filename = 'summary.txt'
    os.mkdir(folder_path)
    prefix = 1
    for month, value in month_wise.items():
        if value['total'] == 0:
            continue
        with open('%s/%s. %s.csv' % (folder_path, '{0:0>2}'.format(prefix), month), 'w') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerow(['user_name', 'user_phone', 'package_name', 'amount', 'transaction_date', 'payment_gateway', 'gateway_txnid', '', 'GST (18%)', 'Gateway Charges (2%)', 'Revenue Settlement (50%)'])
            writer.writerows(value['data'])
            writer.writerows([[], ['', '', 'Total', value['total'], '', '', '', '', value['gst_total'], value['gateway_charges_total'], value['revenue_settlement_total']]])
        prefix += 1
        with open('%s/%s' % (folder_path, summary_filename), 'a') as f:
            f.write("%s - %s\n" % (month, value['total']))
    with open('%s/%s' % (folder_path, summary_filename), 'a') as f:
        f.write("\nTotal: %s" % overall_total)

async def main():
    list(map(lambda x: rmtree(x), glob.glob("%s/*" % BASE_FOLDER)))
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
            wl_clients = await connection.fetch(q)
            for wlc in wl_clients:
                print('>> Calculating for client:', wlc['domain'])
                await perClient(connection, wlc['id'], wlc['domain'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())