import os
from dotenv import load_dotenv
import asyncpg, asyncio, json

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}

PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def main():
    audience_name = 'USER'
    template_event_description = {
        "DASHBOARD_USERCREATION": ["Notifies the user that their dashboard account has been created, with login credentials and access link.", "Create Dashboard User"],
        "PACK_PURCHASE": ["Notifies the user that their selected pack has been purchased successfully, along with details like pack name, validity, and access info.", "Pack Purchase"],
        "RESET_PASSWORD": ["To notify the user that their password has been reset and provide the new password.", "Reset Password"],
        "SCHEDULE_NEW_MEETING": ["Informs the user that a new class or meeting has been scheduled, including the class name, date, and duration.", "Schedule a New Meeting"],
        "SIGNUP_EMAIL_SEND_OTP": ["Sent to a user during the signup or email verification process. It provides an OTP (One-Time Password) to verify their email address.", "Email OTP for Signup"],
        "FORGOT_PASSWORD_SEND_OTP": ["Sends an OTP to the user when they request to reset their password, helping verify identity before allowing password change.", "Send OTP for Password Reset"]
    }

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            for event_name, description in template_event_description.items():
                q = 'UPDATE eg_notifications SET description = $1 WHERE event_name = $2 AND audience_name = $3;'
                await connection.execute(q, json.dumps(description), event_name, audience_name)
        
    print(">>> Data inserted successfully")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())