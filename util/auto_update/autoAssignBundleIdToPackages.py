'''
This utility is to add "bundle id" based on the packages that have common children, and belong to the same pack type."
All packages with same "bundle id" signify that they apply to the same exams.
This is useful in various situations, like:
    > Given 1 package id, we can pull out other variations of the the same package using "bundle id"
    > While creating offers, similar packages can be pulled through API using "bundle id"

For attaching unique "bundle id", it follows the below algorithm:
    1. Club all the packages into their pack types
    2. Pop 1 package from current pack type
    3. Put it into a separate bundle
    4. Match its mapped exams againt rest packages in that pack type, and append to current bundle if they match
    5. Delete from current pack type any package that got into current bundle
    6. Repeat until, no more packages are left in current pack type
    7. Repeat for all pack types
'''


from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio, json
import re
from collections import OrderedDict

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


async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    packs_metadata = OrderedDict()          # For informational purpose
    raw_data_to_bundle = OrderedDict()      # For holding packages of same pack_type

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, pack_name, pack_type, validity, level_applicable, visibility FROM eg_exam_packages ORDER BY level_applicable, validity;"
            packages = await connection.fetch(q)
            for pack in packages:
                # For informational purpose
                packs_metadata[pack['id']] = pack
                # Query according to levels
                if pack['level_applicable'] in [0, 2]:
                    q = "SELECT exam_id AS id FROM eg_examid_package_map_theoretical WHERE package_id=$1;"
                elif pack['level_applicable'] == 3:
                    q = "SELECT section_id AS id FROM eg_examid_package_map_theoretical WHERE package_id=$1;"
                else:
                    # not possible as of now. should explicitly break, if plan changes, from the time the script was written.
                    raise Exception
                mapped_ids = sorted([_['id'] for _ in await connection.fetch(q, pack['id'])])

                # Club all the packages into their pack types
                if pack['pack_type'] not in raw_data_to_bundle:
                    raw_data_to_bundle[pack['pack_type']] = OrderedDict()
                raw_data_to_bundle[pack['pack_type']][pack['id']] = mapped_ids

    # Merge package into bundles
    all_bundles = []
    for pack_type, packages in raw_data_to_bundle.items():
        print('\n## Verifying pack_type:', pack_type)
        while len(packages) > 0:
            # Pop 1 package from current pack type
            curr_pack_id, curr_mapped_ids = packages.popitem()
            print('  >> Mapping:', packs_metadata[curr_pack_id], '-->', curr_mapped_ids)
            # Put it into a separate bundle
            new_bundle = [curr_pack_id]
            # Match its mapped exams againt rest packages in that pack type, and append to current bundle if they match
            for pack_id, mapped_ids in packages.items():
                if curr_mapped_ids == mapped_ids:
                    new_bundle.append(pack_id)
                    print('     | Match:', packs_metadata[pack_id])
            # Delete from current pack type any package that got into current bundle
            for del_pack_id in new_bundle[1:]:
                packages.pop(del_pack_id)
            # Append to all bundles list
            all_bundles.append(new_bundle)

    # Update Database
    async with pool.acquire() as connection:
        async with connection.transaction():
            if db_commit:
                for idx_bundle, pack_ids in enumerate(all_bundles):
                    q = "UPDATE eg_exam_packages SET bundle_id=$1 WHERE ID = ANY($2::int[]);"
                    await connection.execute(q, idx_bundle, pack_ids)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))