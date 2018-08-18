from tornado.web import RequestHandler
from tornado import escape


async def L2Details(pool, L1_id):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = 'SELECT ID, exam_name FROM eg_exams WHERE level=2 AND parent_id=%s' % L1_id
            L2_res = await connection.fetch(q)
            L2_ids = [str(x['id']) for x in L2_res]
            q = '''
                SELECT 
                    ID,
                    exam_name,
                    L3.total AS total
                    FROM 
                    eg_exams 
                    INNER JOIN (
                        SELECT 
                        L4.exam_id, 
                        SUM(L5.total) AS total 
                        FROM 
                        eg_sections AS L4 
                        INNER JOIN(
                            SELECT 
                            section_id, 
                            COUNT(*) AS total 
                            FROM 
                            eg_tests 
                            GROUP BY 
                            section_id
                        ) AS L5 ON L4.ID = L5.section_id 
                        WHERE 
                        L4.exam_id IN (%s) 
                        GROUP BY
                        L4.exam_id
                    ) AS L3 ON eg_exams.ID = L3.exam_id
                WHERE level=2;
                    ''' % ','.join(L2_ids)
            res = await connection.fetch(q)

    # Preparing data in standard L2 format
    L2 = []
    if res:
        for x in res:
            L2.append({
                'name': x['exam_name'],
                'url': '/ecatalog/%s/%s' % (x['id'], x['exam_name']),
                'total': int(x['total'])
            })
    else:
        # This happens when no tests are in `eg_tests` for the given L1_id.
        # Hence to handle the empty cases, because of the way query is designed, we fill with 0.
        for x in L2_res:
            L2.append({
                'name': x['exam_name'],
                'url': None,
                'total': 0
            })

    # Seo friendly conversion of url
    # Not exporting this as a function call is to keep the functional overhead minimal,
    # as they are expensive in python
    for x in L2:
        if x['url']:
            t1 = x['name']
            # Keeping only alphabets, numbers and space
            t2 = ''.join([i for i in t1 if i.isalnum() or i == ' '])
            # Remove consecutive space
            t3 = ' '.join(t2.split())
            # Converting space to '-' and converting to lowercase
            t4 = t3.replace(' ', '-').lower()
            x['url'] = x['url'].replace(t1, t4)
    return L2


async def L4Details(pool, L3_id):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, section_name FROM eg_sections WHERE parent_id=%s AND level=4;" % L3_id
            res = await connection.fetch(q)
    L4 = []
    L4_ids = [str(x['id']) for x in res]
    L5 = await L5Details(pool, L4_ids)
    for x in res:
        L4.append({
            'L5': L5.get(x['id'], []),
            'name': x['section_name']
        })
    return L4


async def L5Details(pool, L4_ids):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, section_id, test_name, sect_data, duration FROM eg_tests WHERE section_id IN (%s)" % ','.join(
                L4_ids)
            res = await connection.fetch(q)

    # Preparing data in standard L5 format
    L5 = dict()
    for x in res:
        sect_data = escape.json_decode(x['sect_data'])
        questions, marks = 0, 0
        for val in sect_data.values():
            questions += val['q_count']
            marks += val['q_mark']
        if x['section_id'] in L5:
            L5[x['section_id']].append(
                (x['test_name'], questions, marks, x['duration'], '/testapp/%s' % x['id']))
        else:
            L5[x['section_id']] = [
                (x['test_name'], questions, marks, x['duration'], '/testapp/%s' % x['id'])]
    return L5


###########################################################################################
###########################################################################################


class EC_L1(RequestHandler):
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = 'SELECT ID, exam_name FROM eg_exams WHERE level=1'
                res = await connection.fetch(q)
        # Preparing data from standard L1 format
        data = {
            'users_month': 100,
            'exams_covered': 200,
            'tests_available': 300,
            'questions_attempted': 900,
            'L1': []
        }
        for x in res:
            data['L1'].append({
                'name': x['exam_name'],
                'url': '/api/v1/ecatalog/L2/' + str(x['id']),
                'L2': []
            })
        data['L1'][0]['L2'] = await L2Details(self.settings['pool'], data['L1'][0]['url'].split('/')[-1])
        self.write(data)


class EC_L2(RequestHandler):
    async def get(self, L1_id):
        data = await L2Details(self.settings['pool'], L1_id)
        # Lists are not converted into json for security purpose. Hence writing for exclusive cases.
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.write(escape.json_encode(data))


class EC_L3(RequestHandler):
    async def get(self, L2_id):
        data = {
            'tests_taken': 500,
            'tests_available': 1000140,
            'L3': []
        }
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, section_name FROM eg_sections WHERE exam_id=%s AND level=3;" % L2_id
                res = await connection.fetch(q)
        # Preparing Data for standard L3 format
        for x in res:
            data['L3'].append({
                'L4': [],
                'url': '/api/v1/ecatalog/L4/' + str(x['id']),
                'name': x['section_name'],
            })
        data['L3'][0]['L4'] = await L4Details(self.settings['pool'], data['L3'][0]['url'].split('/')[-1])
        self.write(data)


class EC_L4(RequestHandler):
    async def get(self, L3_id):
        data = await L4Details(self.settings['pool'], L3_id)
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.write(escape.json_encode(data))


###########################################################################################
###########################################################################################


class TestApp(RequestHandler):
    async def get(self, test_id):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT qdata FROM eg_tests WHERE ID=%s" % test_id
                res = await connection.fetch(q)
        data = [escape.json_decode(res[0][0])]
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.write(escape.json_encode(data))
