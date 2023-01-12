from hashlib import sha256
import os, csv, re, json
from datetime import datetime
from dateutil import tz
from uuid import uuid4
from dotenv import load_dotenv
import asyncpg, asyncio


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


USERS_CSV_FILE = "Akash global students data.csv"
SANITIZED_CSV_FILE = "sharp_global_sanitized_file.csv"


def hashPassword(x):
    '''
    Converts password string to a hash string.
    '''
    return sha256(x.encode()).hexdigest()[:32]


async def main():
    global SANITIZED_CSV_FILE

    def getL2IDFromURL(url):
        return int(re.search(r'/tests/(\d+)/[0-9a-zA-Z-]+', url).group(1))

    def getKnownClassesMapping(class_url):
        class_wise_mapping = {
            'https://testseries.edugorilla.com/tests/387/cbse-class-ix': [
                'https://testseries.edugorilla.com/tests/409/nco-national-cyber-olympiad',
                'https://testseries.edugorilla.com/tests/2163/ieo-class-ix',
                'https://testseries.edugorilla.com/tests/1140/class-v-x'
            ],
            'https://testseries.edugorilla.com/tests/388/cbse-class-viii': [
                'https://testseries.edugorilla.com/tests/47/act',
                'https://testseries.edugorilla.com/tests/409/nco-national-cyber-olympiad',
                'https://testseries.edugorilla.com/tests/1140/class-v-x'
            ],
            'https://testseries.edugorilla.com/tests/389/cbse-class-vii': [
                'https://testseries.edugorilla.com/tests/409/nco-national-cyber-olympiad',
                'https://testseries.edugorilla.com/tests/47/act',
                'https://testseries.edugorilla.com/tests/1140/class-v-x'
            ],
            'https://testseries.edugorilla.com/tests/390/cbse-class-vi': [
                'https://testseries.edugorilla.com/tests/409/nco-national-cyber-olympiad'
                'https://testseries.edugorilla.com/tests/1140/class-v-x',
                'https://testseries.edugorilla.com/tests/47/act',
                'https://testseries.edugorilla.com/tests/411/homi-bhabha-balvaidnyanik-spardha-hbbvs'
            ],
            'https://testseries.edugorilla.com/tests/391/cbse-class-v': [
                'https://testseries.edugorilla.com/tests/409/nco-national-cyber-olympiad',
                'https://testseries.edugorilla.com/tests/1140/class-v-x',
                'https://testseries.edugorilla.com/tests/428/class-v'
            ],
            'https://testseries.edugorilla.com/tests/392/cbse-class-iv': [
                'https://testseries.edugorilla.com/tests/409/nco-national-cyber-olympiad'
                'https://testseries.edugorilla.com/tests/427/class-iv'
            ],
            'https://testseries.edugorilla.com/tests/393/cbse-class-iii': [
                'https://testseries.edugorilla.com/tests/409/nco-national-cyber-olympiad',
                'https://testseries.edugorilla.com/tests/426/class-iii'
            ],
            'https://testseries.edugorilla.com/tests/2188/cbse-class-i': [
                'https://testseries.edugorilla.com/tests/409/nco-national-cyber-olympiad'
            ],
            'https://testseries.edugorilla.com/tests/2189/cbse-class-ii': [
                'https://testseries.edugorilla.com/tests/409/nco-national-cyber-olympiad'
            ],
            'https://testseries.edugorilla.com/tests/2248/cbse-ukg': [],
            'https://testseries.edugorilla.com/tests/2264/cbse-lkg': [],
            'https://testseries.edugorilla.com/tests/2265/cbse-play-group': []
        }

        extra_l2s_applicable_on_all_classes = [
            'https://testseries.edugorilla.com/tests/2246/dance-academy',
            'https://testseries.edugorilla.com/tests/2244/casio-piano',
            'https://testseries.edugorilla.com/tests/1508/painting',
            'https://testseries.edugorilla.com/tests/2213/art',
            'https://testseries.edugorilla.com/tests/2230/yoga-sessions',
            'https://testseries.edugorilla.com/tests/1626/spoken-english-absolute-beginners',
            'https://testseries.edugorilla.com/tests/2229/handwriting-improvement',
            'https://testseries.edugorilla.com/tests/2227/personality-development-public-speaking',
            'https://testseries.edugorilla.com/tests/2262/teachers-training-workshop',
            'https://testseries.edugorilla.com/tests/2263/basic-computing',
            'https://testseries.edugorilla.com/tests/2228/develop-a-reading-habit'
        ]

        # Pick L2s from mapping
        overall_l2s = class_wise_mapping[class_url]
        # Add L2 of itself as well
        overall_l2s.append(class_url)
        # Add the L2s present in "extra_l2s_applicable_on_all_classes"
        overall_l2s.extend(extra_l2s_applicable_on_all_classes)
        # Remove duplicates before returning in ordered way
        return list(sorted(set(overall_l2s), key=getL2IDFromURL))

    # Read student's data present in CSV
    csv_rows = []
    with open(SANITIZED_CSV_FILE, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        csv_rows = [row for row in reader]
    print('>> Total CSV rows:', len(csv_rows))

    # Get unique L2 class URLs to update the mapping present in function "getKnownClassesMapping()"
    unique_l2_urls = set()
    for row in csv_rows:
        unique_l2_urls.add(row['Source L2 URL'])
        getKnownClassesMapping(row['Source L2 URL'])
    unique_l2_urls = list(sorted(unique_l2_urls, key=getL2IDFromURL))
    print('>> unique_l2_urls', json.dumps(list(unique_l2_urls), indent=4))

    # Calculate date of transaction
    transaction_date_created = "07/Oct/2022 12:00:00 AM"
    transaction_date_created = datetime.strptime(transaction_date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('Asia/Kolkata'))

    eg_hosttable_prefix = 1407
    xda_device, xda_device_id = "sso", None
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    # Get the ID associated with "xda_device"
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_xda_devices WHERE device_name=$1;"
        xda_device_id = await connection.fetchval(q, xda_device)

    # Add users to allot packages
    async with pool.acquire() as connection:
        async with connection.transaction():
            for user_data_ds in csv_rows:
                # Update main variables
                user_name = user_data_ds["Student's Name"].title().strip()
                user_phone = user_data_ds["Student or parent's Phone"].strip()
                user_email = "%s@random.com" % user_phone
                password = user_data_ds['Password']

                # Get relevant L2 URLs for the user which will also be used to prepare COI
                get_relevant_l2_urls = getKnownClassesMapping(user_data_ds['Source L2 URL'])
                l2_ids_of_relevant_l2_urls = list(map(getL2IDFromURL, get_relevant_l2_urls))
                # Make sure that the class to which the user belongs to is always at the 0th index.
                # This is in tune with the logic written in Android which picks the 0th index when the shared preference is not set
                l2_ids_of_relevant_l2_urls.remove(getL2IDFromURL(user_data_ds['Source L2 URL']))
                l2_ids_of_relevant_l2_urls.insert(0, getL2IDFromURL(user_data_ds['Source L2 URL']))

                # Prepare the meta-keys
                user_meta_key_value_pair_default_dict = {
                    'city': 'Lucknow',
                    'state': 'Uttar Pradesh',
                    'qualification': '_ _ _',
                    'coi': json.dumps(l2_ids_of_relevant_l2_urls),
                    'profile_pic': ''
                }
                user_meta_key_value_list = []
                for key, value in user_meta_key_value_pair_default_dict.items():
                    user_meta_key_value_list.append([key, value])

                # Hash the password
                password_hash = hashPassword(password)

                # Check if user already exists, and add only if it didn't exist
                q = "SELECT ID FROM eg_%s_users WHERE user_phone = $1 OR user_email = $2;" % eg_hosttable_prefix
                new_user_id = await connection.fetchval(q, user_phone, user_email)
                if new_user_id is None:
                    # Add user
                    q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, xda_device_id) VALUES ($1, $2, $3, $4, $5) RETURNING ID;" % eg_hosttable_prefix
                    new_user_id = await connection.fetchval(q, user_name, user_email, password_hash, user_phone, xda_device_id)
                    q = "INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value) VALUES (%s, $1, $2);" % (eg_hosttable_prefix, new_user_id)
                    await connection.executemany(q, user_meta_key_value_list)
                    print('>> Adding new user     :', user_name)
                    print('  | COIs:', l2_ids_of_relevant_l2_urls)
                else:
                    #print('>> User already existed:', user_name)
                    #print('  | COIs:', l2_ids_of_relevant_l2_urls)
                    q = "UPDATE eg_%s_usermeta SET meta_value = $2 WHERE meta_key = $1 AND user_id = %s;" % (eg_hosttable_prefix, new_user_id)
                    await connection.executemany(q, user_meta_key_value_list)

                # Allot 30 days TS package
                q = '''
                    SELECT DISTINCT(EP.ID) AS ID
                    FROM eg_exam_packages AS EP
                    INNER JOIN eg_%s_exam_package_wl_client AS PWC ON PWC.ID = EP.ID
                    INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id = EP.ID
                    WHERE EP.validity = 30 AND EP.pack_type = 'PT_4' AND EPMT.exam_id = ANY($1::INT[])
                    ORDER BY EP.ID;
                    ''' % eg_hosttable_prefix
                testseries_packages = [_['id'] for _ in await connection.fetch(q, l2_ids_of_relevant_l2_urls)]

                # Check if L2 testseries packages exist for the passed L2s
                q = "SELECT ID FROM eg_%s_exam_subscription WHERE ID = ANY($1::INT[]) AND not_show_exam_on_web IS TRUE;" % eg_hosttable_prefix
                db_result_not_show_exam_on_web = [_['id'] for _ in await connection.fetch(q, l2_ids_of_relevant_l2_urls)]
                testseries_relevant_l2s = list(filter(lambda l2_id: l2_id not in db_result_not_show_exam_on_web, l2_ids_of_relevant_l2_urls))
                if len(testseries_relevant_l2s) != len(testseries_packages):
                    print('@@ testseries_relevant_l2s:', testseries_relevant_l2s)
                    print('@@ testseries_packages    :', testseries_packages)
                    raise Exception("Missing testseries packages for the passed L2s")

                for ts_pack_id in testseries_packages:
                    # Check if this package has been allotted to the user
                    q = "SELECT COUNT(1) FROM eg_%s_payment_transactions WHERE package_id = $1 AND user_id = $2;" % eg_hosttable_prefix
                    ts_pack_id_allotted = (await connection.fetchval(q, ts_pack_id, new_user_id)) > 0
                    if ts_pack_id_allotted:
                        continue
                    # Allotting package as it hasn't been allotted
                    gateway_type = '-'
                    amount = 0
                    txnid = 'EG_PRIV_%s' % uuid4().hex[:10]
                    q = '''
                        INSERT INTO eg_%s_payment_transactions
                            (user_id, package_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id, date_created)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                        RETURNING ID;
                        ''' % eg_hosttable_prefix
                    transaction_id = await connection.fetchval(q, new_user_id, ts_pack_id, txnid, txnid, gateway_type, amount, xda_device_id, transaction_date_created)
                    q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % eg_hosttable_prefix
                    await connection.execute(q, new_user_id, ts_pack_id, transaction_id)
                    print('  | Allotted testseries pack:', ts_pack_id)

                # Allot video course packages
                q = '''
                    SELECT ID
                    FROM eg_video_courses AS VC
                    WHERE origin_wl_id = $1 AND l2_id = ANY($2::INT[])
                    ORDER BY ID;
                    '''
                video_course_packages = [_['id'] for _ in await connection.fetch(q, eg_hosttable_prefix, l2_ids_of_relevant_l2_urls)]
                for video_course_id in video_course_packages:
                    # Check if this package has been allotted to the user
                    q = "SELECT COUNT(1) FROM eg_%s_payment_transactions WHERE video_course_id = $1 AND user_id = $2;" % eg_hosttable_prefix
                    video_course_allotted = (await connection.fetchval(q, video_course_id, new_user_id)) > 0
                    if video_course_allotted:
                        continue
                    # Allotting package as it hasn't been allotted
                    gateway_type = '-'
                    amount = 0
                    txnid = 'EG_PRIV_%s' % uuid4().hex[:10]
                    extra_order_data = json.dumps({"packages_price": {"vdco": amount}})
                    q = '''
                        INSERT INTO eg_%s_payment_transactions
                            (user_id, video_course_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id, date_created, extra_order_data)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                        RETURNING ID;
                        ''' % eg_hosttable_prefix
                    transaction_id = await connection.fetchval(q, new_user_id, video_course_id, txnid, txnid, gateway_type, amount, xda_device_id, transaction_date_created, extra_order_data)
                    print('  | Allotted video course pack:', video_course_id)


