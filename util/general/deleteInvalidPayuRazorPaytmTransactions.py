'''
There is a glitch some-where with PayU payment gateway flow.
Even when a transaction is not captured successuly by PayU (this can be easily verified from PayU dashboard, or by an API call as done by function "verifyPayU()" )

This affects our balance sheet because revenue has to be shared by client.
Until the exact bug is not resolved, we remove all the entries that cannot be verified by PayU.
At the same time we also verify the status of payments made on RazorPay to make sure that it is operating normally.

Currently this directly operates on the csv result output of utility - "util/generate/generateClientSales.py"
'''

import glob, os, csv, json, pickle, time, shutil
import requests
from collections import OrderedDict
from datetime import datetime
from dateutil import tz
import asyncio, asyncpg
from dotenv import load_dotenv
from base64 import b64encode
from hashlib import sha256
from uuid import uuid4
from Crypto.Cipher import AES

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


#####################################################################################
# Auth headers & merchant key data for PayU exclusive clients
payu_exclusive_client_headers_file = 'payu_exclusive_header_file.json'
if not os.path.exists(payu_exclusive_client_headers_file):
    raise Exception("Misiing file: " + payu_exclusive_client_headers_file)
with open(payu_exclusive_client_headers_file, 'r') as f:
    payu_exclusive_client_headers_data = json.loads(f.read())
#####################################################################################


client_settlements_folder_path = '../generate/client_settlements'
transaction_validation_filename = 'transaction_validation.txt'
old_cache_location_filename = 'deleted_payu_sessions/27_Jan_2020/client_settlements'


def verifyPayU(client, curr_transaction_validation_filename, month, gateway_txnids, payu_exclusive_credentials=None):
    '''
    Docs:
        https://www.payumoney.com/dev-guide/apireference.html#operation/chkMerchantTxnStatusUsingPOST
    
    # Example success response
    --------------------------
    {'message': 'All txnIds are valid', 'errorCode': None, 'result': [{'paymentId': 241536868, 'merchantTransactionId': 'EG1555336934770', 'amount': 2358.82, 'status': 'Money Settled'}], 'responseCode': None, 'status': 0}

    # Example failure response
    --------------------------
    {'errorCode': None, 'status': -1, 'responseCode': None, 'result': None, 'message': 'merchantTransactionIds does not exist'}
    '''
    global client_settlements_folder_path
    cache_file_name = "%s/%s/payu_%s.dat" % (client_settlements_folder_path, client, month)
    ##################################################################################################
    cache = dict()
    if os.path.exists(cache_file_name):
        # Return from local file if present
        with open(cache_file_name, 'rb') as f:
            cache = pickle.load(f)
    # Query PayU api and save results locally
    #################################################
    url = 'https://www.payumoney.com/payment/payment/chkMerchantTxnStatus'
    merchantKey = os.getenv('PAYU_MERCHANT_KEY')
    headers = {'Authorization': 'FEAAfYAK80M9S/kf4AerLxn8Af8DTFBFYXzeKNYJ7nU='}
    params = {'merchantKey': merchantKey, 'merchantTransactionIds': None}
    if payu_exclusive_credentials:
        # If data is provided then switch the exclusive credentials data
        headers['Authorization'] = payu_exclusive_credentials['Authorization']
        params['merchantKey'] = payu_exclusive_credentials['merchantKey']
    #################################################
    last_update_time = 0
    for idx, gtxnid in enumerate(gateway_txnids.keys()):
        if time.time() - last_update_time > 2:
            print('      Progress:', round(idx/len(gateway_txnids)*100, 2), end='\r')
        if gtxnid in cache:
            # Pick from cache if present
            resp = cache[gtxnid]
        else:
            # Make API call
            params['merchantTransactionIds'] =  gtxnid
            resp = requests.post(url, params=params, headers=headers)
            if resp.status_code != 200:
                # This might happen if the Auth Headers got changed than the one we had saved
                raise Exception("Invalid Credentials: Possibly the Auth Headers have changed !!!")
            resp = resp.json()
            # Update local cache otherwise
            cache[gtxnid] = resp
        # Match status message and amount
        if resp['result'] and resp['result'][0]['status'] == 'Money Settled' and float(resp['result'][0]['amount']) == float(gateway_txnids[gtxnid]['amount']):
            gateway_txnids[gtxnid]['status'] = True                 # Set true only in this case
            gateway_txnids[gtxnid]['resp'] = resp['result'][0]
        else:
            gateway_txnids[gtxnid]['resp'] = resp
            gateway_txnids[gtxnid]['status'] = False            # Set to false
    # Save cache to file locally
    with open(cache_file_name, 'wb') as f:
        pickle.dump(cache, f)
    ##################################################################################################
    with open(curr_transaction_validation_filename, 'a') as f:
        passed, failed = 0, 0
        for _ in gateway_txnids.values():
            if _['status']: passed += 1
            else: failed += 1
        f.write('\n   > Invalid PayU: %s / %s' % (failed, passed+failed))


