PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'
cd "$PROJECT_LOCATION"

~/Python/Python35/bin/python autoUpdateAllQcCompletedInEgTestMetaTable.py
~/Python/Python35/bin/python autoUpdateInvoiceToReproAPIAndUpdateOrderStatus.py
~/Python/Python35/bin/python mergePassageWithQuestionStringAccordingL2Id.py
~/Python/Python35/bin/python auto_send_mail_when_multi_quality_server_is_off.py