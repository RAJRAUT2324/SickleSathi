
import sys
from pathlib import Path

# Add project root to Python import path
PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from app.database.connection import check_database, close_database
from app.tools.patient_tools import (
    get_pending_patients,
    get_patient_details,
    get_pending_tasks
)


if __name__ == "__main__":

    print("\n===== DATABASE TOOL TEST =====\n")

    if check_database():
        try:
            print("1. PENDING PATIENTS")
            print(get_pending_patients())

            print("\n2. PATIENT P101 DETAILS")
            print(get_patient_details("P101"))

            print("\n3. PENDING TASKS FOR P101")
            print(get_pending_tasks("P101"))

        except Exception as error:
            print("\nTOOL ERROR:", repr(error))

        finally:
            close_database()
