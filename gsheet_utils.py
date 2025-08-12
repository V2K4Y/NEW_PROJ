import os
from datetime import datetime

from dateutil import tz
from googleapiclient.discovery import build
from googleapiclient.http import BatchHttpRequest
from google_auth_oauthlib.flow import InstalledAppFlow
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials

import urllib3
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

SECRET_FILE = os.path.join(os.path.dirname(__file__), 'my-project-testing-drive-7896b0d5be97.json')
SERVICE = None
DRIVE_SERVICE = None
# If modifying these scopes, delete the file token.json.
SCOPES = ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive']
COLOR_MAP = {
    "yellow": {"red": 1.0, "green": 1.0, "blue": 0.6},
    "orange": {"red": 1.0, "green": 0.75, "blue": 0.5},
    "light green 1": {"red": 0.8, "green": 1.0, "blue": 0.8}
}

if not os.path.exists(SECRET_FILE):
    print("Please place the '%s' in the location" % SECRET_FILE)
    exit(1)

class RepresentDateAsMonthYear:
    def __init__(self, time_stamp):
        if not isinstance(time_stamp, datetime):
            raise Exception("Invalid datatype of time_stamp")
        self.time_stamp = time_stamp

    def getDatetime(self):
        return self.time_stamp


def initService():
    global SERVICE
    global DRIVE_SERVICE

    # The file token.json stores the user's access and refresh tokens, and is created automatically when the authorization flow completes for the first time.
    creds = None
    token_path = os.path.join(os.path.dirname(__file__), 'token.json')
    if os.path.exists(token_path):
        creds = Credentials.from_authorized_user_file(token_path, SCOPES)
    # If there are no (valid) credentials available, let the user log in.
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            flow = InstalledAppFlow.from_client_secrets_file(SECRET_FILE, SCOPES)
            creds = flow.run_local_server(port=8080, access_type='offline', prompt='consent')
        # Save the credentials for the next run
        with open(token_path, 'w') as token:
            token.write(creds.to_json())
    token_path = os.path.join(os.path.dirname(__file__), 'token.json')
    SERVICE = build('sheets', 'v4', credentials=creds)
    DRIVE_SERVICE = build('drive', 'v3', credentials=creds)

def getSpreadsheetDetails(spreadsheet_id):
    try:
        response = SERVICE.spreadsheets().get(spreadsheetId=spreadsheet_id).execute()

        spreadsheet_insight = dict()
        for sheet in response['sheets']:
            spreadsheet_insight[sheet["properties"]["title"]] = {
                "sheet_id": sheet["properties"]["sheetId"],
                "title": sheet["properties"]["title"]
            }

        return spreadsheet_insight
    except Exception as e:
        print("Error fetching spreadsheet details: %s" % str(e))
        return {}

def addSheet(spreadsheet_id, sheet_title):
    request_body = {
        'requests': [
            {
                'addSheet': {
                    'properties': {
                        'title': sheet_title
                    }
                }
            }
        ]
    }
    SERVICE.spreadsheets().batchUpdate(spreadsheetId=spreadsheet_id, body=request_body).execute()

def createNewSpreadsheet(title, cc_emails):
    spreadsheet = {
        'properties': {
            'title': title
        }
    }
    spreadsheet = SERVICE.spreadsheets().create(body=spreadsheet).execute()
    spreadsheet_id = spreadsheet['spreadsheetId']
    batch = BatchHttpRequest(batch_uri='https://www.googleapis.com/batch/drive/v3')
    for email in cc_emails:
        permission = {
            'type': 'user',
            'role': 'writer',  # Editor access
            'emailAddress': email
        }
        try:
            batch.add(DRIVE_SERVICE.permissions().create(
                fileId=spreadsheet_id,
                body=permission,
                fields='id',
                sendNotificationEmail=True
            ), request_id=email)
        except Exception as e:
            print("Failed to grant access to %s: %s" % (email, e))
        
    # Execute all batched requests at once
    batch.execute()
    return spreadsheet_id

def renameSheet(spreadsheet_id, sheet_id, new_title):
    request_body = {
        "requests": [
            {
                "updateSheetProperties": {
                    "properties": {
                        "sheetId": sheet_id,
                        "title": new_title
                    },
                    "fields": "title"
                }
            }
        ]
    }

    SERVICE.spreadsheets().batchUpdate(spreadsheetId=spreadsheet_id, body=request_body).execute()

def deleteSheet(spreadsheet_id, sheet_id):
    request_body = {
        'requests': [
            {
                'deleteSheet': {
                    'sheetId': sheet_id
                }
            }
        ]
    }
    SERVICE.spreadsheets().batchUpdate(spreadsheetId=spreadsheet_id, body=request_body).execute()

