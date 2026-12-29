from app.tools.message_tools import generate_patient_reminder


print("\nENGLISH REMINDER")
print(generate_patient_reminder("P101", "english"))

print("\nMARATHI REMINDER")
print(generate_patient_reminder("P101", "marathi"))

print("\nHINDI REMINDER")
print(generate_patient_reminder("P101", "hindi"))