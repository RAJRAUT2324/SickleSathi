
from app.tools.reminder_tools import get_reminder_context


def generate_patient_reminder(patient_id, language="english"):

    supported_languages = ["english", "marathi", "hindi"]

    if language.lower() not in supported_languages:
        return {
            "status": "error",
            "message": "Supported languages: English, Marathi, Hindi."
        }

    context = get_reminder_context(patient_id)

    if context.get("error"):
        return {
            "status": "error",
            "message": context["error"]
        }

    tasks = context.get("tasks", [])

    if not tasks:
        return {
            "status": "no_pending_tasks",
            "message": "No reminder is required."
        }

    patient = context["patient"]
    patient_name = patient["name"]

    task_details = "\n".join(
        f"- {task['task_type']} (Due: {task['due_date']})"
        for task in tasks
    )

    templates = {
        "english": (
            f"Hello {patient_name},\n\n"
            f"You have the following pending follow-up tasks:\n"
            f"{task_details}\n\n"
            "Please contact your ASHA worker to confirm "
            "the next steps and appointment details.\n\n"
            "Thank you."
        ),

        "marathi": (
            f"नमस्कार {patient_name},\n\n"
            f"आपली खालील फॉलो-अप कामे प्रलंबित आहेत:\n"
            f"{task_details}\n\n"
            "पुढील माहिती आणि भेटीची तारीख निश्चित करण्यासाठी "
            "कृपया आपल्या आशा सेविकेशी संपर्क साधा.\n\n"
            "धन्यवाद."
        ),

        "hindi": (
            f"नमस्ते {patient_name},\n\n"
            f"आपके निम्नलिखित फॉलो-अप कार्य लंबित हैं:\n"
            f"{task_details}\n\n"
            "अगले कदम और मुलाकात की तारीख की जानकारी के लिए "
            "कृपया अपनी आशा कार्यकर्ता से संपर्क करें।\n\n"
            "धन्यवाद।"
        )
    }

    return {
        "status": "draft_created",
        "patient_id": patient_id,
        "language": language.lower(),
        "message": templates[language.lower()],
        "sent": False
    }