def verifyRazor(client, curr_transaction_validation_filename, month, gateway_txnids):
    '''
    Docs:
        https://docs.razorpay.com/v1/page/orders#ordersidpayments

    # Example success response
    --------------------------
    {'attempts': 1, 'amount_due': 0, 'amount': 14900, 'id': 'order_CSYvB0ocAU8Aq8', 'offer_id': None, 'created_at': 1557215944, 'receipt': 'EG_3369f08b6703', 'currency': 'INR', 'status': 'paid', 'amount_paid': 14900, 'entity': 'order', 'notes': {'package_id': 981}}

    # Example failure response
    --------------------------
    {'error': {'code': 'BAD_REQUEST_ERROR', 'description': 'The id provided does not exist'}}
    '''
    global client_settlements_folder_path
    cache_file_name = "%s/%s/razor_%s.dat" % (client_settlements_folder_path, client, month)
    ##################################################################################################
    cache = dict()
    if os.path.exists(cache_file_name):
        # Return from local file if present
        with open(cache_file_name, 'rb') as f:
            cache = pickle.load(f)

    # Query PayU api and save results locally
    #################################################
    url = 'https://api.razorpay.com/v1/orders/%s'
    #################################################
    last_update_time = 0
    for idx, gtxnid in enumerate(gateway_txnids.keys()):
        if time.time() - last_update_time > 2:
            print('      Progress:', round(idx/len(gateway_txnids)*100, 2), end='\r')
        if gtxnid in cache:
            # Pick from cache if present
            resp = cache[gtxnid]
        else:
            # Update local cache otherwise
            resp = requests.get(url % gtxnid, auth=requests.auth.HTTPBasicAuth(os.getenv('RAZORPAY_API_KEY'), os.getenv('RAZORPAY_API_SECRET'))).json()
            cache[gtxnid] = resp
        # Match status message and amount
        if resp.get('status') == 'paid' and float(resp.get('amount_paid')/100) == float(gateway_txnids[gtxnid]['amount']):
            gateway_txnids[gtxnid]['status'] = True                 # Set true only in this case
            gateway_txnids[gtxnid]['resp'] = resp
        else:
            gateway_txnids[gtxnid]['status'] = False
            gateway_txnids[gtxnid]['resp'] = resp
    print('      Progress: 100', ' '*10)
    # Save cache to file locally
    with open(cache_file_name, 'wb') as f:
        pickle.dump(cache, f)
    ##################################################################################################
    with open(curr_transaction_validation_filename, 'a') as f:
        passed, failed = 0, 0
        for _ in gateway_txnids.values():
            if _['status']: passed += 1
            else: failed += 1
        f.write('\n   > Invalid Razr: %s / %s' % (failed, passed+failed))


