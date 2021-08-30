PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'
cd "$PROJECT_LOCATION"

~/Python/Python35/bin/python autoUpdateL2JsonFromDb.py
~/Python/Python35/bin/python autoExpirePackages.py
~/Python/Python35/bin/python autoUpdateGlobalTransactionsTable.py
~/Python/Python35/bin/python autoRemoveNotOwnedPackages.py
~/Python/Python35/bin/python removeUnwantedLevels.py l0_only
~/Python/Python35/bin/python removeUnwantedLevels.py l3_only
~/Python/Python35/bin/python autoUpdateSectData.py
~/Python/Python35/bin/python autoUpdateColumnQueSignature.py
~/Python/Python35/bin/python autoFreeZoomAccountsPool.py
~/Python/Python35/bin/python autoRenewLiveZoomMeetingIDNearExpiry.py