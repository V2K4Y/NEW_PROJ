import os, json, asyncio, aiohttp
from base64 import b64encode

async def main():
    TINIFY_API_KEY = 'nVXBVjN1xVBKkJjxh22jgZQv1fxXSsm3'
    API_ENDPOINT = 'https://api.tinify.com/shrink'
    
    # Get image compress history details
    compress_history = 'json/image_compress_history.json'
    history_data = list()
    if os.path.exists(compress_history):
        with open(compress_history, 'r', encoding='utf-8') as f:
            history_data = json.loads(f.read())
    else:
        if not os.path.exists('json'):
            os.mkdir('json')

    raw_images_path = '../../static/media/wl_client/251995/offer_images/'
    image_files = os.listdir(raw_images_path)

    auth_key_string = 'api:%s' % TINIFY_API_KEY
    auth_raw_header = b64encode(bytes(auth_key_string.encode('utf-8')))
    headers = {
        "Content-type": "image/png",
        "Authorization": "Basic %s" % auth_raw_header.decode("UTF-8")
    }
    
    for idx, image in enumerate(image_files):
        
        # Do not recompress the previously compressed image
        if image in history_data:
            print(">> Skipped: %s" % image)
            continue
        single_image_file_path = raw_images_path + image
        
        with open(single_image_file_path, 'rb') as f:
            file_data = f.read()
        
        async with aiohttp.ClientSession() as session:
            res = await session.post(API_ENDPOINT, data=file_data, headers=headers)
            result = await res.json()
            image_link = result['output']['url']
            downloaded_image = await session.get(image_link)
            downloaded_image_data = await downloaded_image.read()
        
        with open(single_image_file_path, 'wb') as f:
            f.write(downloaded_image_data)
        
        print(">> Compressed: %s/%s" % (idx+1, len(image_files)))
    
    # Save those file name in history
    history_data = image_files
    with open(compress_history, 'w', encoding='utf-8') as f:
        f.write(json.dumps(history_data))
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())