def verifyPayTM(client, curr_transaction_validation_filename, month, gateway_txnids):
    '''
    Docs:
        https://developer.paytm.com/docs/transaction-status-api/

    # Example success response
    --------------------------
    {'TXNID':'20180926111212800110168766100018551','BANKTXNID':'5583250','ORDERID':'order1','TXNAMOUNT':'100.12','STATUS':'TXN_SUCCESS','TXNTYPE':'SALE','GATEWAYNAME':'WALLET','RESPCODE':'01','RESPMSG':'Txn Success','BANKNAME':'WALLET','MID':'rxazcv89315285244163','PAYMENTMODE':'PPI','REFUNDAMT':'0.00','TXNDATE':'2018-09-26 13:50:57.0'}

    # Example failure response
    --------------------------
    {'TXNID':'','BANKTXNID':'','ORDERID':'EG_9c0d126758441','TXNAMOUNT':'','STATUS':'TXN_FAILURE','TXNTYPE':'','GATEWAYNAME':'','RESPCODE':'334','RESPMSG':'Invalid Order Id.','BANKNAME':'','MID':'EduGor39031160856501','PAYMENTMODE':'','REFUNDAMT':'','TXNDATE':''}
    '''
    # generate checksumhash
    def generateChecksumHash(data, mkey):
        IV = "@@@@&&&&####$$$$"
        BLOCK_SIZE = 16
        params_strings = []
        for key in sorted(data.keys()):
            value = data[key]
            params_strings.append('' if value == 'null' else str(value))
        params_string = '|'.join(params_strings)
        salt = uuid4().hex[:4]
        final_string = '%s|%s' % (params_string, salt)
        hash_string = sha256(final_string.encode('utf-8')).hexdigest()
        hash_string += salt
        to_encode = hash_string + (BLOCK_SIZE - len(hash_string) % BLOCK_SIZE) * chr(BLOCK_SIZE - len(hash_string) % BLOCK_SIZE)
        d = [mkey, IV]
        paytm_encode = lambda d: AES.new(bytes(d[0].encode('utf-8')), AES.MODE_CBC, bytes(d[1].encode('utf-8')))
        c = paytm_encode(d)
        to_encode = c.encrypt(bytes(to_encode.encode('utf-8')))
        to_encode = b64encode(to_encode)
        return to_encode.decode("UTF-8")

    global client_settlements_folder_path
    cache_file_name = "%s/%s/paytm_%s.dat" % (client_settlements_folder_path, client, month)
    ##################################################################################################
    cache = dict()
    if os.path.exists(cache_file_name):
        # Return from local file if present
        with open(cache_file_name, 'rb') as f:
            cache = pickle.load(f)

    # Query PayTM api and save results locally
    #################################################
    url = 'https://securegw.paytm.in/order/status'
    params = dict()
    params['MID'] = os.getenv('PAYTM_MERCHANT_ID')
    headers = {'Content-type': 'application/json'}
    merchant_key = os.getenv('PAYTM_MERCHANT_KEY')
    #################################################
    last_update_time = 0
    for idx, gtxnid in enumerate(gateway_txnids.keys()):
        if time.time() - last_update_time > 2:
            print('      Progress:', round(idx/len(gateway_txnids)*100, 2), end='\r')
        if gtxnid in cache:
            # Pick from cache if present
            resp = cache[gtxnid]
        else:
            # Update local cache otherwise
            params['ORDERID'] = gtxnid
            params['CHECKSUMHASH'] = generateChecksumHash(params, merchant_key)
            resp = requests.post(url, data=json.dumps(params), headers=headers).json()
            cache[gtxnid] = resp
        # Match status message and amount
        if resp.get('STATUS') == 'TXN_SUCCESS' and float(resp.get('TXNAMOUNT')) == float(gateway_txnids[gtxnid]['amount']) and float(resp.get('REFUNDAMT')) == 0:
            gateway_txnids[gtxnid]['status'] = True                 # Set true only in this case
            gateway_txnids[gtxnid]['resp'] = resp
        else:
            gateway_txnids[gtxnid]['status'] = False
            gateway_txnids[gtxnid]['resp'] = resp
    print('      Progress: 100', ' '*10)
    # Save cache to file locally
    with open(cache_file_name, 'wb') as f:
        pickle.dump(cache, f)
    ##################################################################################################
    with open(curr_transaction_validation_filename, 'a') as f:
        passed, failed = 0, 0
        for _ in gateway_txnids.values():
            if _['status']: passed += 1
            else: failed += 1
        f.write('\n   > Invalid PayTM: %s / %s' % (failed, passed+failed))


