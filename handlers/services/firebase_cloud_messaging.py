from firebase_admin import credentials, messaging, initialize_app, delete_app
from oauth2client.service_account import ServiceAccountCredentials
import datetime, os


class FCMManager:
    def __init__(self):
        self.SERVICE_ACCOUNTS_FILE = 'handlers/services/SERVICE_ACCOUNTS/FIREBASE/app-notification-project-15f9aa757940.json'
        self.SCOPES = 'https://www.googleapis.com/auth/firebase.messaging'
        self.updateServiceAccountBaseDir()

    def getAccessToken(self):
        """Retrieve a valid access token that can be used to authorize requests.
        :return: Access token.
        """
        credentials = ServiceAccountCredentials.from_json_keyfile_name(self.SERVICE_ACCOUNTS_FILE, self.SCOPES)
        access_token_info = credentials.get_access_token()
        return access_token_info.access_token, access_token_info.expires_in

    def updateServiceAccountBaseDir(self, base_dir=""):
        '''
        This function is used for updating the path of SERVICE_ACCOUNTS_FILE if needed
        and it finds it's use when the this class is imported from the script in another directory,
        Which changes the relative path of service_account_file.
        Currently it is being used in send_test_update_notification.py in util/firebase_notification/
        '''
        if base_dir:
            self.SERVICE_ACCOUNTS_FILE = "%s/%s" % (base_dir, self.SERVICE_ACCOUNTS_FILE)
        os.environ['GOOGLE_APPLICATION_CREDENTIALS'] = self.SERVICE_ACCOUNTS_FILE # FCM app initialization needs GOOGLE_APPLICATION_CREDENTIALS to have the path to "service account file"

    def sendAndroidMessage(self, title='EduGorilla Notification', body='', send_to={'mode':'topic', 'value':'all'}, image='', priority='normal', activity='.Views.MainDashboard', activity_data='', extra_data='', analytics_label='edugorilla_notification'):
        '''
        Purpose of this function is to create firebase message notification template,
        and send to the appropriate channel
        '''
        # Fetching AccessToken and Expiry
        self.ACCESS_TOKEN, self.ACCESS_TOKEN_EXPIRY = self.getAccessToken()

        # extra fcm options added for analytics purpose
        fcm_options = messaging.FCMOptions(analytics_label=analytics_label)

        if activity_data is None:
            activity_data = ''

        # android config containing details of notification to send
        android_config = messaging.AndroidConfig(
            ttl=datetime.timedelta(seconds=3600), # ttl is time to live and setting ttl to 0 means messages that can't be delivered immediately are discarded
            priority=priority,
            # Sending "data type" firebase message as it has better deliverability than "notification type" firebase message
            data={
                'title'          : title,
                'body'           : body,
                'click_action'   : activity,
                'image'          : image,
                'activity_data'  : activity_data,
                'extra_data'     : extra_data
            }
            # documentation on https://firebase.google.com/docs/reference/admin/python/firebase_admin.messaging
        )
        if send_to['mode'] == 'topic': # another possible value is token
            message = messaging.Message(
                fcm_options = fcm_options,
                android     = android_config,
                topic       = send_to['value']
            )
        firebase_app = initialize_app()
        messaging.send(message, app=firebase_app)
        delete_app(firebase_app)