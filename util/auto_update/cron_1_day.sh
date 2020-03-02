PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'

cd "$PROJECT_LOCATION"
~/Python/Python35/bin/python autoUpdateSectData.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python ../test_qdata_fixes/test_qdata_fixes_font_issues.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdatePortalCachedData.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateL0L3PackageMap.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python mergePassageWithQuestionStringAccordingL2Id.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateEgAnalyticsL2ExamRating.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateSitemap.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateFreshdeskInsightTable.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1 &

cd "google_play"
~/Python/Python35/bin/python autoUpdateGPlayInsight.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateAppRatingInsight.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateAppCrashInsight.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
