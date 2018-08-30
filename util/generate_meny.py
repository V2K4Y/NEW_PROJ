import asyncio
import asyncpg

PG_CONFIG = {
    'user': 'edugorilla_user',
    'pass': 1234,
    'host': 'localhost',
    'database': 'edugorilla_db',
    'port': 5432,
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

def seo_transform(name, url):
    # Keeping only alphabets, numbers and space
    t1 = name
    t2 = ''.join([i for i in t1 if i.isalnum() or i == ' '])
    # Remove consecutive space
    t3 = ' '.join(t2.split())
    # Converting space to '-' and converting to lowercase
    t4 = t3.replace(' ', '-').lower()
    x = url.replace(t1, t4)
    return x


def base(x):
    b =  '''<li><a href="">%s<i class="fa fa-angle-right"></i></a><ul class="exam_dropdown-1">%s</ul></li>'''
    drp_string = ""
    for i in x[1]:
        url = "/ecatalog/%s/%s" % (i[0], i[1])
        y = '<li><a href="%s">%s</a></li>' % (seo_transform(i[1], url), i[1])
        drp_string += y
    b = b % (x[0], drp_string)
    return b

async def main():
    # Get L1 & L2
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT * FROM eg_exams WHERE level=1;"
            L1_ids = await connection.fetch(q)
            q = "SELECT * FROM eg_exams WHERE level=2;"
            L2_ids = await connection.fetch(q)
    # Reshape L1 & L2
    data = []
    for L1 in L1_ids:
        temp = []
        k1 = L1['id']
        for L2 in L2_ids:
            if L2['parent_id'] == k1:
                temp.append((L2['id'], L2['exam_name']))
        temp.sort(key=lambda x: x[1])
        data.append((L1['exam_name'], temp))
    # Generate HTML
    html_replace = '''<ul class="exam_dropdown">%s</ul>'''
    tmp = ""
    for x in data:
        tmp += base(x)
    html_replace = html_replace % tmp
    with open('template/base_template', 'r') as f:
        html = f.read()
    with open('template/base.html', 'w') as f:
        f.write(html.replace("##$$%%", html_replace))

loop = asyncio.get_event_loop()
loop.run_until_complete(main())
