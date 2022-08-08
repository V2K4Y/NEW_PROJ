PATH=~/Python/Python35/bin
PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'

cd "$PROJECT_LOCATION"
python autoUpdateCaQuestionInL5s.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
