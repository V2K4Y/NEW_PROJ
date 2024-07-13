PATH=~/Python/Python35/bin
PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'

cd "$PROJECT_LOCATION"
python ../test_qdata_fixes/test_qdata_fixes_font_issues.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python duplicateCurrentAffairsL3L4L5.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdatePortalCachedData.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateL0L3PackageMap.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateEgAnalyticsL2ExamRating.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateSitemap.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateFreshdeskInsightTable.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1 &
python autoUpdateCurrentNews.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoCompressOfferSliderImages.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateUserCountPostgresCache.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoGenerateQuizTest.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python ../single_run_script_changes/userSignupIntentUpdateSchema.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateAllQcCompletedInEgTestMetaTable.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateBookSaleStatus.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateTotalCountOfPackagesAndCourses.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateDuplicateVideoCourse.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateCurrencyExchangeRates.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoSendLiveClassRenewalNotification.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python auto_update_exam_catalog_data_in_json_file.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python renewSSL.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1

cd "google_play"
python autoUpdateAppInstallsInsight.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateAppRatingInsight.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
python autoUpdateAppCrashInsight.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
