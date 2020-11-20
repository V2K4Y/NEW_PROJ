PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'
cd "$PROJECT_LOCATION"

~/Python/Python35/bin/python userSignupIntentUpdateSchema.py
~/Python/Python35/bin/python autoUpdateAllQcCompletedInEgTestMetaTable.py
