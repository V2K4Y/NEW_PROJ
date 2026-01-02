PROJECT_LOCATION='/home/ubuntu/public_html/wl_shaman/util/auto_update'
cd "$PROJECT_LOCATION"

~/Python/Python35/bin/python autoUpdateZoomS2SOAuthAccessToken.py
~/Python/Python35/bin/python authorize_user_temp_transactions_on_razorpay_capture.py