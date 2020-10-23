
import os, json, re, math
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime, timezone

from collections import OrderedDict
import requests, time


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


async def downloadAllFreshdeskTicketsData():
    ''' Function to download all freshdesk tickets data '''
    FRESHDESK_URL = os.getenv('FRESHDESK_URL')
    FRESHDESK_API_KEY = os.getenv('FRESHDESK_API_KEY')

    filename_freshdesk_ticket_data = 'freshdesk_ticket.data'
    freshdesk_ticket_data = []

    if 0:
        # If caching file need to be re-used (this should never be used in production, and is meant to be used only during testing)
        if os.path.exists(filename_freshdesk_ticket_data):
            with open(filename_freshdesk_ticket_data, 'r') as f:
                freshdesk_ticket_data = json.loads(f.read())

    try:
        while True:
            curr_page = len(freshdesk_ticket_data)+1
            print('>> curr_page:', curr_page)
            # Freshdesk doesn't return tickets older than 30 days without the "updated_since" argument
            url = FRESHDESK_URL + "/api/v2/tickets?per_page=100&page=%s&updated_since=2015-08-17" % curr_page
            resp = requests.get(url, auth=(FRESHDESK_API_KEY, ''))
            data = resp.json()
            headers = OrderedDict(sorted(dict(resp.headers).items(), key=lambda x: x[0]))
            freshdesk_ticket_data.append({
                'page': curr_page,
                'data': data
            })

            # Sleep after 5 continuous request for a fair use of API
            if curr_page % 5 == 0:
                time.sleep(1)

            print('>> curr_page_tickets :', len(data))
            print('>> total tickets     :', sum(map(lambda page_node: len(page_node['data']), freshdesk_ticket_data)))
            # Print headers to show the request quota left, so that we can stop before it reaches a low value
            headers = OrderedDict(sorted(dict(resp.headers).items(), key=lambda x: x[0]))
            print(json.dumps(headers, indent=4), '\n\n')

            # When tickets count are less than 100 for a given page, it implies that we are on the last page
            if len(data) != 100:
                break

            # If api rate limit reach to the threashold value then sleep it for 1 hrs 5 min because after 1 hrs api quota will be updated
            # UPDATE: The key for ratelimit remaining has been changes by freshdesk
            if int(headers['X-Ratelimit-Remaining']) <= 700:
                time.sleep(3900)
    finally:
        with open(filename_freshdesk_ticket_data, 'w') as f:
            f.write(json.dumps(freshdesk_ticket_data))


