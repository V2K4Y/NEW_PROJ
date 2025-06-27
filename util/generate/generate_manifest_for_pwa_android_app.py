import asyncpg, asyncio
from tornado.ioloop import IOLoop
import os, json
from dotenv import load_dotenv
from PIL import Image

dotenv_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

ABSOLUTE_PATH_PREFIX = ''
REFERENCE_MANIFEST_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pwa_android_app/reference_manifest.xml')
if not os.path.exists(REFERENCE_MANIFEST_FILE):
    print('@@ REFERENCE_MANIFEST_FILE not present')
    exit()

with open(REFERENCE_MANIFEST_FILE, 'r', encoding='utf-8') as f:
    REFERENCE_MANIFEST_FILE_DATA = json.loads(f.read())

def getImageSizeAndFormat(image_path):
    try:
        with Image.open(image_path) as img:
            return img.size, img.format.lower()
    except Exception as e:
        print("Error getting image size: %s" % e)
        return None


def convertImageToPngAndReturnUrlAndPath(image_url, image_path):
    new_image_url = os.path.splitext(image_url)[0] + "_converted.png"
    new_image_path = (ABSOLUTE_PATH_PREFIX + new_image_url).lstrip('/')
    with Image.open(image_path) as img:
        # Convert image to RGB if it's in CMYK mode
        if img.mode == 'CMYK':
            img = img.convert('RGB')
        img.save(new_image_path, "PNG")
        return new_image_url, new_image_path

"""
    In database, logo URLs are saved in the format '/static/...' but we need 'static/..'
    So, we are using .lstrip('/') to remove the / in start of the path in case of not running script directly.
"""
def dumpManifestFolder(client_id, base_url, brand_name, header_logo_url, android_app_logo_url, features_data):
    dump_manifest_file_path = "%s/%s/%s/%s" % (ABSOLUTE_PATH_PREFIX,  os.getenv('WHITELABEL_CLIENT_MEDIA_PATH'), client_id + 251994, 'manifest.json')
    dump_manifest_file_path = dump_manifest_file_path.lstrip('/')

    REFERENCE_MANIFEST_FILE_DATA['short_name'] = brand_name
    REFERENCE_MANIFEST_FILE_DATA['name'] = brand_name + " Prep App"
    REFERENCE_MANIFEST_FILE_DATA['description'] = "Presenting our %s, the ultimate platform for exam preparation! Access comprehensive test series, take mock tests, track progress, and view detailed reports—all on one screen. Check leaderboards, explore multilingual support, and customize your profile with ease." % brand_name

    related_applications = []
    related_applications.append({
        "platform" : "webapp",
        "url" : "%s/%s" % (base_url, dump_manifest_file_path.replace("../../", "")),
    })
    REFERENCE_MANIFEST_FILE_DATA['related_applications'] = related_applications

    icons = []
    if android_app_logo_url:
        icons.append({
            "src": android_app_logo_url,
            "sizes": "any",
            "type": "image/png"
        })
    elif header_logo_url:
        header_logo_path = (ABSOLUTE_PATH_PREFIX + header_logo_url).lstrip('/')
        header_logo_size, header_logo_format = getImageSizeAndFormat(header_logo_path)
        # If the logo extension is not png, svg, or xml, convert it to png
        is_converted = False
        if header_logo_format not in ['png', 'svg', 'xml']:
            header_logo_url, header_logo_path = convertImageToPngAndReturnUrlAndPath(header_logo_url, header_logo_path)
            header_logo_format = "png"
            is_converted = True

        # If the image size is less than 144x144, resize it
        if header_logo_size and (header_logo_size[0] < 144 or header_logo_size[1] < 144):
            width_scale = 144 / header_logo_size[0] if header_logo_size[0] < 144 else 1
            height_scale = 144 / header_logo_size[1] if header_logo_size[1] < 144 else 1
            scaling_factor = max(width_scale, height_scale)
            new_logo_size = (int(header_logo_size[0] * scaling_factor), int(header_logo_size[1] * scaling_factor))

            # Resize the image using Pillow
            with Image.open(header_logo_path) as img:
                resized_img = img.resize(new_logo_size, Image.ANTIALIAS)
                new_logo_path = os.path.splitext(header_logo_path)[0] + "_resized." + header_logo_format
                resized_img.save(new_logo_path)
                header_logo_url = os.path.splitext(header_logo_url)[0] + "_resized." + header_logo_format
                # If the image was converted, delete the converted image
                if is_converted and os.path.exists(header_logo_path):
                    os.remove(header_logo_path)

        icons.append({
            "src": header_logo_url,
            "sizes": "any",
            "type": "image/%s" % header_logo_format
        })

    if client_id == 4929:
        icons = [
            {
                "src": "/static/media/wl_client_images/vishnusmartinfo_custom_logo.png",
                "sizes": "any",
                "type": "image/png"
            }
        ]
    if client_id == 5037:
        icons = [
            {
                "src": "/static/media/wl_client_images/innovative_education_custom_logo.png",
                "sizes": "any",
                "type": "image/png"
            }
        ]

    REFERENCE_MANIFEST_FILE_DATA['icons'] = icons

    screenshots_paths_array = []
    if features_data.get("ft_allow_live_classes"):
        screenshots_paths_array.append('/static/pwa_android/images/screenshots/ss_liveclass.png')

    if features_data.get("video_course_ids"):
        screenshots_paths_array.append('/static/pwa_android/images/screenshots/ss_video.png')

    if features_data.get("ft_allow_e_library"):
        screenshots_paths_array.append('/static/pwa_android/images/screenshots/ss_elibrary.png')

    if features_data["tests_available"] > 0:
        screenshots_paths_array.append('/static/pwa_android/images/screenshots/ss_test_engine.png')
        screenshots_paths_array.append('/static/pwa_android/images/screenshots/ss_test_series.png')

    # These screenshots are added in case if no add-ons are enabled and we are checking length to keep minimal screenshots
    if len(screenshots_paths_array) < 4:
        screenshots_paths_array.append('/static/pwa_android/images/screenshots/ss_profile.png')
        screenshots_paths_array.append('/static/pwa_android/images/screenshots/ss_setting.png')

    REFERENCE_MANIFEST_FILE_DATA['screenshots'] = []
    for path in screenshots_paths_array:
        REFERENCE_MANIFEST_FILE_DATA['screenshots'].append({
            'src': path,
            "type": "image/png",
            "sizes": "720x1280",
        })

    REFERENCE_MANIFEST_FILE_DATA['url_handlers'][0]['origin'] = base_url
    REFERENCE_MANIFEST_FILE_DATA['scope'] = base_url

    # Create folder if it doesn't exist
    if not os.path.exists(os.path.dirname(dump_manifest_file_path)):
        os.makedirs(os.path.dirname(dump_manifest_file_path))

    with open(dump_manifest_file_path, "w", encoding="utf-8") as f:
        f.write(json.dumps(REFERENCE_MANIFEST_FILE_DATA))

    print('  | Manifest file dumped at:', dump_manifest_file_path)
    return dump_manifest_file_path.split('../..')[-1]


