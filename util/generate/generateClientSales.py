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


def safeFilename(file_name):
    # Remove illegeal characters from filename as per our convention requirement
    return "".join([_ for _ in file_name if _.isalpha() or _.isdigit() or _==' ' or _ == '.']).rstrip()


def datetime_Readable(datetime_object):
    # Return a human readable date
    return datetime_object.strftime("%d %b %Y, %I:%M:%S %p")


def datetime_UTC_ToLocal(utc_time):
    # Convert UTC timestamp to Local
    return utc_time.astimezone(tz=tz.gettz('Asia/Kolkata'))


def localTimeStringWithYearMonth(datetime_obj):
    # Convert UTC time to local time and returns string having only Year & Month in it.
    # The returned strig is then used to check if transaction month changed in local time
    return datetime_UTC_ToLocal(datetime_obj).strftime('%b_%Y')


def getGSTCharge(amount):
    # GST Charges: 18% of amount
    return amount - (amount / 1.18)


def getGatewayCharge(amount):
    # GateWay Charges: 2% of amount
    return amount * 0.02


def calculateRevenueSettlement(amount):
    # Revenue Settlement Charges: 50% of amount
    return amount - (amount * 0.5)


def interpretTime(str_stamp):
    from datetime import datetime
    stamp = datetime.strptime(str_stamp, "%d/%b/%Y %I:%M:%S %p")
    stamp = stamp.replace(tzinfo=tz.gettz('Asia/Kolkata'))
    return stamp


