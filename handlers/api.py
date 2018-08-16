from tornado.web import RequestHandler
import json


async def L3Details(pool, L3_id):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, section_name FROM eg_sections WHERE parent_id=%s AND level=4;" % L3_id
            res = await connection.fetch(q)
    L4 = []
    for x in res:
        L4.append({
            'L5': [],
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
