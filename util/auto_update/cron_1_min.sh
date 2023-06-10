PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'
cd "$PROJECT_LOCATION"

~/Python/Python35/bin/python autoFreeZoomAccountsPool.py
~/Python/Python35/bin/python autoRenewLiveZoomMeetingIDNearExpiry.py
~/Python/Python35/bin/python autoUpdateStudentsForClassScheduledAfter10MinutesViaNotification.py