async def generateManifestForClient(client_id, connection):
    print('>> Preparing manifest file for client id:', client_id)
    # Get the domain URL for client
    q = '''
        SELECT fqdn
        FROM eg_whitelabel_clients
        WHERE ID = $1;
        '''
    fqdn = await connection.fetchval(q, client_id)

    # Get data from client's meta table
    client_meta_data = {'logo_header': '', 'name_brand': '', 'logo_android_app': ''}
    q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key = ANY($2::TEXT[]);"
    db_result_meta_data = await connection.fetch(q, client_id, client_meta_data.keys())
    for db_row in db_result_meta_data:
        client_meta_data[db_row['meta_key']] = db_row['meta_value']

    '''
    Start gathering data for "features_data". It currently holds 4 keys:
        - tests_available
        - video_course_ids
        - ft_allow_e_library
        - ft_allow_live_classes
    '''
    features_data = dict()

    q = '''
        SELECT COUNT(1) FROM eg_tests AS L5
        INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
        INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L4.exam_id
        WHERE ETM.visibility = 9;
        ''' % (client_id, client_id)
    features_data['tests_available'] = (await connection.fetchval(q)) > 0

    # Get video course data
    q = '''
        SELECT COUNT(1)
        FROM eg_video_courses AS VC
        INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
        INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
        WHERE VC.origin_wl_id = $1 AND VC.active;
        '''
    video_course_ids_count = await connection.fetchval(q, client_id)
    features_data['video_course_ids'] = list(range(video_course_ids_count))

    # Get e-libray data
    q = '''
        SELECT COUNT(1) OVER()
        FROM eg_ebook_courses AS EBC
        INNER JOIN eg_ebook_course_and_ebook_mapping AS EBCM ON EBCM.course_id = EBC.ID
        WHERE origin_wl_id = $1 AND active
        GROUP BY EBC.ID;
        '''
    features_data['ft_allow_e_library'] = await connection.fetchval(q, client_id)

    # Get live class data
    q = '''
        SELECT COUNT(1)
        FROM eg_live_class_courses
        WHERE origin_wl_id = $1 AND active;
        '''
    features_data['ft_allow_live_classes'] = await connection.fetchval(q, client_id)

    try:
        manifest_file_url = await IOLoop.current().run_in_executor(None, dumpManifestFolder, client_id, fqdn, client_meta_data['name_brand'], client_meta_data['logo_header'], client_meta_data['logo_android_app'], features_data)
        print('  | manifest_file_url:', manifest_file_url)
    except Exception as e:
        print("  | Unable to generate manifest for client ID: %s\nError: %s" % (client_id, e))


