'''
This Utility has 2 tasks:
    1. Send invoice for book orders to REPRO (which are not yet sent), we needed to move this functionality to different script because repro needs
        a buffer of 20 mins betwwen API calls saveOrder and saveOrderDocuments.
    2. Update order_status_book column in eg_1_payment_transactions as per status recieved from REPRO.
'''

from dotenv import load_dotenv
from os import getenv, remove
from os.path import dirname, join
import asyncpg, asyncio, aiohttp
import base64, re
from tornado.web import escape
from datetime import datetime, timedelta
from dateutil import tz
from uuid import uuid4
from fpdf import FPDF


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

# For Cron Log
CRON_START_DATE = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

# For Repro API
REPRO_API_URL = 'https://works.reproindialtd.com/api'
VENDOR_ID_REPRO = 'V1100819'
PARTNER_ID_REPRO = '-477-00'
REPRO_ORDER_LOCATION = 'POD.DROPSHIP.1100140121'
SHIPPED_STATUS_CODE = 4

def generatePdfInvoice(order_data, pdf_file_path):
    '''
    This function generates pdf file from given order_data and stores it in TEMP_DUMP_FOLDER path so that it can be read by other functions.
    '''
    # Extract Data from passed data.
    book_name = order_data['book_title']
    book_price = str(order_data['curr_price'])
    order_date = order_data['date_created'].strftime("%d/%m/%y")
    extra_order_data = escape.json_decode(order_data['extra_order_data'])
    buyer_data = extra_order_data['shipping_info']

    # Create class with FPDF as base class and define header and footer for page.
    class PDF(FPDF):
        def header(self):
            self.set_font('Times', 'B', 16.0)
            self.image(name = '../../static/images/edugorilla_logo.png', type="PNG")
            self.cell(0, 0, 'Order Summary', align = 'R')
            self.ln(0.8)
        def footer(self):
            # Go to 1.5 cm from bottom
            self.set_y(-6)
            # Select Arial italic 9
            self.set_font('Arial', 'I', 9)
            # Print centered page number
            self.cell(0, 10, 'This is a computer generated invoice no signature required.', 0, 0, 'C')

    # Create instance of FPDF class
    # Letter size paper, use inches as unit of measure
    pdf = PDF(orientation = 'L', format = 'A4', unit = 'in')
    # Add new page. Without this you cannot create the document.
    pdf.add_page()
    # Effective page width, or just epw
    epw = pdf.w - 2 * pdf.l_margin
    # Set font size and style
    pdf.add_font('gargi', '', '../../static/fonts/gargi.ttf', uni=True) 
    pdf.set_font('gargi', '', 16)

    order_details = ['Order Placed: %s' % order_date, 'Order No. : %s' % order_data['txnid'], 'Order Total: %s' % book_price]

    item_details = [
        ['Items Ordered', 'Price'],
        [book_name, book_price]
    ]

    shipping_details = ['Delivery Address', buyer_data['name'], buyer_data['address'], buyer_data['landmark'], '%s, %s %s' % (buyer_data['city'], buyer_data['state'], buyer_data['pincode'])]

    for detail in order_details:
        pdf.cell(epw, 0.0, detail, align = 'L')
        pdf.ln(0.2)

    pdf.ln(0.5)

    for item in item_details:
        pdf.cell(epw/2, 0.0, item[0], align = 'L')
        pdf.cell(epw/2, 0.0, item[1], align = 'R')
        pdf.ln(0.2)

    pdf.ln(0.5)
    for detail in shipping_details:
        pdf.cell(epw, 0.0, detail, align = 'L')
        pdf.ln(0.2)

    pdf.output(pdf_file_path ,'F')
    print(">> Generated invoice for order: %s" % order_data['txnid'])


