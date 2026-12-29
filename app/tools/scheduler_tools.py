
from datetime import date, timedelta
from app.database.connection import get_db


def get_care_continuity_schedule(days_ahead=7):
    """
    Organize pending follow-up tasks by due date.

    This tool does not make clinical priority decisions.
    """

    if not isinstance(days_ahead, int) or not 1 <= days_ahead <= 30:
        return {
            "status": "error",
            "message": "days_ahead must be between 1 and 30."
        }

    db = get_db()

    rows = db.execute("""
        SELECT
            p.patient_id,
            p.name,
            p.village,
            t.task_id,
            t.task_type,
            t.due_date,
            t.status
        FROM followup_tasks t
        JOIN patients p
            ON p.patient_id = t.patient_id
        WHERE t.status = 'pending'
        ORDER BY t.due_date
    """).fetchall()

    today = date.today()
    upcoming_limit = today + timedelta(days=days_ahead)

    schedule = {
        "overdue": [],
        "due_today": [],
        "upcoming": [],
        "later": [],
        "undated": []
    }

    for row in rows:
        task = dict(row)

        if not task["due_date"]:
            schedule["undated"].append(task)
            continue

        try:
            due_date = date.fromisoformat(task["due_date"])
        except ValueError:
            schedule["undated"].append(task)
            continue

        if due_date < today:
            schedule["overdue"].append(task)

        elif due_date == today:
            schedule["due_today"].append(task)

        elif due_date <= upcoming_limit:
            schedule["upcoming"].append(task)

        else:
            schedule["later"].append(task)

    return {
        "status": "success",
        "checked_date": today.isoformat(),
        "upcoming_window_days": days_ahead,
        "total_pending_tasks": len(rows),
        "schedule": schedule
    }
