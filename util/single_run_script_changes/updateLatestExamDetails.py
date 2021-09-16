from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg, asyncio


dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

def generateEventCard(events_data):
    event_type_definition = {
            1: 'Application',
            2: 'Online Payment',
            3: 'Admit Card',
            4: 'Exam Date',
            5: 'Final Result',
            6: 'Notification Release',
            7: 'Challan Payment'}

    events_key_ordered_by_popularity = [6, 1, 2, 7, 3, 4, 5]

    events_html =  ''
    db_events_lists = events_data.keys()
    for event_type in events_key_ordered_by_popularity:
        if event_type not in db_events_lists:
            continue

        start_date, end_date, check_tentative = events_data[event_type][0].strftime("%a, %b %d,%Y"), events_data[event_type][1].strftime("%a, %b %d,%Y"), events_data[event_type][2]
        event_name_date_text = []
        # Take only single date if start and end date are same and event type
        if start_date == end_date:
            if not event_type == '7':
                event_name_date_text.append([event_type_definition[event_type], start_date])
        else:
            if event_type in ['4', '5']:
                # Range format events will be handled here. It means that the events for which the "Start Date" and "Last Date" are supposed to be shown in the same line.
                event_name_date_text.append([event_type_definition[event_type], '%s - %s' % (start_date, end_date)])
            elif event_type in ['2', '7']:
                # Special case handling when 'Online Payment' and 'Challan Payment' are both present, and their start dates are same.
                # In such cases we only show the last date for 'Challan Payment' and both the dates for 'Online Payment' with some text modifications. This is as per the disucssion with DM team.
                if '7' in events_data and '2' in events_data and events_data['2'][0] == events_data['7'][0]:
                    if event_type == '7':
                        event_name_date_text.append(['Last Date of %s' % event_type_definition[event_type], end_date])
                        return
                    else:
                        event_name_date_text.append(['Start Date of Payment', start_date])
                        event_name_date_text.append(['Last Date of Online Payment', end_date])
                        return

            if not event_name_date_text:
                # Control comes here when the "Start Date" and "Last Date" is different, and it was not exclusively handled in the above special cases.
                event_name_date_text.append(['Start Date of %s' % event_type_definition[event_type], start_date])
                event_name_date_text.append(['Last Date of %s' % event_type_definition[event_type], end_date])

        # Prepare HTML for each events
        for event_text in event_name_date_text:
            events_html += '''
                <p class="ec_des_text">%s:</p>
                <p class="ec_examMode">%s</p>
                ''' % (event_text[0], '%s%s' % (event_text[1], ' (Tentative)' if check_tentative else ''))
    return events_html

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT L0.exam_name as exam_l0, L1.exam_name as exam_l2, EEC.date_start as date_start, EEC.date_end as date_end, EEC.event_type as event_type, EEC.tentative_date::BOOLEAN as tentative_date
            FROM eg_exams_calendar AS EEC
            INNER JOIN eg_exams AS L2 ON L2.ID = EEC.l2_id
            INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
            INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
            ORDER BY L0.exam_name DESC;
            '''
        res = await connection.fetch(q)
    exam_dict = dict()

    for item in res:
        l0_name = item['exam_l0']
        l2_name = item['exam_l2']
        date_start = item['date_start']
        date_end = item['date_end']
        event_type = item['event_type']
        tentative_date = item['tentative_date']

        if l0_name not in exam_dict:
            exam_dict[l0_name] = dict()
        if l2_name not in exam_dict[l0_name]:
            exam_dict[l0_name][l2_name] = dict()
        if event_type not in exam_dict[l0_name][l2_name]:
            exam_dict[l0_name][l2_name][event_type] = list()

        exam_dict[l0_name][l2_name][event_type] = [date_start, date_end, tentative_date]

    html = ''
    l0_html = ''

    for l0_name in exam_dict:
        l2_html = ''
        for count, l2_name in enumerate(exam_dict[l0_name]):
            card_html = generateEventCard(exam_dict[l0_name][l2_name])
            '''
            This condition is used to add "row ec_examRow" class in div whenever 4th item in column exists
            If it not included then the "row ec_examRow" class in div will be included only with the l0_exam row and create a spacing issue in l2_exams which are listed
            '''
            if count != 0 and count % 3 == 0:
                l2_html += '''
                        </div>
                        <div class="row ec_examRow">
                            <div class="col-xs-12 col-sm-4 col-md-4">
                                <div class="ec_ExamDetails">
                                    <h4 class="ec_MainExam_name">%s</h4>
                                    %s
                                </div>
                            </div>
                        ''' % (l2_name, card_html)
            else:
                l2_html += '''
                        <div class="col-xs-12 col-sm-4 col-md-4">
                            <div class="ec_ExamDetails">
                                <h4 class="ec_MainExam_name">%s</h4>
                                %s
                            </div>
                        </div>
                        ''' % (l2_name, card_html)

        l0_html += '''
                <div class="row ec_examRow">
                    <div class="col-xs-12 col-sm-12 col-md-12">
                        <h3 class="ec_Exam_heading">%s</h3>
                    </div>
                    %s
                </div>
                ''' % (l0_name, l2_html)

    html += '''
            <div class="Exam_page">
                <div class="container">
                    <div class="row">
                        <div class="col-xs-12 col-sm-12 col-md-12">
                            <h2 class="ec_top_heading">EXAM CALENDAR</h2>
                        </div>
                    </div>
                    %s
                </div>
            </div>
            ''' % (l0_html)

    file_abspath = "../../%s/%s.html" % (getenv("TEMP_DUMP_FOLDER"), "updateLatestExamDetails")  #path to store html generated file
    with open(file_abspath, 'w', encoding='utf-8') as f1:
        f1.write(html)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())