async def updateOrderInvoice(pool, update_invoice_order_ids, REPRO_API_TOKEN):
    '''
    This function serves 2 purpose.
    1: It prepares and sends invoice for orders to REPRO.
    2: If the invoice was successfully uploaded it changes order status to 1.
    '''
    invoice_updated_order_ids_data = list()
    # Get data which will be used to generate Invoice for each order.
    async with pool.acquire() as connection:
        q = '''
            SELECT EPT.txnid, EPT.extra_order_data, EBD.book_title, EBD.curr_price, EPT.date_created, EPT.order_status_book_history
            FROM eg_1_payment_transactions AS EPT
            INNER JOIN eg_book_details AS EBD ON EBD.ID = EPT.book_id
            WHERE EPT.txnid = ANY($1::TEXT[]);
            '''
        db_result_update_invoice_order_data = await connection.fetch(q, update_invoice_order_ids)

    for order_data in db_result_update_invoice_order_data:
        # Get PDF file name and path to be used later.
        pdf_name = uuid4().hex[:10]
        pdf_file_path = "../../%s/%s.pdf" % (getenv('TEMP_DUMP_FOLDER'), pdf_name)

        generatePdfInvoice(order_data, pdf_file_path)

        with open(pdf_file_path, 'rb') as invoice:
            invoice_base64_encoded = base64.b64encode(invoice.read())

        # As we don't need the pdf file now we can delete it.
        remove(pdf_file_path)

        repro_save_invoice_url = "%s/reproSeller/v1/saveOrderDocuments" % REPRO_API_URL
        req_headers = {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer %s' % REPRO_API_TOKEN
        }
        # Create request body data.
        req_data = [{
            "orderNo": "%s%s" % (order_data['txnid'], PARTNER_ID_REPRO),
            "docType": "invoice",
            "data": invoice_base64_encoded.decode("utf-8")
        }]
        print(">> Calling REPRO API to save invoice for txnid %s" % order_data['txnid'])
        async with aiohttp.ClientSession() as session:
            res = await session.post(repro_save_invoice_url, headers = req_headers, data = escape.json_encode(req_data))
            if res.status == 200:
                res_data = await res.json()
                if res_data['status'] and res_data['data']:
                    order_status_book_history = escape.json_decode(order_data['order_status_book_history'])
                    order_status_book_history[1] = datetime.now(tz.gettz('UTC')).strftime("%Y-%m-%d %H:%M:%S")
                    # Append to list invoice_updated_order_ids_data
                    invoice_updated_order_ids_data.append([escape.json_encode(order_status_book_history), order_data['txnid']])
                else:
                    print("   |_ Invoice not generated for txnid %s" % order_data['txnid'])
            else:
                print("   |_ Invoice not generated for txnid %s" % order_data['txnid'])
                    

    if invoice_updated_order_ids_data:
        # Update status in database for the orders whose invoice was saved successfully at REPRO end.
        async with pool.acquire() as connection:
            async with connection.transaction():
                # We are updating order_status_book to one as one indicates that the order is created and invoice is updated at REPRO end.
                q = "UPDATE eg_1_payment_transactions SET order_status_book = 1, order_status_book_history = $1 WHERE txnid = $2;"
                await connection.executemany(q, invoice_updated_order_ids_data)
                print(">> Updated status in database for successful invoice uploaded orders!")


