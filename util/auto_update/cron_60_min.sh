PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'
cd "$PROJECT_LOCATION"

~/Python/Python35/bin/python refreshDropboxAccessToken.py
~/Python/Python35/bin/python autoExpirePackages.py
~/Python/Python35/bin/python autoUpdateColumnQueSignature.py
~/Python/Python35/bin/python autoUpdateDailyCurrentAffairs.py
~/Python/Python35/bin/python updateZoomCloudStorageUsageInZoomAccountsTable.py
~/Python/Python35/bin/python autoUpdateCheckCapLimit.py
~/Python/Python35/bin/python autoAlertMailOnDelayAutoPullZoomRecording.py
~/Python/Python35/bin/python autoSendMailWhenDiskSizeThresholdBreaches.py
