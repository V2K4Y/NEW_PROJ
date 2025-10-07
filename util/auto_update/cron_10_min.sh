PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'
cd "$PROJECT_LOCATION"

~/Python/Python35/bin/python autoUpdateAllQcCompletedInEgTestMetaTable.py
~/Python/Python35/bin/python autoUpdateInvoiceToReproAPIAndUpdateOrderStatus.py
~/Python/Python35/bin/python auto_send_mail_when_in_house_server_is_off.py
~/Python/Python35/bin/python authorize_user_temp_transactions_on_razorpay_capture.py