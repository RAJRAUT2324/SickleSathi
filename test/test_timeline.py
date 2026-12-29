
from app.database.connection import check_database
from app.tools.timeline_tools import get_patient_timeline


def test_patient_timeline():
    check_database()

    result = get_patient_timeline("P101")

    print("\nPATIENT TIMELINE")
    print(result)

    assert result["status"] == "success"
    assert result["patient"]["patient_id"] == "P101"
    assert isinstance(result["timeline"], list)

    print("\nTimeline test passed!")


if __name__ == "__main__":
    test_patient_timeline()
