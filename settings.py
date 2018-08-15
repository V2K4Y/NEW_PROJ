from dotenv import load_dotenv
from os.path import dirname, join
import sys

dotenv_path = join(dirname(__file__), '.env')
load_dotenv(dotenv_path)

def get():
    return {
        'debug': True,
        'template_path': join(dirname(__file__), 'template'),
        'static_path': join(dirname(__file__), 'static'),
    }