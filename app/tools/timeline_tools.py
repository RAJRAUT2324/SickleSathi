
from app.database.connection import get_db


def get_patient_timeline(patient_id):
    db = get_db()

    # Check whether patient exists
    patient = db.execute(
        """
        SELECT patient_id, name, age, village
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

    # Retrieve all follow-up records
    tasks = db.execute(
        """
        SELECT task_id, task_type, due_date, status
        FROM followup_tasks
        WHERE patient_id = ?
        ORDER BY
            CASE WHEN due_date IS NULL THEN 1 ELSE 0 END,
            due_date ASC,
            task_id ASC
        """,
        (patient_id,)
    ).fetchall()

    return {
        "status": "success",
        "patient": dict(patient),
        "timeline": [dict(task) for task in tasks],
        "total_records": len(tasks)
    }
