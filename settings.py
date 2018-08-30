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
# Generate the static menu and create base.html
system("python util/generate_meny.py")
################################

async def get():
    return {
        'debug': True,
        'template_path': join(dirname(__file__), 'template'),
        'static_path': join(dirname(__file__), 'static'),
        'pool': await asyncpg.create_pool(PG_CONFIG['dsn']),
        'cookie_secret': getenv('COOKIE_SECRET'),
        'login_url': "/login",
        'log': logging.getLogger()
    }