
from app.tools.email_tools import send_test_email


if __name__ == "__main__":
    recipient = input("Enter your own test Gmail address: ")

    print("\nSending test email...")

    result = send_test_email(recipient)

    print("\nEMAIL TEST RESULT")
    print(result)
