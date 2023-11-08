import os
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    target_l2_ids = [177, 2454, 2455]
    old_and_new_tag_name_list_mapping = [
        ['Summit and conference','Summit and conference (BPSC)'],
        ['Books and Authors','Books and Authors (BPSC)'],
        ['Government Schemes','Government Schemes (BPSC)'],
        ['Current Affairs','Current Affairs (BPSC)'],
        ['General Polity','General Polity (BPSC)'],
        ['Sports and Games','Sports and Games (BPSC)'],
        ['Awards and Honours','Awards and Honours (BPSC)'],
        ['Economics','Economics (BPSC)'],
        ['Important Dates','Important Dates (BPSC)'],
        ['World organizations','World organizations (BPSC)'],
        ['Defence','Defence (BPSC)'],
        ['Famous personalities','Famous personalities (BPSC)'],
        ['Banking Awareness','Banking Awareness (BPSC)'],
        ['Union Budget','Union Budget (BPSC)'],
        ['Financial Awareness','Financial Awareness (BPSC)'],
        ['Economic Affairs','Economic Affairs (BPSC)'],
        ['Agreements and MoU','Agreements and MoU (BPSC)'],
        ['Index and Report','Index and Report (BPSC)'],
        ['Latest Appointments','Latest Appointments (BPSC)'],
        ['Indian Constitution','Indian Constitution (BPSC)'],
        ['National and International Affairs','National and International Affairs (BPSC)'],
        ['Committee and recommendation','Committee and recommendation (BPSC)'],
        ['Government Scheme and policy','Government Scheme and policy (BPSC)'],
        ['Important Days','Important Days (BPSC)'],
        ['National and International Events','National and International Events (BPSC)'],
        ['Polity and Governance','Polity and Governance (BPSC)'],
        ['International affairs','International affairs (BPSC)']
    ]

    tag_name_list = []
    for data in old_and_new_tag_name_list_mapping:
        tag_name_list.extend(data)

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT ID, tag_name
            FROM eg_global_question_tags
            WHERE tag_name = ANY($1::TEXT[]);
            '''
        db_result_tag_data = await connection.fetch(q, tag_name_list)
        q = '''
            SELECT L5.ID
            FROM eg_tests AS L5
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
            WHERE L2.ID = ANY($1::INT[]);
            '''
        db_result_l5_ids = await connection.fetch(q, target_l2_ids)
    
    tag_name_and_id_mapping = {
        _['tag_name']: _['id'] for _ in db_result_tag_data
    }

    l5_ids = [_['id'] for _ in db_result_l5_ids]

    print("L5 Ids list where we'll updated", l5_ids)

    for old_tag_name, new_tag_name in old_and_new_tag_name_list_mapping:
        old_tag_id = tag_name_and_id_mapping[old_tag_name]
        new_tag_id = tag_name_and_id_mapping[new_tag_name]
        print('Moving Tag id:"%s" to Tag id:"%s"' % (old_tag_id, new_tag_id))
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    UPDATE eg_global_question_tag_mapping
                    SET que_topic_id = $1
                    WHERE que_topic_id = $2 AND l5_id = ANY($3::INT[]);
                    '''
                await connection.execute(q, new_tag_id, old_tag_id, l5_ids)
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())