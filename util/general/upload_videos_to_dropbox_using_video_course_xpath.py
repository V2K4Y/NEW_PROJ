from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.options import Options
import time
import os, traceback, csv

print(">>>> Starting video upload script...")
CHROMEDRIVER_PATH = "chromedriver.exe"   # put your chromedriver.exe path here
chrome_options = Options()
chrome_options.add_experimental_option("debuggerAddress", "127.0.0.1:9222")
driver = webdriver.Chrome(executable_path=CHROMEDRIVER_PATH, options=chrome_options)
wait = WebDriverWait(driver, 3600)  # up to 60 minutes for big videos
print(">>>> Chrome driver initialized.")

'''
    VIDEOS = [
        {"title": "Video title", "path": "video\\file\\path.mp4"}
        ...
    ]
'''

VIDEOS = []

CSV_FILE = r"D:\Dheeraj_Project\shaman-mirror\util\single_run_script_changes\video_report_updated.csv"
DOWNLOAD_FOLDER = r"D:\vimeo_combined_videos"


with open(CSV_FILE, newline='', encoding="utf-8-sig") as f: # utf-8-sig to remove BOM if present in start of file e.g. "\ufeffVideo URL"
    reader = csv.DictReader(f)
    for index, row in enumerate(reader):
        video_title = str(row.get('Video title', 'video')).strip()
        filename = video_title
        video_url = row.get('Video URL', '')

        if not isinstance(video_url, str) or not video_url.startswith("/videos/"):
            continue

        # Ensure single .mp4 extension
        if not filename.lower().endswith(".mp4"):
            filename += ".mp4"

        if len(video_title) < 6:
            video_title = video_title + "video_item"

        # Build path
        filepath = os.path.join(DOWNLOAD_FOLDER, filename)
        filepath = os.path.normpath(filepath)  # normalize slashes

        if not os.path.isfile(filepath):
            with open("missing_videos.txt", "a", encoding="utf-8") as f2:
                f2.write("Missing video: %s\n %s \n" % (video_title, video_url))
            continue

        VIDEOS.append({"title": video_title, "path": filepath})

# --- Iterate over video data ---
for idx, video in enumerate(VIDEOS):
    try:
        if idx > 0:
            driver.find_element(By.XPATH, '//*[@id="create_video_course_step_2"]/div[%s]/div/button' % (idx+1)).click()
            time.sleep(2)  # Wait for the new card to appear

        upload_card = driver.find_element(By.XPATH, '//*[@id="card_create_new_video_course"]')
        # 1. Input text in title field
        title_input = upload_card.find_elements(By.XPATH, '//*[@id="new_video_title"]')[-1]
        title_input.clear()
        title_input.send_keys(video["title"])

        # 2. Pass path to file input
        file_input = upload_card.find_elements(By.XPATH, '//*[@id="new_course_video_callout_slide_%s"]/form/div[2]/div/input' % idx)[-1]
        driver.execute_script("arguments[0].style.display = 'block';", file_input)
        file_input.send_keys(video["path"])
        driver.execute_script("arguments[0].style.display = 'none';", file_input)

        # Wait for 5 seconds for the process to start
        print("Waiting for video to start processing...")
        time.sleep(4)

        # 4. Wait for the video to be processed
        print("Waiting for video to be processed...")
        wait.until(EC.invisibility_of_element_located((By.XPATH, '//*[@id="modal_new_video_upload"]')))
        print("Video processed successfully.")
        time.sleep(4)  # Give some time for the UI to update
        
    except Exception as e:
        with open("video_upload_error.txt", "a") as f:
            f.write("Error processing video: %s\n%s\n\n\n" % (video['title'], traceback.format_exc()))