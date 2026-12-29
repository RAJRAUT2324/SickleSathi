
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parents[2] / "sicklesathi_temp.db"

connection = None
db = None


def check_database():
    global connection, db

    try:
        if connection is None:
            connection = sqlite3.connect(DB_PATH)
            connection.row_factory = sqlite3.Row

        db = connection

        db.execute("PRAGMA foreign_keys = ON")

        db.execute("""
            CREATE TABLE IF NOT EXISTS patients (
                patient_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                age INTEGER,
                village TEXT,
                phone TEXT
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS followup_tasks (
                task_id INTEGER PRIMARY KEY AUTOINCREMENT,
                patient_id TEXT NOT NULL,
                task_type TEXT NOT NULL,
                due_date TEXT,
                status TEXT DEFAULT 'pending',
                FOREIGN KEY(patient_id) REFERENCES patients(patient_id)
            )
        """)
        db.execute("PRAGMA foreign_keys = ON")


        # Safely add email fields to existing patient records
        existing_columns = {
            row["name"]
            for row in db.execute(
                "PRAGMA table_info(patients)"
            ).fetchall()
        }

        if "email" not in existing_columns:
            db.execute(
                "ALTER TABLE patients ADD COLUMN email TEXT"
            )

        if "email_consent" not in existing_columns:
            db.execute(
                """
                ALTER TABLE patients
                ADD COLUMN email_consent INTEGER NOT NULL DEFAULT 0
                """
            )

        db.commit()

        print("SQLite connected successfully!")
        print(f"Database: {DB_PATH.name}")

        return True

    except sqlite3.Error as error:
        print(f"Database connection failed: {error}")
        return False


def get_db():
    global connection

    if connection is None:
        check_database()

    return connection


def close_database():
    global connection, db

    if connection is not None:
        connection.close()

    connection = None
    db = None