async def updateOrderStatus(pool, get_status_order_ids, REPRO_API_TOKEN):
    '''
    This function serves two purpose.
    1: Gets orders status from REPRO getOrderStatus API. If the status is changed then update it in the database.
    2: If the status of an order is changed to shipped, then call updateShipmentDetails() function which will get shipping details fro repro and update it in database.
    '''
    # order_status_eg_repro_mapping stores the mapping for order status which represent same things. key is order status for EG and its value is the corresponding order status or REPRO.
    order_status_eg_repro_mapping = {
        1: 2,                      # Order confirmed to repro and updated invoice. Although repro will give status "2" even without uploading invoice but we are not passing any order to this funciton whose invoice is not yet updated.
        2: 7,                      # Book is printed
        3: 10                      # Pick complete.
    }
    order_status_repro_eg_mapping  = {
        7 : 2,                     # Book Printed.
        10 : 3,                    # Pick complete.
    }
    repro_get_order_status_url = "%s/reproSeller/v1/getOrderStatus" % REPRO_API_URL
    req_headers = {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer %s' % REPRO_API_TOKEN
    }
    update_order_status_list, get_order_shipment_details_list = list(), list()
    update_order_status_dict = dict()
    for order_data in get_status_order_ids:
        # Create request body data.
        req_data = {
            "orderNo": "%s%s" % (order_data[0], PARTNER_ID_REPRO),                # We saved the orderId at 0 index in main function.
            "offset": 0,
            "limit": 1
        }
        print(">> Calling REPRO API to get order status of Order %s" % order_data[0])
        res_data = dict()
        async with aiohttp.ClientSession() as session:
            res = await session.post(repro_get_order_status_url, headers = req_headers, data = escape.json_encode(req_data))
            if res.status == 200:
                res_data = await res.json()
        if 'status' in res_data and res_data['status']:
            if len(res_data['data']['orders']):
                new_order_status = res_data['data']['orders'][0]['status']
                if new_order_status == order_status_eg_repro_mapping[order_data[1]]:         # We are checking if the status is changed or not.
                    continue
                if new_order_status == 13:
                    get_order_shipment_details_list.append(order_data[0])
                else:
                    update_order_status_dict[order_data[0]] = order_status_repro_eg_mapping[new_order_status]

    if update_order_status_dict:
        async with pool.acquire() as connection:
            # Get extra_order_data column of orders in update_order_status_dict to update shipby date in column
            # We get a list of txnid from keys of update_order_status_dict
            q = "SELECT txnid, order_status_book_history FROM eg_1_payment_transactions WHERE txnid = ANY($1::TEXT[]);"
            db_result_update_order_status_data = await connection.fetch(q, list(update_order_status_dict.keys()))

        # Now we update the update_order_status_list data for each order
        for order_data in db_result_update_order_status_data:
            order_status_book_history = escape.json_decode(order_data['order_status_book_history'])

            # Update current datetime to new_order_status key
            order_status_book_history[update_order_status_dict[order_data['txnid']]] = datetime.now(tz.gettz('UTC')).strftime("%Y-%m-%d %H:%M:%S")

            '''
            Append the data in update_order_status_list in below mentioned structure
            [new_order_status, order_status_book_history, txnid]
            '''
            update_order_status_list.append([update_order_status_dict[order_data['txnid']], escape.json_encode(order_status_book_history), order_data['txnid']])

    if update_order_status_list:
        async with pool.acquire() as connection:
            async with connection.transaction():
                # Update database
                q = "UPDATE eg_1_payment_transactions SET order_status_book = $1, order_status_book_history = $2 WHERE txnid = $3;"
                await connection.executemany(q, update_order_status_list)
                print(">> Updated order status in database for printed books!")

    if get_order_shipment_details_list:
        # below function gets shipment details from REPRO for passed order no list.
        await updateShipmentDetails(pool, get_order_shipment_details_list, REPRO_API_TOKEN)