async def main():
    global ABSOLUTE_PATH_PREFIX
    ABSOLUTE_PATH_PREFIX = '../..'

    clients_ids_array = [1, 4639, 4519, 3991, 4079, 4293, 4359, 4310, 3985, 4333, 4597, 2868, 4245, 3383, 4046, 3871, 4464, 4414, 4354, 4548,
                         4971, 4988, 3965, 4347, 4573, 4747, 4107, 2139, 1800, 4247, 3493, 2575, 3766, 3340, 4750, 4756, 2534, 4752, 4751,
                         4359, 4578, 4739, 3330, 3617, 2662, 2695, 2766, 2808, 2925, 2961, 3011, 3046, 1541, 2779, 3689, 3022, 2632, 3352,
                         4559, 4690, 3682, 3708, 4716, 3663, 3639, 4762, 3075, 2288, 4155, 4569, 3576, 3717, 2757, 3240, 3397, 2980, 4764,
                         1046, 2738, 4745, 4763, 4757, 944,  4099, 4766, 2358, 4236, 4758, 4754, 4523, 4730, 4256, 4600, 4317, 4762, 3458,
                         4774, 4767, 4768, 4317, 4206, 4781, 1157, 3564, 2865, 741,  4783, 1541, 2536, 3012, 3458, 4774, 3891, 4736, 4770,
                         3871, 3887, 3609, 3649, 3650, 4777, 4197, 3868, 4929, 4835, 1851, 613,  1286, 5086, 5037, 5001, 5080, 4786, 4788,
                         5023, 5134, 4956, 4953, 4937, 5018, 5089, 5139, 4844, 379,  4888, 5127, 5075, 4995, 5081, 5049, 3213, 3459, 4318,
                         1823, 5169, 5057, 4053, 5087, 5094, 5092, 5093, 5184, 5103, 5053, 5077, 3459, 2531, 5182, 5076, 4937, 5044, 5132,
                         5061, 4922, 4606, 4373, 5020, 4516, 1031, 5128, 5173, 4904, 4963, 5211, 5109, 4974, 5145, 4811, 5152, 5002, 4776,
                         4637, 5006, 4694, 5226, 5097, 5084, 3160, 4924, 5039, 5112, 5111, 5041, 3023, 2485, 2857, 1396, 4434, 5042, 5217,
                         4196, 5115, 4992, 878,  5175, 4521, 4332, 5051, 3040, 5079, 5028, 2686, 5043, 5059, 456,  119,  4824, 2812, 3602, 
                         5197, 5243, 5221, 5245, 5228, 5148, 3106, 4993, 5136, 5067, 5209, 4838, 4867, 4987, 4855, 3653, 4009, 4999, 4849,
                         5132, 5203, 5116, 5162, 5249, 5213, 4607, 3300, 5013, 5096, 5124, 2337, 5220, 1740, 1160, 5138, 5256, 5050, 5143,
                         4925, 1413, 5260, 5137, 2392, 4407, 2101, 5179, 5210, 5219, 4409, 5227, 3327, 5232, 2447, 5208, 5082, 5017, 3611,
                         4566, 5026, 1337, 4771, 3981, 5274, 5268, 2390, 311,  5285, 5223, 4579, 5161, 5183, 3769, 5980]

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        for client_id in clients_ids_array:
            await generateManifestForClient(client_id, connection)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())