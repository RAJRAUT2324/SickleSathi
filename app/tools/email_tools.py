
import os
import smtplib
from pathlib import Path
from email.message import EmailMessage
from dotenv import load_dotenv


# Load the existing project .env file
ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ENV_PATH)


def send_test_email(recipient_email):
    """Send a non-sensitive test email to verify Gmail SMTP."""

    sender_email = os.getenv("EMAIL_HOST_USER")
    sender_password = os.getenv("EMAIL_HOST_PASSWORD")

    if not sender_email or not sender_password:
        return {
            "status": "error",
            "message": "Email configuration is missing."
        }

    recipient_email = recipient_email.strip()

    if (
        "@" not in recipient_email
        or "." not in recipient_email.split("@")[-1]
        or " " in recipient_email
    ):
        return {
            "status": "error",
            "message": "Invalid recipient email address."
        }

    email = EmailMessage()
    email["Subject"] = "SickleSathi Email Integration Test"
    email["From"] = sender_email
    email["To"] = recipient_email

    email.set_content(
        "Hello,\n\n"
        "This is a test email from the SickleSathi AI Agent.\n\n"
        "Gmail SMTP integration is working successfully.\n\n"
        "Thank you."
    )

    try:
        with smtplib.SMTP_SSL(
            "smtp.gmail.com", 465, timeout=20
        ) as server:
            server.login(sender_email, sender_password)
            server.send_message(email)

        return {
            "status": "success",
            "message": "Test email sent successfully.",
            "recipient": recipient_email
        }

    except (smtplib.SMTPException, OSError) as error:
        return {
            "status": "error",
            "message": f"Email sending failed: {error}"
        }


from app.database.connection import get_db


def prepare_patient_email(patient_id, language="english"):
    """Prepare a patient email without sending it."""

    db = get_db()

    patient = db.execute(
        """
        SELECT patient_id, name, email, email_consent
        FROM patients
        WHERE patient_id = ?
        """,
        (patient_id,)
    ).fetchone()

    if patient is None:
        return {
            "status": "error",
            "message": "Patient not found."
        }

    patient = dict(patient)

    if not patient["email"]:
        return {
            "status": "error",
            "message": "Patient email address is not registered."
        }

    if patient["email_consent"] != 1:
        return {
            "status": "consent_required",
            "message": "Patient has not consented to email reminders."
        }

    from app.tools.message_tools import generate_patient_reminder

    reminder = generate_patient_reminder(patient_id, language)

    if reminder.get("status") != "draft_created":
        return {
            "status": "error",
            "message": reminder.get(
                "message", "Could not generate reminder."
            )
        }

    subjects = {
        "english": "SickleSathi - Follow-up Reminder",
        "marathi": "सिकलसाथी - फॉलो-अप स्मरणपत्र",
        "hindi": "सिकलसाथी - फॉलो-अप अनुस्मारक"
    }

    # Keep ordinary email content minimal.
    bodies = {
        "english": (
            f"Hello {patient['name']},\n\n"
            "This is a reminder to contact your ASHA worker "
            "regarding your pending follow-up.\n\n"
            "Thank you,\nSickleSathi Team"
        ),
        "marathi": (
            f"नमस्कार {patient['name']},\n\n"
            "आपल्या प्रलंबित फॉलो-अपबद्दल अधिक माहितीसाठी "
            "कृपया आपल्या आशा सेविकेशी संपर्क साधा.\n\n"
            "धन्यवाद,\nSickleSathi टीम"
        ),
        "hindi": (
            f"नमस्ते {patient['name']},\n\n"
            "अपने लंबित फॉलो-अप की जानकारी के लिए "
            "कृपया अपनी आशा कार्यकर्ता से संपर्क करें।\n\n"
            "धन्यवाद,\nSickleSathi टीम"
        )
    }

    language = language.lower()

    if language not in subjects:
        return {
            "status": "error",
            "message": "Unsupported language."
        }

    return {
        "status": "draft_created",
        "patient_id": patient_id,
        "recipient": patient["email"],
        "subject": subjects[language],
        "message": bodies[language],
        "sent": False,
        "requires_user_confirmation": True
    }



def send_patient_email(email_draft, confirmed=False):
    """Send an approved email draft after explicit human confirmation."""

    if confirmed is not True:
        return {
            "status": "confirmation_required",
            "message": "Human confirmation is required before sending."
        }

    if not isinstance(email_draft, dict):
        return {
            "status": "error",
            "message": "Invalid email draft."
        }

    if email_draft.get("status") != "draft_created":
        return {
            "status": "error",
            "message": "Only a valid prepared draft can be sent."
        }

    recipient = email_draft.get("recipient", "").strip()
    subject = email_draft.get("subject", "")
    message = email_draft.get("message", "")

    if not recipient or "@" not in recipient:
        return {"status": "error", "message": "Invalid recipient email."}

    if not subject or not message:
        return {"status": "error", "message": "Email subject or message is missing."}

    sender_email = os.getenv("EMAIL_HOST_USER")
    sender_password = os.getenv("EMAIL_HOST_PASSWORD")

    if not sender_email or not sender_password:
        return {"status": "error", "message": "Email configuration is missing."}

    email = EmailMessage()
    email["Subject"] = subject
    email["From"] = sender_email
    email["To"] = recipient
    email.set_content(message)

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=20) as server:
            server.login(sender_email, sender_password)
            server.send_message(email)

        return {
            "status": "success",
            "message": "Email sent successfully.",
            "recipient": recipient,
            "sent": True
        }

    except (smtplib.SMTPException, OSError):
        return {
            "status": "error",
            "message": "Email sending failed. Check SMTP configuration."
        }
