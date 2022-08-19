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

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    domain_name = 'exam.campuscredentials.com'
    meta_key = 'school_college_name'
    meta_value = 'R. C. Patel Institute of Technology - Batch 2023'
    user_email_list = ['hitpatil007@gmail.com', 'patilpranjal67789@gmail.com', 'girasechetan1@gmail.com', 'nikip1407@gmail.com', 'girasemayurj.1234@gmail.com', 'dwarkeshrajput12345@gmail.com', 'manishdeshmukh1762@gmail.com', 'chetankumbhar054@gmail.com', 'jayeshbadgujar58@gmail.com', 'Krishnabhoi121277@gmail.com', 'brohit7232@gmail.com', 'kolirohit1252@gmail.com', 'kushalbafna1505@gmail.com', 'patilarpita293@gmail.com', 'pawarsneha40b@gmail.com', 'Gopalvilas916@gmail.com', 'komalmali4398@gmail.com', 'tejumali126@gmail.com', 'prachipatil27497@gmail.com', 'mahajansapana7@gmail.com', 'ruchitaborse02@gmail.com', 'asmitamarathe343@gmail.com', 'sakshichaudhari529@gmail.com', 'jayeshpatil14012002@gmail.com', 'kalpeshmahajan9657@gmail.com', 'varadpathak130@gmail.com', 'ranjanagirase110202@Gmail.com', 'giraseprajakta47@gmail.com', 'jagruti.bhavsar2002@gmail.com', 'harshadapawar6665@gmail.com', 'rajputdevyani64@gmail.com', 'vishal13navale@gmail.com', 'tejalishi2002@gmail.com', 'anushkapardeshi27@gmail.com', 'vanshikathakur046@gmail.com', 'borseharsha77@gmail.com', 'n8308912584@gmail.com', 'nandinithakare12345@gmail.com', 'devyanijamadar88@gamil.vom', 'sutardarshan50@gmail.com', 'manishmahirraog@gmail.com', 'Kumawatrajkumar494@gmail.com', 'aishwaryapatel0707@gmail.com', 'ganeshchaudhari7812@gmail.com', 'patilnikitab2002@gmail.com', 'divyamali1811@gmail.com', 'lalitmahajan04072002@gmail.com', 'chetanpp30@gmail.com', 'mhtnikam@gmail.com', 'siddhipatil186@gmail.com', 'gp7361279@gmail.com', 'aishwaryar379@gmail.com', 'Kajalgosavi10@gmail.com', 'Pranjalchaudhari512@gmail.com', 'patilhimani643@gmail.com', 'patildurvesh2002@gmail.com', 'TELISUCHIT7757@GMAIL.COM', 'rohinibhoi55@gmail.com', 'Maliprem422@gmail.com', 'rashu3050@gmail.com', 'sanketsathe177@gmail.com', 'wadileumesh2@gmail.com', 'trp1134@gmail.com', 'aniketptl9594@gmail.com', 'tusharsalunkhe3232@gmail.com', 'namratavpatil2002@gmail.com', 'pawardarshan0003.com@gmail.com', 'muskandhamani1108@gmail.com', 'prachibafna2204@gmail.com', 'patilbhupesh002@gmail.com', 'gc90990@gmail.com', 'pranjalc245@gmail.com', 'lakshpatil41@gmail.com', '8830neelpatel@gmail.com', 'patiljayesh2282@gmail.com', 'anjalishirsath21@gmail.com', 'Dipalikoli788@gmail.com', 'patilsahil8686@gmail.com', 'Sumityeshiraok01@gmail.com', 'komalm1205@gmail.com', 'karishmamali1717@gmail.com', 'ankushpatil8090@gmail.com', 'adityahg.a04@gmail.com', 'dhakadpooja8902@gmail.com', 'Shubhangipatil7373@gmail.com', 'lokeshrajput8602@gmail.com', 'Rahulkapade09@gmail.com', 'kapilwani59@gmail.com', 'prashantsavale89@gmail.com', 'upatil1932002@gmail.com', 'kartikpatil7875@gmail.com', 'altamashkhatik1313@gmail.com', 'nikitapatil0927@gmail.com', 'bhamarepurvashri3@gmail.com', 'harshadas1207@gmail.com', 'jyotsnashimpi14@gmail.com', 'pareshmali1020@gmail.com', 'darshanmasare258@gmail.com', 'patildivya941@gmail.com', 'krutikarbhavsar2002@gmail.com', 'shirsathharshali08@gmail.com', 'chetanpatilcp9511@gmail.com', 'sanernikita120902@gmail.com', 'bhavanamore2832000@gmail.com']

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_whitelabel_clients WHERE domain=$1;"
        wl_id = await connection.fetchval(q, domain_name)

        q = '''
            UPDATE eg_%s_usermeta SET meta_value = $1 
            WHERE meta_key = $2 AND user_id IN (
                SELECT ID FROM eg_%s_users 
                WHERE user_email = ANY($3::TEXT[])
            );
            ''' % (wl_id, wl_id)

        await connection.execute(q, meta_value, meta_key, user_email_list)
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())