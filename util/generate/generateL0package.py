'''
This utility has following roles:
    1. Create any new L0 package that was missing
    2. Update eg_coupongroup_package_map, with the ID of this package
    3. Auto subscribe any WL client to this package, that might have subscribed to the exam,
       but package couldn't be loaded, as it was missing.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
from copy import deepcopy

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


async def createPackL0(connection, L0_id, L0_name, pack_type, flavours):
    packages_created = []
    msg = "Buy the best online tests available for %s in the lowest price.<br>This will cover all the exams listed below:<br><ul>%s</ul>"
    L2_ids = []

    async with connection.transaction():
        q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=1 ORDER BY popularity;"
        L1s = await connection.fetch(q, L0_id)
        xx_1 = ""
        for L1 in L1s:
            q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2 ORDER BY popularity;"
            L2_names = await connection.fetch(q, L1['id'])
            xx_2 = ""
            for L2_name in L2_names:
                xx_2 += "<li>%s</li>" % L2_name['exam_name']
                L2_ids.append(L2_name['id'])
            xx_1 += "<li><u>%s</u><ul>%s</ul></li>" % (L1['exam_name'], xx_2)
        msg = msg % (L0_name, xx_1)

    async with connection.transaction():
        for fl in flavours:
            # Update "eg_exam_packages"
            q = '''
                INSERT INTO
                    eg_exam_packages (pack_name, pack_type, description, price, orig_price, validity, visibility, level_applicable, exam_id)
                VALUES
                    ($1, $2, $3, $4, $5, $6, $7, 0, $8)
                RETURNING
                    ID;
                '''
            pid = await connection.fetchval(q, L0_name, pack_type, msg, fl[3], fl[2], fl[1], fl[0], L0_id)
            packages_created.append(pid)

            # Update "eg_examid_package_map"
            for L2 in L2_ids:
                q = "INSERT INTO eg_examid_package_map (exam_id, package_id) VALUES($1, $2);"
                await connection.execute(q, L2, pid)
            print('Added Package:', L0_name, fl)

    return packages_created


async def main(L0_id, COUPON_GRP_CODES_TO_UPDATE):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Generate Package
            visibility = 9
            pack_type = 2
            q = "SELECT ID, exam_name FROM eg_exams WHERE level=0 AND ID=$1;"
            L0 = await connection.fetchrow(q, L0_id)
            packages_created = await createPackL0(connection, L0['id'], L0['exam_name'], pack_type, [(visibility, 30, 198, 99), (visibility, 365, 998, 499)])

            # Update eg_coupongroup_package_map, with the ID of these packages on the coupon groups choosen
            q = "SELECT ID, group_name FROM eg_coupon_groups WHERE group_code = ANY($1::text[]);"
            coupon_group_ids =  await connection.fetch(q, COUPON_GRP_CODES_TO_UPDATE)
            for cgi in coupon_group_ids:
                ins_sequence = [[cgi['id'], pack_id] for pack_id in packages_created]
                q = "INSERT INTO eg_coupongroup_package_map (coupongroup_id, package_id) VALUES ($1, $2);"
                await connection.executemany(q, ins_sequence)
                print('Updated coupon package map for coupon group:', cgi['group_name'])

            # Auto add to exam_package_wl_client for any client that might have subscibed to the L0 for which package was added
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                q = '''
                    INSERT INTO eg_%s_exam_package_wl_client(ID, l0_description, l0_price, l0_test_count)
                    SELECT ID, '__', price, 0
                    FROM eg_exam_packages
                    WHERE level_applicable=0 AND ID NOT IN (
                        SELECT ID
                        FROM eg_%s_exam_package_wl_client
                    )
                    AND exam_id IN (
                        SELECT ID
                        FROM eg_%s_exam_subscription
                        WHERE level=0
                    )
                    RETURNING ID;''' % (wlc['id'], wlc['id'], wlc['id'])
                res = await connection.fetch(q)
                if res:
                    print('Package added for client:', wlc['domain'])
                    for _ in res:
                        print('  |', _)


if __name__ == '__main__':
    # As its a non-prestigious exam categoy, coupon group belong to that
    L0_id = 541
    COUPON_GRP_CODES_TO_UPDATE = ['1002', '1003', '9002', '9003', '1005', '9005']

    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(L0_id, COUPON_GRP_CODES_TO_UPDATE))