async def updateShipmentDetails(pool, get_order_shipment_details_list, REPRO_API_TOKEN):
    '''
    This function calls getShipmentDetails API endpoint of REPRO to get shipment details for orders and update recieved details in database extra_order_data column.
    It also updates order_status_book column as per response recieved from API.
    '''
    repro_get_shipment_details_url = "%s/reproSeller/v1/getShipmentDetails" % REPRO_API_URL
    req_headers = {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer %s' % REPRO_API_TOKEN
    }
    shipment_update_data = dict()
    for txnid in get_order_shipment_details_list:
        req_data = {
            "orderNo": "%s%s" % (txnid, PARTNER_ID_REPRO),
            "offset": 0,
            "limit": 1
        }
        print("Calling REPRO API to get shipment details for txnid %s" % txnid)
        res_data = dict()
        async with aiohttp.ClientSession() as session:
            res = await session.post(repro_get_shipment_details_url, headers = req_headers, data = escape.json_encode(req_data))
            if res.status == 200:
                res_data = await res.json()
        if res_data.get('status'):
            if res_data['data']['shipmentList']:
                book_order_info = {
                    'awb': res_data['data']['shipmentList'][0]['items'][0]['awbNumber'],
                    'transporter_name': res_data['data']['shipmentList'][0]['items'][0]['transporter']
                }
                # We store the book_order_info in a dictionary with order_no (txnid) as key, so we can update it to database easily.
                shipment_update_data[txnid] = book_order_info

    if shipment_update_data:
        shipment_update_data_list = list()
        async with pool.acquire() as connection:
            # Get data of the orders whose shipment details have been recieved from REPRO.
            # We get a list of order_no (txnid) from keys of the dic shipment_update_data.
            q = "SELECT txnid, extra_order_data, order_status_book_history FROM eg_1_payment_transactions WHERE txnid = ANY($1::TEXT[]);"
            db_result_shipment_update_order_data = await connection.fetch(q, list(shipment_update_data.keys()))

        # Now we update the shipment_update_data dictionary's data to the orders data fetched from database.
        for order_data in db_result_shipment_update_order_data:
            extra_order_data = escape.json_decode(order_data['extra_order_data'])
            extra_order_data['book_order_info'] = shipment_update_data[order_data['txnid']]

            order_status_book_history = escape.json_decode(order_data['order_status_book_history'])
            order_status_book_history[SHIPPED_STATUS_CODE] = datetime.now(tz.gettz('UTC')).strftime("%Y-%m-%d %H:%M:%S")

            '''
            Append the updated data to shipment_update_data_list which will be used to update the database.
            We append SHIPPED_STATUS_CODE in list which will be used to update the status of the order.
            '''
            shipment_update_data_list.append([escape.json_encode(extra_order_data), SHIPPED_STATUS_CODE, escape.json_encode(order_status_book_history), order_data['txnid']])

        async with pool.acquire() as connection:
            async with connection.transaction():
                # Update database
                q = "UPDATE eg_1_payment_transactions SET extra_order_data = $1, order_status_book = $2, order_status_book_history = $3 WHERE txnid = $4;"
                await connection.executemany(q, shipment_update_data_list)
                print(">> Updated shipment details for orders in database.")


