
from app.database.connection import check_database
from app.tools.email_tools import prepare_patient_email
from app.tools.email_tools import send_patient_email

if __name__ == "__main__":
    check_database()

    patient_id = input("Enter patient ID: ")
    language = input("Enter language (english/marathi/hindi): ")

    result = prepare_patient_email(patient_id, language)

    print("\nPATIENT EMAIL RESULT")
    print(result)

print("\nTEST: Email sending without confirmation")

result = send_patient_email(
    {
        "status": "draft_created",
        "recipient": "rautg7230@gmail.com",
        "subject": "Test",
        "message": "SickleSathi test"
    }
)

print(result)
