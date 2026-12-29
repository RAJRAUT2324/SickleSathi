
from app.database.connection import get_db


def get_reminder_context(patient_id):
    """Retrieve verified patient and pending-task information."""

    db = get_db()

    patient = db.execute("""
        SELECT patient_id, name, age, village
        FROM patients
        WHERE patient_id = ?
    """, (patient_id,)).fetchone()

    if patient is None:
        return {"error": "Patient not found"}

    tasks = db.execute("""
        SELECT task_id, task_type, due_date
        FROM followup_tasks
        WHERE patient_id = ?
        AND status = 'pending'
        ORDER BY due_date
    """, (patient_id,)).fetchall()

    if not tasks:
        return {
            "patient": dict(patient),
            "tasks": [],
            "message": "No pending tasks found."
        }

    return {
        "patient": dict(patient),
        "tasks": [dict(task) for task in tasks]
    }
