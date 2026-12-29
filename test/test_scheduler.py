
from app.tools.scheduler_tools import get_care_continuity_schedule


def run_test():
    result = get_care_continuity_schedule(days_ahead=7)

    print("\nCARE CONTINUITY SCHEDULER")
    print("========================")

    print("Status:", result["status"])
    print("Checked date:", result["checked_date"])
    print("Total pending tasks:", result["total_pending_tasks"])

    for category, tasks in result["schedule"].items():
        print(f"\n{category.upper()}:")

        if not tasks:
            print("No tasks found.")
            continue

        for task in tasks:
            print(
                f"Patient: {task['patient_id']} | "
                f"Name: {task['name']} | "
                f"Task: {task['task_type']} | "
                f"Due: {task['due_date']}"
            )


if __name__ == "__main__":
    run_test()