async def sanitizePhoneNo(phone_no):
    '''
    Phone number sanitization
        1. keep only numbers
        2. remove beginning 0
        3. phone length has to be greter than 3 but less than 14
    '''
    phone_no = ''.join(filter(lambda x: x.isdigit(), phone_no))
    phone_no = phone_no.lstrip('0')
    if len(phone_no) == 10:
        return phone_no
    else:
        return None

async def checkPhoneValidityAndAddPassword():
    # Read student's data present in CSV
    csv_rows, fieldnames = [], None
    with open(USERS_CSV_FILE, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        fieldnames, csv_rows = reader.fieldnames, [row for row in reader]
    print('>> Total CSV rows:', len(csv_rows))

    invalid_phone_numbers, sanitized_data = [], []
    for idx_row, row in enumerate(csv_rows):
        if await sanitizePhoneNo(row["Student or parent's Phone"]) is None:
            print('>> Skipping row %s user as phone number is invalid:' % idx_row, row["Student or parent's Phone"])
            invalid_phone_numbers.append(row)
        else:
            row["Student's Name"] = row["Student's Name"].title().strip()
            # If password is available, then don't create a new one.
            if row['Password'].strip():
                row['Password'] = row['Password'].strip()
            else:
                row['Password'] = uuid4().hex[:6]
            sanitized_data.append(row)

    # Write sanitized data to file
    if 1:
        with open(SANITIZED_CSV_FILE, "w", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames, lineterminator='\n')
            writer.writeheader()
            writer.writerows(sanitized_data)

    print('>> Users not invalid phone:', len(invalid_phone_numbers))
    with open("users_not_signed_up_invalid_phone.csv", "w", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames, lineterminator='\n')
        writer.writeheader()
        writer.writerows(invalid_phone_numbers)


async def insertShashwat():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    user_name, user_phone, user_email, password, coi = "Shashwat Vikram", "9088298044", "shashwat@edugorilla.com", "251994", [1942]
    eg_hosttable_prefix = 979

    user_meta_key_value_pair_default_dict = {
        'city': 'Lucknow',
        'state': 'Uttar Pradesh',
        'qualification': '_ _ _',
        'coi': json.dumps(coi),
        'profile_pic': ''
    }
    user_meta_key_value_list = []
    for key, value in user_meta_key_value_pair_default_dict.items():
        user_meta_key_value_list.append([key, value])

    password_hash = hashPassword(password)

    async with pool.acquire() as connection:
        async with connection.transaction():
            xda_device, xda_device_id = "sso", None
            q = "SELECT ID FROM eg_xda_devices WHERE device_name=$1;"
            xda_device_id = await connection.fetchval(q, xda_device)

            q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, xda_device_id) VALUES ($1, $2, $3, $4, $5) RETURNING ID;" % eg_hosttable_prefix
            new_user_id = await connection.fetchval(q, user_name, user_email, password_hash, user_phone, xda_device_id)
            q = "INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value) VALUES (%s, $1, $2);" % (eg_hosttable_prefix, new_user_id)
            await connection.executemany(q, user_meta_key_value_list)


