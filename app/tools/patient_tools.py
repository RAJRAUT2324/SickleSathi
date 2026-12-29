
from app.database.connection import get_db
from knowledge.retriever import search_guidelines
from datetime import date, datetime
from app.tools.red_flag_tools import check_red_flags
from app.tools.reminder_tools import get_reminder_context
from app.tools.scheduler_tools import get_care_continuity_schedule
from app.tools.message_tools import generate_patient_reminder
from app.tools.message_tools import generate_patient_reminder
from app.tools.timeline_tools import get_patient_timeline
from app.tools.email_tools import prepare_patient_email
def create_followup(patient_id, task_type, due_date):
    """Create a follow-up task for an existing patient."""

    db = get_db()

    patient = db.execute(
        "SELECT patient_id FROM patients WHERE patient_id = ?",
        (patient_id,)
    ).fetchone()

    if patient is None:
        return {"error": "Patient not found"}

    try:
        due = datetime.strptime(due_date, "%Y-%m-%d").date()
    except ValueError:
        return {"error": "Date must use YYYY-MM-DD format"}

    if due < date.today():
        return {"error": "Due date cannot be in the past"}

    cursor = db.execute("""
        INSERT INTO followup_tasks
        (patient_id, task_type, due_date, status)
        VALUES (?, ?, ?, 'pending')
    """, (patient_id, task_type, due_date))

    db.commit()

    return {
        "success": True,
        "message": "Follow-up task created successfully",
        "task_id": cursor.lastrowid,
        "patient_id": patient_id,
        "task_type": task_type,
        "due_date": due_date,
        "status": "pending"
    }


def update_task_status(task_id, status):
    """Update a task only after explicit terminal confirmation."""

    db = get_db()

    if status not in ["pending", "completed"]:
        return {"error": "Invalid task status"}

    task = db.execute("""
        SELECT task_id, patient_id, task_type, status
        FROM followup_tasks
        WHERE task_id = ?
    """, (task_id,)).fetchone()

    if task is None:
        return {"error": "Task not found"}

    if task["status"] == status:
        return {"message": "Task already has this status"}

    if status == "completed":
        print("\nTASK COMPLETION APPROVAL")
        print(f"Patient: {task['patient_id']}")
        print(f"Task: {task['task_type']}")
        print(f"Task ID: {task_id}")

        confirmation = input(
            "Has this task actually been completed? Type YES to confirm: "
        ).strip()

        if confirmation != "YES":
            return {"message": "Task status was not changed"}

    db.execute("""
        UPDATE followup_tasks
        SET status = ?
        WHERE task_id = ?
    """, (status, task_id))

    db.commit()

    return {
        "success": True,
        "task_id": task_id,
        "new_status": status
    }


def generate_doctor_summary(patient_id):
    """Generate a factual doctor handover summary from stored records."""

    db = get_db()

    patient = db.execute("""
        SELECT patient_id, name, age, village
        FROM patients
        WHERE patient_id = ?
    """, (patient_id,)).fetchone()

    if patient is None:
        return {
            "status": "error",
            "message": "Patient not found."
        }

    tasks = db.execute("""
        SELECT task_id, task_type, due_date, status
        FROM followup_tasks
        WHERE patient_id = ?
        ORDER BY due_date
    """, (patient_id,)).fetchall()

    pending_tasks = [
        dict(task) for task in tasks
        if task["status"] == "pending"
    ]

    completed_tasks = [
        dict(task) for task in tasks
        if task["status"] == "completed"
    ]

    patient_data = dict(patient)

    missing_information = []

    if not patient_data.get("age"):
        missing_information.append("Age not recorded")

    if not patient_data.get("village"):
        missing_information.append("Village not recorded")

    return {
        "status": "success",
        "patient": patient_data,
        "total_tasks": len(tasks),
        "pending_task_count": len(pending_tasks),
        "completed_task_count": len(completed_tasks),
        "pending_tasks": pending_tasks,
        "completed_tasks": completed_tasks,
        "missing_information": missing_information,
        "note": (
            "This summary contains only recorded information. "
            "It is not a diagnosis or clinical risk assessment. "
            "A healthcare professional must perform clinical assessment."
        )
    }



def get_pending_patients():
    """Retrieve patients with pending follow-up tasks."""

    db = get_db()

    rows = db.execute("""
        SELECT
            p.patient_id,
            p.name,
            p.age,
            p.village,
            COUNT(t.task_id) AS pending_tasks
        FROM patients p
        INNER JOIN followup_tasks t
            ON p.patient_id = t.patient_id
        WHERE t.status = 'pending'
        GROUP BY p.patient_id
        ORDER BY p.patient_id
    """).fetchall()

    return [dict(row) for row in rows]


def get_patient_details(patient_id):
    """Retrieve basic patient information."""

    db = get_db()

    row = db.execute("""
        SELECT patient_id, name, age, village, phone
        FROM patients
        WHERE patient_id = ?
    """, (patient_id,)).fetchone()

    if row is None:
        return {"error": "Patient not found"}

    return dict(row)


def get_pending_tasks(patient_id):
    """Retrieve pending tasks for a patient."""

    db = get_db()

    patient = db.execute("""
        SELECT patient_id
        FROM patients
        WHERE patient_id = ?
    """, (patient_id,)).fetchone()

    if patient is None:
        return {"error": "Patient not found"}

    rows = db.execute("""
        SELECT task_id, task_type, due_date, status
        FROM followup_tasks
        WHERE patient_id = ?
        AND status = 'pending'
        ORDER BY due_date
    """, (patient_id,)).fetchall()

    return [dict(row) for row in rows]

def search_sickle_guidelines(query):
    """Search the official Sickle Cell Disease guideline."""

    if not query or not query.strip():
        return {"error": "Please provide a guideline question."}

    results = search_guidelines(query, top_k=3)

    if not results:
        return {
            "found": False,
            "message": "No relevant passage found in the guideline."
        }

    return {
        "found": True,
        "source": "Government of India, National Sickle Cell Anaemia Elimination Mission Guidelines, 2023",
        "results": [
            {
                "page": result["page"],
                "text": result["text"]
            }
            for result in results
        ]
    }
AVAILABLE_TOOLS = {
    "get_pending_patients": get_pending_patients,
    "get_patient_details": get_patient_details,
    "get_pending_tasks": get_pending_tasks,
    "create_followup": create_followup,
    "update_task_status": update_task_status,
    "generate_doctor_summary": generate_doctor_summary,
    "get_reminder_context": get_reminder_context,
    "search_sickle_guidelines": search_sickle_guidelines,
    "check_red_flags": check_red_flags,
    "get_care_continuity_schedule": get_care_continuity_schedule,
    "generate_patient_reminder": generate_patient_reminder,
    "get_patient_timeline": get_patient_timeline,
    "prepare_patient_email": prepare_patient_email,
    "generate_doctor_summary": generate_doctor_summary,
    

}

