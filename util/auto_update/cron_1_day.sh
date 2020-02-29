PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'

cd "$PROJECT_LOCATION"
~/Python/Python35/bin/python autoUpdateSectData.py
~/Python/Python35/bin/python ../test_qdata_fixes/test_qdata_fixes_font_issues.py
~/Python/Python35/bin/python autoUpdatePortalCachedData.py
~/Python/Python35/bin/python autoUpdateL0L3PackageMap.py
~/Python/Python35/bin/python mergePassageWithQuestionStringAccordingL2Id.py
~/Python/Python35/bin/python autoUpdateEgAnalyticsL2ExamRating.py
~/Python/Python35/bin/python autoUpdateSitemap.py
~/Python/Python35/bin/python autoUpdateFreshdeskInsightTable.py &

cd "google_play"
~/Python/Python35/bin/python autoUpdateGPlayInsight.py
~/Python/Python35/bin/python autoUpdateAppRatingInsight.py
~/Python/Python35/bin/python autoUpdateAppCrashInsight.py
