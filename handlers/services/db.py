from contextlib import contextmanager
from psycopg2.extras import RealDictCursor
from psycopg2.pool import ThreadedConnectionPool
import os

pool = ThreadedConnectionPool(1, 20,
                            database = os.getenv('DB_NAME'),
                            user     = os.getenv('DB_USER'),
                            password = os.getenv('DB_PASS'),
                            host     = os.getenv('DB_HOST'),
                            port     = os.getenv('DB_PORT'))

@contextmanager
def getDbConnection():
    try:
        conn = pool.getconn()
        yield conn
    finally:
        pool.putconn(conn)

@contextmanager
def getDbCursor(commit=False):
    with getDbConnection() as conn:
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        try:
            yield cursor
            if commit:
                conn.commit()
        finally:
            cursor.close()

if __name__ == '__main__':
    with get_db_cursor() as cursor:
        cursor.execute("SELECT * FROM eg_whitelabel_clients WHERE ID=%s;", (1,))
        data = cursor.fetchone()
        print(data)