async def perClient(connection, wl_client_id, client_domain, revenue_sharing_model):
    '''
    Revenue sharing model:
        1 : Fixed Price
        2 : % sharing
    '''
    CSV_HEADERS = ['user_name', 'user_phone', 'package_name', 'transaction_date', 'payment_gateway', 'gateway_txnid', 'amount', ' ', 'Gateway Charges (2%)', 'GST (18%)', 'Total Revenue', '  ', 'Client Revenue', 'Runtime Revenue Processed', 'Extra Client GST', 'Client Revenue with GST Invoice']
    if revenue_sharing_model == 1:
        CSV_HEADERS.insert(12, 'Package Base Price')

    q = '''
        SELECT EU.user_name, EU.user_phone, EP.pack_name, EP.price::FLOAT AS base_price, PT.amount::FLOAT, PT.date_created, PT.gateway_type, PT.txnid, PT.gateway_txnid, PT.client_earning
        FROM eg_%s_payment_transactions AS PT
        INNER JOIN eg_exam_packages AS EP ON EP.ID = PT.package_id
        INNER JOIN eg_%s_users AS EU ON EU.ID = PT.user_id
        WHERE PT.amount > 0
        ORDER BY date_created;
        ''' % (wl_client_id, wl_client_id)
    results = await connection.fetch(q)

    if 0:
        local_time = interpretTime("06/Apr/2020 12:00:00 AM")
        results = list(filter(lambda row: row['date_created'] >= local_time, results))

    if not results:
        return

    overall_total = 0
    last_month_stamp, month_wise_data = None, OrderedDict()

    for res in results:
        extra_column_ds = dict()                                    # When revenue model change we have to introduce extra column data. This DS is used in those situations.
        curr_month_stamp = localTimeStringWithYearMonth(res['date_created'])

        gst_charge                      = getGSTCharge(res['amount'])
        gateway_charge                  = getGatewayCharge(res['amount'])
        overall_revenue                 = res['amount'] - gst_charge - gateway_charge

        if revenue_sharing_model == 2:
            # % sharing model
            client_revenue              = overall_revenue / 2
        elif revenue_sharing_model == 1:
            # Fixed price model
            client_revenue                        = overall_revenue - res['base_price']
            # Add data for the extra column needed
            extra_column_ds['Package Base Price'] = res['base_price']

        client_gst                      = 0.18*client_revenue
        client_revenue_with_gst_invoice = client_revenue + client_gst

        if last_month_stamp != curr_month_stamp:
            month_wise_data[curr_month_stamp] = []

        month_wise_data[curr_month_stamp].append({
            'user_name': res['user_name'],
            'user_phone': res['user_phone'],
            'package_name': res['pack_name'],
            'transaction_date': datetime_Readable(datetime_UTC_ToLocal(res['date_created'])),
            'payment_gateway': GATEWAYTYPE_FULLNAMES[res['gateway_type']],
            'gateway_txnid': res['gateway_txnid'],
            'amount': res['amount'],
            'Gateway Charges (2%)': gateway_charge,
            'GST (18%)': gst_charge,
            'Total Revenue': overall_revenue,
            'Client Revenue': client_revenue,
            'Extra Client GST': client_gst,
            'Runtime Revenue Processed': res['client_earning'],
            'Client Revenue with GST Invoice': client_revenue_with_gst_invoice,
            **extra_column_ds
        })

        last_month_stamp = curr_month_stamp
        overall_total += res['amount']

    # We don't wan't to generate financial data for clients with no revenue
    if overall_total == 0:
        return

    # Create client folder
    folder_path = "%s/%s" % (BASE_FOLDER, safeFilename(client_domain))
    os.mkdir(folder_path)

    # Generate CSV and overall summary file 
    summary_filename = 'summary.txt'
    filename_prefix, total_ds_in_summary = 1, [0, 0]
    for month_stamp, rows_data in month_wise_data.items():
        #########################################################################
        total_sales                     = sum(map(lambda row: row['amount'], rows_data))
        total_gst_charges               = sum(map(lambda row: row['GST (18%)'], rows_data))
        total_revenue                   = sum(map(lambda row: row['Total Revenue'], rows_data))
        total_client_revenue            = sum(map(lambda row: row['Client Revenue'], rows_data))
        total_client_gst                = sum(map(lambda row: row['Extra Client GST'], rows_data))
        total_client_revenue_with_gst   = sum(map(lambda row: row['Client Revenue with GST Invoice'], rows_data))
        #########################################################################
        # We don't wan't to generate financial data for month with no sales (this can happen when a client has 0 sale in some months while non-zero in others)
        if total_sales == 0:
            continue

        with open('%s/%s. %s.csv' % (folder_path, '{0:0>2}'.format(filename_prefix), month_stamp), 'w') as f:
            writer = csv.DictWriter(f, lineterminator='\n', fieldnames=CSV_HEADERS)
            writer.writeheader()
            writer.writerows(rows_data)

            # Write a row that displays the total of important columns below them in CSV
            row_total_ds = {
                'gateway_txnid': 'Total',
                'amount': total_sales,
                'GST (18%)': total_gst_charges,
                'Total Revenue': total_revenue,
                'Client Revenue': total_client_revenue,
                'Extra Client GST': total_client_gst,
                'Client Revenue with GST Invoice': total_client_revenue_with_gst
            }
            writer.writerows([dict(), row_total_ds])

        # Update the text file that demonstrates the overall total for each month
        with open('%s/%s' % (folder_path, summary_filename), 'a') as f:
            if filename_prefix == 1:
                # Printing only when file is cretaed so that heading is there
                f.write("{0:<15} {1:<25} {2:<25}\n\n".format("MONTH", "TOTAL CLIENT REVENUE", "TOTAL CLIENT REVENUE + GST"))
            f.write("{0:<15} {1:<25} {2:<25}\n".format(month_stamp, total_client_revenue, total_client_revenue_with_gst))

        total_ds_in_summary[0] += total_client_revenue
        total_ds_in_summary[1] += total_client_revenue_with_gst
        filename_prefix += 1

    with open('%s/%s' % (folder_path, summary_filename), 'a') as f:
        f.write("\n{0:<15} {1:<25} {2:<25}".format("TOTAL", total_ds_in_summary[0], total_ds_in_summary[1]))


async def main():
    list(map(lambda x: rmtree(x), glob.glob("%s/*" % BASE_FOLDER)))
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, domain FROM eg_whitelabel_clients WHERE ID=137 ORDER BY ID;"
            wl_clients = await connection.fetch(q)
            for wlc in wl_clients:
                print('>> Calculating for client:', wlc['domain'])
                await perClient(connection, wlc['id'], wlc['domain'], revenue_sharing_model=2)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())