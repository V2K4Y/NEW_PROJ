from dotenv import load_dotenv
from os.path import dirname, join, exists
from os import getenv, mkdir, system
import sys
import asyncpg
import logging

# Configuring logging to show timestamps
logging.basicConfig(format='[%(asctime)s] p%(thread)s {%(filename)s:%(lineno)d} %(levelname)s - %(message)s',
                    datefmt='%H:%M:%S',
                    level=logging.DEBUG
                    )

dotenv_path = join(dirname(__file__), '.env')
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

################################
# ENSURE BASIC MEDIA FOLDER STRUCTURE
if not exists(getenv("USER_MEDIA_PATH")):
    mkdir(getenv("USER_MEDIA_PATH"))
if not exists(getenv("USER_MEDIA_IMAGE_PATH")):
    mkdir(getenv("USER_MEDIA_IMAGE_PATH"))
################################

################################
# Generate config for tornado
async def get_config():
    return {
        'debug': True,
        'template_path': join(dirname(__file__), 'template'),
        'static_path': join(dirname(__file__), 'static'),
        'pool': await asyncpg.create_pool(PG_CONFIG['dsn']),
        'cookie_secret': getenv('COOKIE_SECRET'),
        'login_url': "/login",
        'log': logging.getLogger()
    }


################################
# Create base.html from base.template after creating static menu

async def generate_menu():
    # Base that would be repeated
    def desktop_base(x):
        b =  '''<li><a href="/?pid=%s">%s<i class="fa fa-angle-right"></i></a><ul class="exam_dropdown-1">%s</ul></li>'''
        drp_string = ""
        for i in x[2]:
            url = "/?pid=%s&id=%s" % (x[0], i[0])
            y = '<li><a href="%s">%s</a></li>' % (seo_transform(i[1], url), i[1])
            drp_string += y
        b = b % (x[0], x[1], drp_string)
        return b

    def mobile_base(x):
        b = '''
            <li class="Ts_menu_back">
                <a class="l0_name" title="%s">%s<i aria-hidden="true" class="fa fa-angle-right"></i></a>
                <ul class="exam_list_two ts_mob_examlist_one">
                %s
                </ul>
            </li>
            '''
        drp_string = ""
        for i in x[2]:
            url = "/?pid=%s&id=%s#!#%s" % (x[0], i[0], x[0])
            y = '<li><a href="%s">%s</a></li>' % (seo_transform(i[1], url), i[1])
            drp_string += y
        b = b % (x[1], x[1], drp_string)
        return b

    # Get L1 & L2
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT * FROM eg_exams WHERE level=0;"
            L0_ids = await connection.fetch(q)
            q = "SELECT * FROM eg_exams WHERE level=1;"
            L1_ids = await connection.fetch(q)
    # Reshape L0 & L1
    data = []
    for L0 in L0_ids:
        temp = []
        k1 = L0['id']
        for L1 in L1_ids:
            if L1['parent_id'] == k1:
                temp.append((L1['id'], L1['exam_name']))
        temp.sort(key=lambda x: x[1])
        data.append((L0['id'], L0['exam_name'], temp, L0['popularity']))
    # Sorting
    data.sort(key = lambda x: x[3])
    for d in data:
        d[2].sort(key=lambda x: x[1])
    ##################
    # Generate Desktop Menu HTML
    menu_desktop = '''<ul class="exam_dropdown">%s</ul>'''
    tmp = ""
    for x in data:
        tmp += desktop_base(x)
    menu_desktop = menu_desktop % tmp

    # Generate Mobile Menu HTML
    menu_mobile = ""
    for x in data:
        menu_mobile += mobile_base(x)

    #####################
    with open('template/base.template', 'r') as f:
        html = f.read()
    
    html = html.replace('##$$%%_desktop', menu_desktop)
    html = html.replace('##$$%%_mobile', menu_mobile)

    with open('template/base.html', 'w') as f:
        f.write(html.replace("##$$%%", html))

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

################################