def copyOldCacheFiles(curr_client_path):
    """
    Copy old cache files to the current folder.
    These copied folders in the current directpry will then be updated with API calls made for new entries.
    Finally ones the program is run, the "*.dat" files can then be archieved for future use.
    """
    global old_cache_location_filename
    curr_client_domain = os.path.basename(curr_client_path)
    payu_cache_files = glob.glob(old_cache_location_filename+'/%s/payu_*.dat' % curr_client_domain)
    razor_cache_files = glob.glob(old_cache_location_filename+'/%s/razor_*.dat' % curr_client_domain)
    paytm_cache_files = glob.glob(old_cache_location_filename+'/%s/paytm_*.dat' % curr_client_domain)
    for _ in payu_cache_files + razor_cache_files + paytm_cache_files:
        dst_path = "%s/%s" % (curr_client_path, os.path.basename(_))
        shutil.copyfile(_, dst_path)


async def main(db_commit):
    global client_settlements_folder_path, transaction_validation_filename
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    # Aggregate all the PayU enabled clients. We will not verify the payments made by them.
    # Otherwise their transaction will get deleted for non-existence of orders when checked with our dashboard
    payu_exclusive_domains = []
    async with pool.acquire() as connection:
        q = "SELECT domain FROM eg_whitelabel_clients WHERE payu_exclusive=true;"
        results = await connection.fetch(q)
        for res in results:
            payu_exclusive_domains.append(res['domain'])

    # Aggeregate all CSV Data
    clients = glob.glob(client_settlements_folder_path+'/*')
    overall_data = OrderedDict()
    for client_path in clients:
        # Delete folders for "payu_exclusive_domains" if their crdentrials don't exist with us.
        # Hence they will get ignored
        client_domain_name = os.path.basename(client_path)
        if client_domain_name in payu_exclusive_domains and client_domain_name not in payu_exclusive_client_headers_data:
            print('\n @@ Ignoring PayU Exclusive Client:', client_domain_name)
            shutil.rmtree(client_path)
            continue
        # This will update the "client_path" folder from the cache generated from previous runs of the same program
        copyOldCacheFiles(client_path)
        # Start the process
        client_data_dict = OrderedDict()
        # Sort the CSV files in increasing order of month
        sorted_file_names = sorted(glob.glob(client_path+'/*.csv'), key=lambda x: int(os.path.basename(x).split('.')[0]))
        for csv_file in sorted_file_names:
            with open(csv_file, 'r') as f:
                reader = csv.reader(f)
                # DS associated with per transaction grouped by gateway
                payment_by_gateways = OrderedDict((
                    ('PayU', OrderedDict()),
                    ('PayTM', OrderedDict()),
                    ('Razorpay', OrderedDict()),
                    ('PayPal', OrderedDict()),
                    ('-', OrderedDict()))
                )
                for idx, row in enumerate(reader):
                    if idx == 0: continue       # First row in column name
                    if row and row[0]:          # This helps to prevent skipping the empty row & where total was printed
                        # The status is kept "None" in general. "False" would mean that we have explicitly verified that its not true. "True" means we have explicitly verified authenticity.
                        payment_by_gateways[row[4]][row[5]] = {'resp': None, 'status': None, 'amount': row[6]}
                client_data_dict[os.path.basename(csv_file)] = payment_by_gateways
        overall_data[os.path.basename(client_path)] = client_data_dict

    # Query the gateways for authenticity
    for client in overall_data.keys():
        print('@@ Client:', client)
        curr_transaction_validation_filename = "%s/%s/%s" % (client_settlements_folder_path, client, transaction_validation_filename)
        # Remove old transaction validation filename if present
        if os.path.exists(curr_transaction_validation_filename): os.remove(curr_transaction_validation_filename)
        # No new line add for 1st month (make the text file look pretty)
        first_month = True
        for month, data in overall_data[client].items():
            with open(curr_transaction_validation_filename, 'a') as f:
                f.write(('' if first_month else '\n\n') + month[4:])
                first_month = False
            print('    | Month:', month)
            # Evaluate the transactions
            for pg, transactions in data.items():
                if not transactions: continue
                if pg == 'PayU':
                    payu_exclusive_credentials = None
                    if client in payu_exclusive_domains:
                        payu_exclusive_credentials = payu_exclusive_client_headers_data.get(client)
                    verifyPayU(client, curr_transaction_validation_filename, month, transactions, payu_exclusive_credentials)
                elif pg == 'Razorpay':
                    verifyRazor(client, curr_transaction_validation_filename, month, transactions)
                elif pg == 'PayTM':
                    verifyPayTM(client, curr_transaction_validation_filename, month, transactions)
                elif pg == 'PayPal':
                    pass
                elif pg == '-':
                   pass
                else:
                    raise Exception

    # Delete the invalid client IDS
    delete_session_name = datetime.utcnow().replace(tzinfo=tz.gettz('UTC')).astimezone(tz=tz.gettz('Asia/Kolkata')).strftime("%Y_%m_%d-%H-%M-%S")
    for client in overall_data.keys():
        delete_session_abs_path = "%s/%s/del_session_%s.dat" % (client_settlements_folder_path, client, delete_session_name)
        # Accumulate insight (for final show) and ids to delete
        final_error_insight = OrderedDict()
        transaction_ids_to_delete = []
        for month, data in overall_data[client].items():
            for pg, transactions in data.items():
                for gtxnid, transaction_insight in transactions.items():
                    # For the unverified ones, status will remain as None. Hence check of equality by exact match.
                    if transaction_insight['status'] == False:
                        if pg not in final_error_insight:
                            final_error_insight[pg] = 0
                        final_error_insight[pg] += 1
                        transaction_ids_to_delete.append(gtxnid)
        # Delete and save for future refernce
        if final_error_insight:
            print('\n\nTotal invalid transactions for Client:', client)
            print(json.dumps(final_error_insight, indent=4))
            async with pool.acquire() as connection:
                async with connection.transaction():
                    if db_commit:
                        eg_hosttable_prefix = await connection.fetchval("SELECT ID FROM eg_whitelabel_clients WHERE domain=$1;", client)
                        q = '''
                            DELETE FROM eg_%s_user_id_package_map WHERE transaction_id IN (
                                SELECT ID FROM eg_%s_payment_transactions WHERE gateway_txnid = ANY($1::text[])
                            )''' % (eg_hosttable_prefix, eg_hosttable_prefix)
                        await connection.execute(q, transaction_ids_to_delete)
                        q = "DELETE FROM eg_%s_payment_transactions WHERE gateway_txnid = ANY($1::text[]) RETURNING *;" % eg_hosttable_prefix
                        delete_session_data = [dict(row) for row in await connection.fetch(q, transaction_ids_to_delete)]
                        with open(delete_session_abs_path, 'wb') as f:
                            pickle.dump(delete_session_data, f)
                    else:
                        print('@@ Enable DB Commit Flag for deletion of above Invalid Transactions @@')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))