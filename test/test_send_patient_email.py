
from app.tools.email_tools import (
    prepare_patient_email,
    send_patient_email
)

print("SickleSathi Email Sending Test")

patient_id = input("Enter patient ID: ").strip()
language = input("Enter language: ").strip().lower()

# Prepare email draft
draft = prepare_patient_email(patient_id, language)

print("\nEMAIL DRAFT:")
print(draft)

if draft.get("status") != "draft_created":
    print("\nEmail cannot be sent.")
    raise SystemExit

# Human confirmation
confirmation = input(
    "\nReview the draft above. Type SEND to authorize sending: "
).strip()

if confirmation != "SEND":
    print("\nSending cancelled. No email was sent.")
    raise SystemExit

# Send only after confirmation
result = send_patient_email(draft, confirmed=True)

print("\nEMAIL SENDING RESULT:")
print(result)
