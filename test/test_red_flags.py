
from app.tools.red_flag_tools import check_red_flags


def run_tests():
    print("\nTEST 1: No signs provided")
    print(check_red_flags([]))

    print("\nTEST 2: Signs reported, but no approved rules")
    print(check_red_flags(["example reported sign"]))


if __name__ == "__main__":
    run_tests()