def emptySpheet(spreadsheet_id, sheet_name):
    SERVICE.spreadsheets().values().clear(spreadsheetId=spreadsheet_id, range=sheet_name).execute()

def appendRows(spreadsheet_id, sheet_id, sheet_rows):
    
    request_body = {
        'requests': [
            {
                'appendCells': {
                    "sheetId": sheet_id,
                    "rows": [
                        {
                            "values": [ 
                                (
                                    {   
                                        "userEnteredValue": { "stringValue": col_val },
                                        'userEnteredFormat': {
                                            'backgroundColor': {'red': 0.9, 'green': 0.9, 'blue': 0.9},
                                            'textFormat': {'bold': True},
                                            'horizontalAlignment': 'CENTER',
                                            "verticalAlignment": "MIDDLE"
                                        }
                                    }
                                    if row_index == 0 or col_index == 0
                                    else {
                                        "userEnteredValue": {"formulaValue": '=HYPERLINK("%s", "%s")' % (col_val, col_val)}  if 'https' in col_val else {"stringValue": col_val},
                                        'userEnteredFormat': {
                                            'horizontalAlignment': 'CENTER',
                                            "wrapStrategy": "WRAP",
                                            "verticalAlignment": "MIDDLE"
                                        }
                                    }
                                
                                ) for col_index, col_val in enumerate(row)
                            ]
                        }
                        for row_index, row in enumerate(sheet_rows)
                    ],
                    "fields": "*",
                }
            },
            # Auto resize columns A to Z
            {
                "autoResizeDimensions": {
                    "dimensions": {
                        "sheetId": sheet_id,
                        "dimension": "COLUMNS",
                        "startIndex": 0,
                        "endIndex": 26  # A to Z (0-indexed)
                    }
                }
            },
            # Auto resize rows 1 to 100
            {
                "autoResizeDimensions": {
                    "dimensions": {
                        "sheetId": sheet_id,
                        "dimension": "ROWS",
                        "startIndex": 0,
                        "endIndex": 100  # Adjust based on your data
                    }
                }
            },
            {
                "updateDimensionProperties": {
                    "range": {
                        "sheetId": sheet_id,
                        "dimension": "COLUMNS",
                        "startIndex": 1,
                        "endIndex": 26  # A to D
                    },
                    "properties": {
                        "pixelSize": 350
                    },
                    "fields": "pixelSize"
                }
            },
            {
                "updateDimensionProperties": {
                    "range": {
                        "sheetId": sheet_id,
                        "dimension": "COLUMNS",
                        "startIndex": 0,
                        "endIndex": 1 # A to D
                    },
                    "properties": {
                        "pixelSize": 240
                    },
                    "fields": "pixelSize"
                }
            }
        ]
    }
    request = SERVICE.spreadsheets().batchUpdate(spreadsheetId=spreadsheet_id, body=request_body)
    request.execute()

def appendRowForColorCoding(spreadsheet_id, sheet_id, sheet_rows):
    request_body = {
        "requests": [
            {
                "appendCells": {
                    "sheetId": sheet_id,  # Your "Color coding" sheet ID
                    "rows": [
                        {
                            "values": [
                                {
                                    "userEnteredValue": {"stringValue": ""},
                                    "userEnteredFormat": {
                                        "backgroundColor": COLOR_MAP[row["color"]]
                                    }
                                },
                                {
                                    "userEnteredValue": {"stringValue": row["text"]}
                                }
                            ]
                        }
                        for row in sheet_rows
                    ],
                    "fields": "*"
                }
            },
            {
                "autoResizeDimensions": {
                    "dimensions": {
                        "sheetId": sheet_id,
                        "dimension": "COLUMNS",
                        "startIndex": 0,
                        "endIndex": 26  # A to Z (0-indexed)
                    }
                }
            }
        ]
    }
    request = SERVICE.spreadsheets().batchUpdate(spreadsheetId=spreadsheet_id, body=request_body)
    request.execute()

def deleteAllSheets(spreadsheet_id):
    spreadsheet_insight = getSpreadsheetDetails(spreadsheet_id)
    spreadsheet_insight.pop(list(spreadsheet_insight.keys())[0]) # We cannot delete all the sheets, hence popping out 1 items
    request_body = {
        'requests': [
            {
                'deleteSheet': {
                    'sheetId': sheet_ds['sheet_id']
                }
            }
            for sheet_ds in spreadsheet_insight.values()
        ]
    }
    SERVICE.spreadsheets().batchUpdate(spreadsheetId=spreadsheet_id, body=request_body).execute()

###########################################################################################
