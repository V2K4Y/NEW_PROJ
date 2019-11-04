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

def getGSTCharge(amount):
    # GST Charges: 18% of amount
    return amount - (amount / 1.18)

def getGatewayCharge(amount):
    # GateWay Charges: 2% of amount
    return amount * 0.02

def calculateRevenueSettlement(amount):
    # Revenue Settlement Charges: 50% of amount
    return amount - (amount * 0.5)

async def perClient(connection, wl_client_id, client_domain):
    q = '''
        SELECT EU.user_name, EU.user_phone, EP.pack_name, PT.amount::FLOAT, PT.date_created, PT.gateway_type, PT.txnid, PT.gateway_txnid
        FROM eg_%s_payment_transactions AS PT
        INNER JOIN eg_exam_packages AS EP ON EP.ID = PT.package_id
        INNER JOIN eg_%s_users AS EU ON EU.ID = PT.user_id
        WHERE PT.amount > 0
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

        gst_charge                      = getGSTCharge(res['amount'])
        gateway_charge                  = getGatewayCharge(res['amount'])
        overall_revenue                 = res['amount'] - gst_charge - gateway_charge
        client_revenue                  = overall_revenue / 2
        client_gst                      = 0.18*client_revenue
        client_revenue_with_gst_invoice = client_revenue + client_gst

        if last_month != curr_month:
            month_wise[my_month(res)] = []

        month_wise[curr_month].append([
            res['user_name'],
            res['user_phone'],
            res['pack_name'],
            datetime_Readable(datetime_UTC_ToLocal(res['date_created'])),
            GATEWAYTYPE_FULLNAMES[res['gateway_type']],
            res['gateway_txnid'],
            res['amount'],
            '',
            gateway_charge,
            gst_charge,
            overall_revenue,
            client_revenue,
            client_gst,
            client_revenue_with_gst_invoice
        ])

        last_month = curr_month
        overall_total += res['amount']

    # We don't wan't to generate financial data for clients with no revenue
    if overall_total == 0:
        return

    folder_path = "%s/%s" % (BASE_FOLDER, safe_filename(client_domain))
    summary_filename = 'summary.txt'
    os.mkdir(folder_path)
    total_ds_in_summary = [0, 0]
    prefix = 1
    for month, rows_data in month_wise.items():
        #########################################################################
        total_sales                     = sum(map(lambda row: row[6], rows_data))
        total_gateway_charges           = sum(map(lambda row: row[8], rows_data))
        total_gst_charges               = sum(map(lambda row: row[9], rows_data))
        total_revenue                   = sum(map(lambda row: row[10], rows_data))
        total_client_revenue            = sum(map(lambda row: row[11], rows_data))
        total_client_gst                = sum(map(lambda row: row[12], rows_data))
        total_client_revenue_with_gst   = sum(map(lambda row: row[13], rows_data))
        #########################################################################
        # We don't wan't to generate financial data for month with no sales
        if total_sales == 0:
            continue

        with open('%s/%s. %s.csv' % (folder_path, '{0:0>2}'.format(prefix), month), 'w') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerow(['user_name', 'user_phone', 'package_name', 'transaction_date', 'payment_gateway', 'gateway_txnid', 'amount', '', 'Gateway Charges (2%)', 'GST (18%)', 'Total Revenue', 'Client Revenue (50%)', 'Extra Client GST', 'Client Revenue with GST Invoice'])
            writer.writerows(rows_data)
            writer.writerows([[], ['', '', '', '', '', 'Total', total_sales, '', total_gateway_charges, total_gst_charges, total_revenue, total_client_revenue, total_client_gst, total_client_revenue_with_gst]])

        with open('%s/%s' % (folder_path, summary_filename), 'a') as f:
            if prefix == 1:
                f.write("{0:<15} {1:<25} {2:<25}\n\n".format("MONTH", "TOTAL CLIENT REVENUE", "TOTAL CLIENT REVENUE + GST"))
            f.write("{0:<15} {1:<25} {2:<25}\n".format(month, total_client_revenue, total_client_revenue_with_gst))

        total_ds_in_summary[0] += total_client_revenue
        total_ds_in_summary[1] += total_client_revenue_with_gst
        prefix += 1

    with open('%s/%s' % (folder_path, summary_filename), 'a') as f:
        f.write("\n{0:<15} {1:<25} {2:<25}".format("TOTAL", total_ds_in_summary[0], total_ds_in_summary[1]))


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