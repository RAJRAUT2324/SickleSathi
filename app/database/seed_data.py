
from app.database.connection import check_database, close_database
from app.database import connection as database


def seed_data():

    if not check_database():
        return

    patients = [
        ("P101", "Demo Patient 1", 12, "Amravati", "0000000001"),
        ("P102", "Demo Patient 2", 20, "Wardha", "0000000002"),
        ("P103", "Demo Patient 3", 8, "Yavatmal", "0000000003"),
    ]

    tasks = [
        ("P101", "Routine follow-up", "2026-12-20", "pending"),
        ("P101", "CBC test reminder", "2026-12-30", "pending"),
        ("P102", "Routine follow-up", "2026-12-25", "completed"),
        ("P103", "Vaccination follow-up", "2026-12-22", "pending"),
    ]

    try:
        database.db.executemany("""
            INSERT OR IGNORE INTO patients
            (patient_id, name, age, village, phone)
            VALUES (?, ?, ?, ?, ?)
        """, patients)

        database.db.executemany("""
            INSERT INTO followup_tasks
            (patient_id, task_type, due_date, status)
            SELECT ?, ?, ?, ?
            WHERE NOT EXISTS (
                SELECT 1 FROM followup_tasks
                WHERE patient_id = ?
                AND task_type = ?
                AND due_date = ?
            )
        """, [
            (*task, task[0], task[1], task[2])
            for task in tasks
        ])

        database.db.executemany
        database.db.commit()

        print("Synthetic patient data inserted successfully!")

    except Exception as error:
        print(f"Seed error: {error}")

    finally:
        close_database()


if __name__ == "__main__":
    seed_data()