async def createOrders(pool, create_order_ids, REPRO_API_TOKEN):
    '''
    This function creates new orders at REPRO end.
    '''
    order_created_ids_data = list()

    # Get required details to create an order through Repro API.
    async with pool.acquire() as connection:
        q = '''
            SELECT PT.gateway_type, PT.txnid, PT.date_created, PT.extra_order_data, EBD.isbn, EBD.curr_price::TEXT
            FROM eg_1_payment_transactions AS PT
            INNER JOIN eg_book_details AS EBD ON EBD.ID = PT.book_id
            WHERE PT.txnid = ANY($1::TEXT[]);
            '''
        db_result_create_order_data = await connection.fetch(q, create_order_ids)
    for order_data in db_result_create_order_data:
        # Get data in required structure
        extra_order_data = escape.json_decode(order_data['extra_order_data'])
        # Here we skipp the order when shipping_info is not available. It'll happen when any user order the books from the campaign page.
        if 'shipping_info' not in extra_order_data:
            continue
        if len(extra_order_data['shipping_info'].keys()) == 0:
            continue
        shipment_data = extra_order_data['shipping_info']
        # Convert order date into required format.
        order_date = order_data['date_created'].astimezone(tz.gettz('Asia/Kolkata'))
        ship_by_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC')).astimezone(tz.gettz('Asia/Kolkata')) + timedelta(2)    # adding two days in current date for shipping date.
        order_url = "%s/reproSeller/v1/savePODOrders" % REPRO_API_URL
        req_headers = {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer %s' % REPRO_API_TOKEN
        }
        # Create request body data.
        req_data = {
            "orderList": [{
                    "shippingMode":"0",                      # shippingMode 0, stands for surface delivery and shippingMode 1, stands for air delivery
                    "businessUnit":"POD",                    # POD stands for Print On Demand
                    "order_location": REPRO_ORDER_LOCATION,
                    "awbNo": "",
                    "uniqueKey": "%s%s" % (order_data['txnid'], PARTNER_ID_REPRO),
                    "order_no": "%s%s" % (order_data['txnid'], PARTNER_ID_REPRO),
                    "order_type": "Prepaid",
                    "payment_type": "NCOD",
                    "status": "Confirmed",
                    "hold_status": "no",
                    "address_verified": "yes",
                    "payment_verified": "yes",
                    "order_date": order_date.strftime("%d/%m/%Y %H:%M:%S"),
                    "shipby_date": ship_by_date.strftime("%d/%m/%Y %H:%M:%S"),
                    "order_amount": str(extra_order_data['packages_price']['book']),
                    "order_currency": "INR",
                    "conversion_rate": "0.00",
                    "is_replacement": "no",
                    "original_orderno": "",
                    "customer_name": shipment_data['name'],
                    "ship_address1": shipment_data['address'],
                    "ship_address2": shipment_data['landmark'],
                    "ship_city": shipment_data['city'],
                    "ship_state": shipment_data['state'],
                    "ship_country": "India",
                    "ship_pincode": shipment_data['pincode'],
                    "ship_phone1": shipment_data['phone'],
                    "ship_phone2": shipment_data['alternate_phone'],
                    "ship_email1": shipment_data['email'],
                    "ship_email2": "",
                    "bill_name": shipment_data['name'],
                    "bill_address1": shipment_data['address'],
                    "bill_address2": shipment_data['landmark'],
                    "bill_city": shipment_data['city'],
                    "bill_state": shipment_data['state'],
                    "bill_country": "India",
                    "bill_pincode": shipment_data['pincode'],
                    "bill_phone1": shipment_data['phone'],
                    "bill_phone2": shipment_data['alternate_phone'],
                    "bill_email1": shipment_data['email'],
                    "bill_email2": "",
                    "order_remarks": "",
                    "shipping_charges": "",
                    "other_charge1": "",
                    "other_charge2": "",
                    "store_credit": "",
                    "other_discount": "",
                    "discount_code": "",
                    "cancel_remark": "",
                    "is_giftwrap": "",
                    "giftwrap_msg": "",
                    "delivery_slot": "",
                    "udf1": "",
                    "udf2": "",
                    "udf3": "",
                    "udf4": "",
                    "udf5": "",
                    "custTinNo": "",
                    "pickAfterDate": "",
                    "items": [{
                            "lineno": "1",
                            "isbn": order_data['isbn'],
                            "order_qty": "1",
                            "cancelled_qty": "",
                            "unit_price": str(extra_order_data['packages_price']['book']),
                            "bundle_sku": "",
                            "bundle_price": "",
                            "bundle_qty": "",
                            "mrp": order_data['curr_price'],
                            "discount_amt": "",
                            "gift_voucher_amt": "",
                            "shipping_charges": "",
                            "other_charge1": "",
                            "transporter": "",
                            "store_credit": "",
                            "is_giftcard": "No",
                            "vendor": VENDOR_ID_REPRO,
                            "mode": "",
                            "tax_inclusive": "",
                            "tax_percentage": "",
                            "udf1": "",
                            "udf2": "",
                            "udf3": "",
                            "udf4": "",
                            "udf5": ""
                        }]
                }]
            }
        print(">> Calling REPRO API to Create Order for txnid %s" % order_data['txnid'])
        res_content = ''
        async with aiohttp.ClientSession() as session:
            res = await session.post(order_url, headers = req_headers, data = escape.json_encode(req_data))
            if res.status == 200:
                res_content = await res.text()
        if res_content:
            res_data = escape.json_decode(res_content)
            if not res_data['status']:
                print("   |_ Order not created for txnid %s" % order_data['txnid'])
                print(res_data['message'])
                continue
            if res_data['data']['orders'][0]['status']:
                # Set status as zero and update current time
                # We can directly update order_status_book_history as this is the first time it is getting updated.
                order_status_book_history = {
                    0: datetime.now(tz.gettz('UTC')).strftime("%Y-%m-%d %H:%M:%S"),
                    'ship_by_date': ship_by_date.astimezone(tz.gettz('UTC')).strftime("%Y-%m-%d %H:%M:%S")
                }
                order_created_ids_data.append([escape.json_encode(order_status_book_history), order_data['txnid']])
            else:
                print("   |_ Order not created for txnid %s" % order_data['txnid'])
        else:
            print("   |_ Order not created for txnid %s" % order_data['txnid'])

    if order_created_ids_data:
        # Update status in database for successfully created orders at REPRO end.
        async with pool.acquire() as connection:
            async with connection.transaction():
                # We are updating order_status_book to zero as zero indicates that the order is created REPRO end.
                # Also we need to update order_status_book_history column
                q = '''
                    UPDATE eg_1_payment_transactions
                    SET order_status_book = 0, order_status_book_history = $1
                    WHERE txnid = $2;
                    '''
                await connection.executemany(q, order_created_ids_data)
                print(">> Updated status in database for successful created orders!")