async def checkDuplicates():
    # Read student's data present in CSV
    csv_rows, fieldnames = [], None
    with open(USERS_CSV_FILE, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        fieldnames, csv_rows = reader.fieldnames, [row for row in reader]
    print('>> Total CSV rows:', len(csv_rows))

    seen_phones = set()
    invalid_phones, skipped_users_due_to_same_phone = 0, 0
    for idx_row, row in enumerate(csv_rows):
        if await sanitizePhoneNo(row["Student or parent's Phone"]) is None:
            #print('>> Skipping row %s user as phone number is invalid:' % idx_row, row["Student or parent's Phone"])
            invalid_phones += 1
        else:
            if row["Student or parent's Phone"] in seen_phones:
                #print('>> Skipping duplicaet user')
                skipped_users_due_to_same_phone += 1
            else:
                seen_phones.add(row["Student or parent's Phone"])
    print("invalid_phones, skipped_users_due_to_same_phone:", invalid_phones, skipped_users_due_to_same_phone)
    print(len(seen_phones))


async def dumpUsersWithAccountCreated():
    csv_rows, fieldnames = [], None
    with open(SANITIZED_CSV_FILE, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        fieldnames, csv_rows = reader.fieldnames, [row for row in reader]
    print('>> Total CSV rows:', len(csv_rows))

    users_with_rows_created = []
    eg_hosttable_prefix = 1407

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    already_seen_users, db_existing_user_csv_rows, users_not_signed_up = set(), [], []
    async with pool.acquire() as connection:
        for idx_row, csv_row in enumerate(csv_rows):
            user_phone = csv_row["Student or parent's Phone"].strip()
            user_email = "%s@random.com" % user_phone

            if user_phone not in already_seen_users and user_email not in already_seen_users:
                q = "SELECT ID FROM eg_%s_users WHERE user_phone = $1 OR user_email = $2;" % eg_hosttable_prefix
                db_user_id = await connection.fetchval(q, user_phone, user_email)
                if db_user_id:
                    db_existing_user_csv_rows.append(csv_row)
                else:
                    users_not_signed_up.append(csv_row)
                already_seen_users.add(user_phone)
                already_seen_users.add(user_email)
            else:
                users_not_signed_up.append(csv_row)

    print('>> Total DB created users:', len(db_existing_user_csv_rows))
    with open("db_created_users.csv", "w", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames, lineterminator="\n")
        writer.writeheader()
        writer.writerows(db_existing_user_csv_rows)

    print('>> Users not signedup users:', len(users_not_signed_up))
    with open("users_not_signed_up.csv", "w", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames, lineterminator="\n")
        writer.writeheader()
        writer.writerows(users_not_signed_up)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 0:
        if 1:
            loop.run_until_complete(main())
        else:
            loop.run_until_complete(dumpUsersWithAccountCreated())
    else:
        if 1:
            loop.run_until_complete(checkPhoneValidityAndAddPassword())
        else:
            if 0:
                loop.run_until_complete(insertShashwat())
            else:
                loop.run_until_complete(checkDuplicates())
