from dotenv import load_dotenv
import os
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio
import xml.etree.cElementTree as ET
from lxml import etree
import datetime
import json
from collections import OrderedDict


dotenv_path = join(dirname(__file__), '../../.env')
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


def seo_transform(x):
    # Keeping only alphabets, numbers and space
    t1 = ''.join([i for i in x if i.isalnum() or i == ' ' or i == '/'])
    # Remove consecutive space
    t2 = ' '.join(t1.split())
    # (Converting space and '/' to '-') and (Converting overall to lowercase)
    t3 = t2.replace(' ', '-').replace('/', '-').lower()
    return t3

def create_main_sitemap(data, file_path):
    # Used to create the Sitemap for Level 1 and Level 2 sitemaps
    root = ET.Element('sitemapindex')
    root.attrib['xmlns']="http://www.sitemaps.org/schemas/sitemap/0.9"

    dt = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S+00:00")
    for idx in data:
        doc = ET.SubElement(root, "sitemap")
        ET.SubElement(doc, "loc").text = idx
        ET.SubElement(doc, "lastmod").text = dt

    tree = ET.ElementTree(root)
    tree.write(file_path, encoding='utf-8', xml_declaration=True)


def create_sitemap(data, file_path):
    # Used for the creation of Sitemap for Level 1 and Level 2
    root = ET.Element('urlset')
    root.attrib['xmlns:xsi']="http://www.w3.org/2001/XMLSchema-instance"
    root.attrib['xsi:schemaLocation']="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd"
    root.attrib['xmlns']="http://www.sitemaps.org/schemas/sitemap/0.9"
    root.attrib['xmlns:xhtml']="http://www.w3.org/1999/xhtml"

    dt = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S+00:00")
    for idx in data:
        doc = ET.SubElement(root, "url")
        ET.SubElement(doc, "loc").text = idx
        ET.SubElement(doc, "lastmod").text = dt
        ET.SubElement(doc, "changefreq").text = "daily"

    tree = ET.ElementTree(root)
    tree.write(file_path, encoding='utf-8', xml_declaration=True)


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT EWCF.client_id AS id, EWC.fqdn AS base_url
            FROM eg_whitelabel_client_features AS EWCF
            INNER JOIN eg_whitelabel_clients AS EWC ON EWC.ID = EWCF.client_id
            WHERE EWCF.meta_key = $1 and EWCF.meta_value = $2;
            '''
        wl_clients = await connection.fetch(q, 'ft_update_sitemap', '1')

    # Site Map for Each Client
    for wlc in wl_clients:
        L0_data = []
        L1_data = []
        L2_data = []
        Exam_article_data = []
        # stat_dom remain constant for every url according to client
        stat_dom = wlc['base_url']
        # Addition of stat_dom url in Level 0 data only
        L0_data.append(stat_dom)
        async with pool.acquire() as connection:
            q = '''
                SELECT DISTINCT L0.id AS L0_id, COALESCE(LL0.exam_name, L0.exam_name) AS L0_exam_name, L1.id AS L1_id, COALESCE(LL1.exam_name, L1.exam_name) AS L1_exam_name, L2.id AS L2_id, COALESCE(LL2.exam_name, L2.exam_name) AS L2_exam_name, ELEA.post_url_slug
                FROM eg_exams AS L0
                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                LEFT JOIN eg_l2_exam_article_data AS ELEA ON ELEA.l2_id = L2.id
                WHERE L4.level = 4
                ORDER BY L0.id;
                '''%(wlc['id'], wlc['id'], wlc['id'], wlc['id'], wlc['id'])
            res = await connection.fetch(q)
        for dt in res:
            # Append url's in L0, L1 and L2 respectively
            L0_name = seo_transform(dt['l0_exam_name'])
            L1_name = seo_transform(dt['l1_exam_name'])
            L2_name = seo_transform(dt['l2_exam_name'])
            
            exam_url = "%s/exams/%s/%s" % (stat_dom, L0_name, dt['l0_id'])
            ecatalog_url = "%s/ecatalog/%s/%s" % (stat_dom, dt['l1_id'], L1_name)
            test_url = "%s/tests/%s/%s" % (stat_dom, dt['l2_id'], L2_name)
            if exam_url not in L0_data:
                L0_data.append(exam_url)
            if ecatalog_url not in L1_data:
                L1_data.append(ecatalog_url)
            if test_url not in L2_data:
                L2_data.append(test_url)
            if dt['post_url_slug']:
                article_url = "%s/exam-info/%s" % (stat_dom, dt['post_url_slug'])
                Exam_article_data.append(article_url)
                
        level0_filename = "sitemap_level0.xml"
        level1_filename = "sitemap_level1.xml"
        level2_filename = "sitemap_level2.xml"
        exam_article_filename = "sitemap_article"

        if wlc['id'] == 1:
            main_sitemap_dir = '../..'
            main_sitemap_base_link = ''
            child_sitemap_dir = '../../static/sitemaps'
            child_sitemap_base_link = 'static/sitemaps'
        else:
            client_folder = wlc['id'] + 251994
            wl_client_dir = '../../%s/%s' % (os.getenv('WHITELABEL_CLIENT_MEDIA_PATH'), client_folder)
            # If client folder not exists then make a folder
            if not os.path.exists(wl_client_dir):
                os.mkdir(wl_client_dir)
            main_sitemap_base_link = '/%s/%s/sitemaps' % (os.getenv('WHITELABEL_CLIENT_MEDIA_PATH'), client_folder)
            main_sitemap_dir = child_sitemap_dir = '%s/sitemaps' % wl_client_dir
            child_sitemap_base_link = '%s/%s/sitemaps' % (os.getenv('WHITELABEL_CLIENT_MEDIA_PATH'), client_folder)
            if not os.path.exists(main_sitemap_dir):
                os.mkdir(main_sitemap_dir)

        create_sitemap(L0_data, "%s/%s" % (child_sitemap_dir, level0_filename))
        create_sitemap(L1_data, "%s/%s" % (child_sitemap_dir, level1_filename))
        create_sitemap(L2_data, "%s/%s" % (child_sitemap_dir, level2_filename))
        main_sitemap_data = [ 
            "%s/%s/%s" % (stat_dom, child_sitemap_base_link, level0_filename),
            "%s/%s/%s" % (stat_dom, child_sitemap_base_link, level1_filename),
            "%s/%s/%s" % (stat_dom, child_sitemap_base_link, level2_filename)
        ]

        if wlc['id'] == 1:
            # Ariticle sitemap is only for client id 1
            # Check if article urls are greater than 1000 then make separate mapping files
            maximum_url_limit = 1000
            if len(Exam_article_data) > maximum_url_limit:
                file_name_idx = 0
                for idx in range(0, len(Exam_article_data), maximum_url_limit):
                    current_file_name = "%s_%s.xml" % (exam_article_filename, file_name_idx)
                    current_batch_data = Exam_article_data[idx : idx + maximum_url_limit]
                    create_sitemap(current_batch_data, "%s/%s" % (child_sitemap_dir, current_file_name))
                    main_sitemap_data.append("%s/%s/%s" % (stat_dom, child_sitemap_base_link, current_file_name))
                    file_name_idx += 1
            else:
                create_sitemap(Exam_article_data, "%s/%s_0.xml" % (child_sitemap_dir, exam_article_filename))
                # Add artical sitemap link in main sitemap index
                main_sitemap_data.append("%s/%s/%s" % (stat_dom, child_sitemap_base_link, '%s_0.xml' % exam_article_filename))

        elif wlc['id'] == 4958:
            # As general solution was taking time and no bandwidth was available, we had to do this on client's request urgently.
            # The file "sitemap_index.xml" has been manually placed in client's folder for now. When general feature is made, it needs to take care of that as well.
            main_sitemap_data.insert(0, "%s/%s/sitemap_index.xml" % (stat_dom, child_sitemap_base_link))

        create_main_sitemap(main_sitemap_data, "%s/sitemap.xml" % main_sitemap_dir)
        url_sitemap_value = "%s%s/sitemap.xml" %(stat_dom , main_sitemap_base_link)
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_whitelabel_client_meta (client_id, meta_key, meta_value)
                    VALUES($1, $2, $3)
                    ON CONFLICT (client_id, meta_key)
                    DO UPDATE SET meta_value = $3;
                    '''
                await connection.execute(q, wlc['id'], 'url_sitemap', url_sitemap_value)

                q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                await connection.execute(q, wlc['id'], 'ft_update_sitemap')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