async def getOrders(pool):
    '''
    This function gets orders from data base.
    '''
    order_status_pending_codes = [0, 1, 2, 3]        # OR null for order not yet updated to REPRO
    async with pool.acquire() as connection:
        q = '''
            SELECT txnid, order_status_book
            FROM eg_1_payment_transactions
            WHERE book_id is NOT NULL AND (order_status_book = ANY($1::int[]) OR order_status_book IS NULL);
            '''
        db_result_all_orders = await connection.fetch(q, order_status_pending_codes)
        print(">> Order List Extracted!")

    update_invoice_order_ids, get_status_order_ids, create_order_ids = list(), list(), list()
    for order_data in db_result_all_orders:
        if order_data['order_status_book'] is None:
            create_order_ids.append(order_data['txnid'])
        elif order_data['order_status_book'] == 0:           # zero in order_status_book indicates that we still need to update invoice for this order to REPRO
            update_invoice_order_ids.append(order_data['txnid'])
        else:
            # We are appending ID as well as status of the order so that we can check if the status has changed.
            get_status_order_ids.append([order_data['txnid'], order_data['order_status_book']])

    # Return the accumulated order ids lists so that they can be passed to other functions.
    return update_invoice_order_ids, get_status_order_ids, create_order_ids


async def main():
    '''
    book_order_status can have following possible values:
        null: For any transaction if book_id is not null and order_status_book is null. It indicates that we have recieved the order for book.
        0:    Order Updated to REPRO. This status indicates that we have successfully created order at REPRO end.
        1:    Updated Order's invoice.
        2:    Printed. This value indicates that we have recieved Printed status for book from REPRO.
        3:    Pick complete. Transporter has picked the book from REPRO.
        4:    Shipped. This value indicates that the book has been shipped from repro and we'll find the awb no and transporter details in extra_order_data column.
        5:    Delivered. This value indicates that book has been delivered.
        6:    Rejected. Order has been rejected from REPRO.

    REPRO ORDER STATUS CODES:
        2:  Confirmed (Order recieved at their end.)
        5:  Rejected (Order has been rejected from REPRO.)
        7:  Allocated (Book is printed.)
        10: Pick Complete (Transported has picked book from REPRO.)
        13: Shipped complete (Book is shipped.)

    In this function:
        1. We'll get the book orders from eg_1_payment_transactions using function getOrders() whose status is in [0, 1, 2, 3]
        2. For orders with status null, well, we'll use function createOrders() to generate orders.'
        2. For orders with status zero, we'll use function updateOrderInvoice() to create and send Invoice to REPRO.
        3. For orders with status one or two or three. we'll call updateOrderStatus() function to get the status from REPRO.
    '''

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'repro_api_token' AND origin_wl_id = 1;"
        REPRO_API_TOKEN = await connection.fetchval(q)

    # Call function to get orders list which will be further passed to other functions
    update_invoice_order_ids, get_status_order_ids, create_order_ids = await getOrders(pool)

    # Send order to REPRO for new orders recieved
    await createOrders(pool, create_order_ids, REPRO_API_TOKEN)

    # Call function to update order invoice.
    await updateOrderInvoice(pool, update_invoice_order_ids, REPRO_API_TOKEN)

    # Call function to get order status.
    await updateOrderStatus(pool, get_status_order_ids, REPRO_API_TOKEN)

    # Update eg_cron_services_log Table
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_cron_services WHERE script_name = $1;"
            CRON_ID = await connection.fetchval(q, 'autoUpdateInvoiceToReproAPIAndUpdateOrderStatus.py')

            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, CRON_START_DATE)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())