async def updateFreshdeskTicketsInDatabase():
    '''
    This function has 3 major steps to update the content in freshdesk related tables.
    This approach of reading status of all tickets is followed because Freshdesk webhook auto-update is not available to us in current stage.

    The major steps are mentioned below:
        STEP 1: Remodel data in file "filename_freshdesk_ticket_data" and remove duplicate tickets
        STEP 2: Add the missing columns in freshdesk ticket DS
        STEP 3: Update DB tables: eg_freshdesk_ticket_types, eg_freshdesk_l5_question_error_types, eg_freshdesk_ticket_insight
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    ####################################################################################################################
    # STEP 1: Remodel data in file "filename_freshdesk_ticket_data" and remove duplicate tickets

    filename_freshdesk_ticket_data = 'freshdesk_ticket.data'
    if not os.path.exists(filename_freshdesk_ticket_data):
        print('@@ NO FRESHDESK DATA EXISTS FOR UPDATING @@')
        return

    with open(filename_freshdesk_ticket_data, 'r') as f:
        freshdesk_ticket_data = json.loads(f.read())

    # Remodel the freshdesk tickets datastructure to make it a single array of tickets
    all_freshdesk_tickets = []
    for curr_page_data in freshdesk_ticket_data:
        for ticket in curr_page_data['data']:
            all_freshdesk_tickets.append(ticket)
    print('\n>> Total freshdesk tickets     :', len(all_freshdesk_tickets))

    # Remove the duplicate tickets if present (this can happen when new tickets got created, making a previous page ticket bounce into the current one)
    del_indexes, seen_ticket_ids = [], set()
    invalid_ticket_count = 0
    for idx, ticket in enumerate(all_freshdesk_tickets):
        if isinstance(ticket, str):
            # Recently encountered an issue in the ticket data obtained from Freshdesk API.
            # I found that sometime it becomes a string with value 'description'. Originally its supposed to be a dictionary.
            # Due to lack of time, I am doing a quick-fix by skipping such scenarios as of now. Also just for case anything is seriously going wrong,
            # we have kept the a watcher for upper limit so that it raises an Exception when things go out of hand.
            invalid_ticket_count += 1
            # We also need to delete these tickets, because they are not dictionary and will create further errors going dowm
            del_indexes.append(idx)
        else:
            if ticket['id'] in seen_ticket_ids:
                del_indexes.append(idx)
            else:
                seen_ticket_ids.add(ticket['id'])
    print('>> Invalid_ticket_count:', invalid_ticket_count)
    if invalid_ticket_count > 5:
        raise Exception("Investigate more, as the number of invalid_ticket_count are more than allowed")

    print('>> Repeated freshdesk tickets  :', len(del_indexes))
    if len(del_indexes):
        for del_idx in reversed(del_indexes):
            del all_freshdesk_tickets[del_idx]
        print('   | Deleted repeating tickets')
        print('>> Total freshdesk tickets     :', len(all_freshdesk_tickets))
        print('>> Unique freshdesk tickets ids:', len(set(map(lambda ticket: ticket['id'], all_freshdesk_tickets))))
    ####################################################################################################################

    ####################################################################################################################
    # STEP 2: Add the missing columns in freshdesk ticket DS
    '''
    Add / Update below columns present in freshdesk tickets so that DB inserts can happen properly directly from tickets:
      • l5_id                   : Add this data attribute to each ticket
      • l5_question_error_type  : Add this data attribute to each ticket
      • l5_id_deleted           : Set its value using L5 validity check (related to setting l5_id)
      • type                    : Update the ticket "type" to be "L5 Data Issue", if it was raised for a L5.
                                  We are over-riding the default value because L5 tickets were created without setting their types (related to setting l5_id)
      • created_at              : Convert datetime string to be a python timezone aware timestamp
    '''

    def readFreshdeskTicketDate(ticket_time):
        return datetime.strptime(ticket_time, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)

    all_l5_ids = set()
    for ticket in all_freshdesk_tickets:
        ticket['created_at'] = readFreshdeskTicketDate(ticket['created_at'])
        re_search = re.search(r"(.*)?\(Test ID:- (\d+)", ticket['subject'])
        if re_search:
            ticket['l5_question_error_type'] = re_search.group(1)
            ticket['l5_id'] = int(re_search.group(2))
            ticket['type'] = "L5 Data Issue"
            all_l5_ids.add(ticket['l5_id'])
        else:
            ticket['l5_question_error_type'] = None
            ticket['l5_id'] = None
    print('\n>> Freshdesk tickets with test ids        :', sum(map(lambda ticket: ticket['l5_id'] is not None, all_freshdesk_tickets)))

    # L5 validity check
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_tests WHERE ID = ANY($1::int[]);"
        valid_l5_ids = await connection.fetch(q, all_l5_ids)
    valid_l5_ids = {_['id'] for _ in valid_l5_ids}
    for ticket in all_freshdesk_tickets:
        if ticket['l5_id'] is not None:
            # Control coming here will signify that the L5 id was deleted
            if ticket['l5_id'] not in valid_l5_ids:
                ticket['l5_id'] = None                      # If this is not set None, then Foreign key check will fail
                ticket['l5_id_deleted'] = True
            else:
                ticket['l5_id_deleted'] = False
        else:
            # "None" value will signify that this ticket was not for a L5, hence has nothing to do with its deletion
            ticket['l5_id_deleted'] = None

    print('>> Freshdesk tickets with invalid test ids:', sum(map(lambda ticket: ticket['l5_id_deleted'] == True, all_freshdesk_tickets)))
    print('>> Freshdesk tickets with valid test ids  :', sum(map(lambda ticket: ticket['l5_id'] is not None, all_freshdesk_tickets)))
    ####################################################################################################################

    ####################################################################################################################
    # STEP 3: Update DB tables: eg_freshdesk_ticket_types, eg_freshdesk_l5_question_error_types, eg_freshdesk_ticket_insight

    # Insert / Update DB table: "eg_freshdesk_ticket_types"
    all_ticket_types, ticket_type_id_map = list(set(map(lambda ticket: ticket['type'], all_freshdesk_tickets))), dict()
    all_ticket_types.sort(key=lambda  x: '' if x is None else x)                # Sorting the data to make it look good
    async with pool.acquire() as connection:
        # Form mapping based on existing "ticket_type" ("ticket_type IS NULL" check in below query is important to pick up existing "NULL" value and map it's ID into "ticket_type_id_map". Because "None" in "ANY", will not get us "NULL" record. Otherwise lots of repeated "NULL" records will get created in table.)
        q = "SELECT ID, ticket_type FROM eg_freshdesk_ticket_types WHERE ticket_type = ANY($1::TEXT[]) OR ticket_type IS NULL;"
        available_ticket_types = await connection.fetch(q, all_ticket_types)
        ticket_type_id_map = {row['ticket_type']:row['id'] for row in available_ticket_types}
        print('>> Newly created ticket_types             :', len(all_ticket_types) - len(available_ticket_types))

        # Add newly found tickets which didn't exist
        async with connection.transaction():
            for ticket_type in all_ticket_types:
                if ticket_type not in ticket_type_id_map:
                    q = "INSERT INTO eg_freshdesk_ticket_types(ticket_type) VALUES($1) RETURNING ID;"
                    type_id = await connection.fetchval(q, ticket_type)
                    ticket_type_id_map[ticket_type] = type_id

    # Insert / Update DB table: "eg_freshdesk_l5_question_error_types"
    all_question_error_types, l5_question_error_type_id_map = list(set(map(lambda ticket: ticket['l5_question_error_type'], all_freshdesk_tickets))), dict()
    all_question_error_types = list(filter(None, all_question_error_types))     # We filter None values because not all questions are L5 based. So instead of having a NULL sitting in table, we prefer to remove it. This also saves space because instead of getting NULL refernces saved in table "eg_freshdesk_ticket_insight", NULL get stored directly.
    all_question_error_types.sort(key=lambda  x: '' if x is None else x)        # Sorting the data to make it look good
    async with pool.acquire() as connection:
        # Form mapping based on existing "l5_question_error_type"
        q = "SELECT ID, question_error_type FROM eg_freshdesk_l5_question_error_types WHERE question_error_type = ANY($1::TEXT[]);"
        available_question_error_types = await connection.fetch(q, all_question_error_types)
        l5_question_error_type_id_map = {row['question_error_type']:row['id'] for row in available_question_error_types}
        print('>> Newly created question_error_types     :', len(all_question_error_types) - len(available_question_error_types))

        async with connection.transaction():
            for error_type in all_question_error_types:
                if error_type not in l5_question_error_type_id_map:
                    q = "INSERT INTO eg_freshdesk_l5_question_error_types(question_error_type) VALUES($1) RETURNING ID;"
                    type_id = await connection.fetchval(q, error_type)
                    l5_question_error_type_id_map[error_type] = type_id

    # Prepare DB executemany query for updating freshdesk tickets in database
    db_executemany_data, current_update_time = [], datetime.utcnow().replace(tzinfo=timezone.utc)
    update_columns_order = ['freshdesk_ticket_id', 'freshdesk_ticket_type_id', 'l5_id', 'l5_id_deleted', 'l5_question_error_type_id', 'freshdesk_ticket_source', 'freshdesk_ticket_status', 'date_created', 'last_update_date']

    for ticket in all_freshdesk_tickets:
        # Below array order should exactly match the order in "update_columns_order"
        db_executemany_data.append([
            ticket['id'],
            ticket_type_id_map[ticket['type']],                                         # NOTE: Here we directly address, because even "None" values are accounted for in table "eg_freshdesk_ticket_types"
            ticket['l5_id'],
            ticket['l5_id_deleted'],
            l5_question_error_type_id_map.get(ticket['l5_question_error_type']),        # NOTE: Here we use "get" because "None" is not stored in table "eg_freshdesk_l5_question_error_types" because not all tickets are raised for questions
            ticket['source'],
            ticket['status'],
            ticket['created_at'],
            current_update_time
        ])

    # Prepare query parts based on "update_columns_order"
    insert_q_part = ["$%s" % (idx+1) for idx in range(len(update_columns_order))]
    update_q_part = ["%s=$%s" % (attr, idx+1) for idx, attr in enumerate(update_columns_order)]

    # Insert / Update DB table: "eg_freshdesk_ticket_insight" (do in batches as it can be large)
    print('\n>> Updating freshdesk tickets in database')
    print('   | Progress: 0', end='\r')
    batch_size = 500
    for idx_batch, idx_ticket_start in enumerate(range(0, len(db_executemany_data), batch_size)):
        curr_batch_tickets = db_executemany_data[idx_ticket_start : idx_ticket_start + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_freshdesk_ticket_insight(%s) VALUES(%s)
                    ON CONFLICT(freshdesk_ticket_id)
                    DO UPDATE SET %s;
                    ''' % (', '.join(update_columns_order), ', '.join(insert_q_part), ', '.join(update_q_part))
                await connection.executemany(q, curr_batch_tickets)
        print('   | Progress:', round((idx_batch+1)*100/math.ceil(len(db_executemany_data)/batch_size), 2), end='\r')

    ####################################################################################################################
    # Update "eg_analytics_freshdesk_ticket_insight"

    async with pool.acquire() as connection:
        q = "SELECT freshdesk_ticket_id, freshdesk_ticket_status::INTEGER FROM eg_freshdesk_ticket_insight ORDER BY freshdesk_ticket_id;"
        res = await connection.fetch(q)

    current_update_time = datetime.utcnow().replace(tzinfo=timezone.utc)
    freshdesk_ticket_status_ds = dict()
    for data in res:
        if data['freshdesk_ticket_id'] not in freshdesk_ticket_status_ds:
            # store count of each ticket status status [open, pending, resolved, closed]
            freshdesk_ticket_status_ds[data['freshdesk_ticket_id']] = [0, 0, 0, 0]

        ticket_status_idx = 0
        if data['freshdesk_ticket_status'] == 2:
            ticket_status_idx = 0
        elif data['freshdesk_ticket_status'] == 3:
            ticket_status_idx = 1
        elif data['freshdesk_ticket_status'] == 4:
            ticket_status_idx = 2
        elif data['freshdesk_ticket_status'] == 5:
            ticket_status_idx = 3

        freshdesk_ticket_status_ds[data['freshdesk_ticket_id']][ticket_status_idx] = 1

    db_executemany_data = [[ticket_id, data[0], data[1], data[2], data[3], current_update_time] for ticket_id, data in freshdesk_ticket_status_ds.items()]

    # Insert DB table: "eg_analytics_freshdesk_ticket_status" (do in batches as it can be large)
    print('\n>> Updating freshdesk tickets status in "eg_analytics_freshdesk_ticket_status"')
    print('   | Progress: 0', end='\r')
    batch_size = 500
    for idx_batch, idx_ticket_start in enumerate(range(0, len(db_executemany_data), batch_size)):
        curr_batch_tickets = db_executemany_data[idx_ticket_start : idx_ticket_start + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_analytics_freshdesk_ticket_status (freshdesk_ticket_id, open, pending, resolved, closed, last_update_date)
                    VALUES($1, $2, $3, $4, $5, $6);
                    '''
                await connection.executemany(q, curr_batch_tickets)
        print('   | Progress:', round((idx_batch+1)*100/math.ceil(len(db_executemany_data)/batch_size), 2), end='\r')


    ####################################################################################################################


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 1:
        loop.run_until_complete(downloadAllFreshdeskTicketsData())
    if 1:
        loop.run_until_complete(updateFreshdeskTicketsInDatabase())