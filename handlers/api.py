from tornado.web import RequestHandler
import json


async def L4Details(pool, L4_ids):
    async with pool.acquire() as connection:
        async with connection.transaction():
            print(L4_ids)
            q = "SELECT ID, section_id, test_name, sect_data, duration FROM eg_tests WHERE section_id IN (%s)" % ','.join(L4_ids)
            res = await connection.fetch(q)

    # Preparing data in standard L4 format
    data = dict()
    for x in res:
        sect_data = json.loads(x['sect_data'])
        questions, marks = 0, 0
        for val in sect_data.values():
            questions += val['q_count']
            marks += val['q_mark']
        if x['section_id'] in data:
            data[x['section_id']].append(
                (x['test_name'], questions, marks, x['duration'], ''))
        else:
            data[x['section_id']] = [
                (x['test_name'], questions, marks, x['duration'], '')]
    return data


async def L3Details(pool, L3_id):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, section_name FROM eg_sections WHERE parent_id=%s AND level=4;" % L3_id
            res = await connection.fetch(q)
    L4 = []
    L4_ids = [str(x['id']) for x in res]
    L5 = await L4Details(pool, L4_ids)
    for x in res:
        L4.append({
            'L5': L5.get(x['id'], []),
            'name': x['section_name']
        })
    return L4


class EC_L2(RequestHandler):
    async def get(self, L2_id, b):
        DS = {
            'tests_taken': 500,
            'tests_available': 1000140,
            'L3': []
        }
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, section_name FROM eg_sections WHERE exam_id=%s AND level=3;" % L2_id
                res = await connection.fetch(q)
                for x in res:
                    DS['L3'].append({
                        'L4': [],
                        'url': '/api/v1/ecatalog/L3/' + str(x['id']),
                        'name': x['section_name'],
                    })
        DS['L3'][0]['L4'] = await L3Details(self.settings['pool'], DS['L3'][0]['url'].split('/')[-1])
        self.write(json.dumps(DS))


class EC_L3(RequestHandler):
    async def get(self, L3_id):
        L4 = await L3Details(self.settings['pool'], L3_id)
        self.write(json.dumps(L4))