PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'

cd "$PROJECT_LOCATION"
~/Python/Python35/bin/python renewSSL.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python ../test_qdata_fixes/test_qdata_fixes_font_issues.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python duplicateCurrentAffairsL3L4L5.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdatePortalCachedData.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateL0L3PackageMap.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateEgAnalyticsL2ExamRating.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateSitemap.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateCurrentNews.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoCompressOfferSliderImages.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateUserCountPostgresCache.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoGenerateQuizTest.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python ../single_run_script_changes/userSignupIntentUpdateSchema.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateAllQcCompletedInEgTestMetaTable.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateBookSaleStatus.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateTotalCountOfPackagesAndCourses.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateDuplicateVideoCourseOrELibrary.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateCurrencyExchangeRates.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoSendLiveClassRenewalNotification.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python auto_update_exam_catalog_data_in_json_file.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateAllQcCompletedInEgTestMetaTable.py
~/Python/Python35/bin/python autoUpdateInvoiceToReproAPIAndUpdateOrderStatus.py

cd "google_play"
~/Python/Python35/bin/python autoUpdateAppInstallsInsight.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateAppRatingInsight.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
~/Python/Python35/bin/python autoUpdateAppCrashInsight.py >> /home/ubuntu/public_html/wl_shaman/cron_log.log 2>&1
