from app.database.connection import (
    check_database,
    close_database
)

from app.agent.chat_agent import SickleSathiAgent
from app.tools.email_tools import send_patient_email

def main():

    print("\n===================================")
    print("       SICKLESATHI AI AGENT")
    print("===================================\n")

    if not check_database():
        print("Please start MongoDB before running the agent.")
        return

    try:
        agent = SickleSathiAgent()

        print("\nAgent initialized successfully!")
        print("Type 'exit' to stop.\n")

        while True:
            user_input = input("You: ").strip()

            if user_input.lower() in ["exit", "quit"]:
                print("SickleSathi Agent stopped.")
                break

            if not user_input:
                continue

            try:
                response = agent.chat(user_input)
                print(f"\nSickleSathi: {response}\n")

                # Check whether an email draft is waiting for approval
                if agent.pending_email_draft:

                    confirmation = input(
                        "\nType SEND to send this email or CANCEL to stop: "
                    ).strip()

                    if confirmation == "SEND":

                        result = send_patient_email(
                            agent.pending_email_draft,
                            confirmed=True
                        )

                        if result.get("status") == "success":
                            print("\nEmail sent successfully!")
                        else:
                            print("\nEmail sending failed:")
                            print(result)

                    else:
                        print("\nEmail sending cancelled. No email was sent.")

                    # Clear the draft after confirmation or cancellation
                    agent.pending_email_draft = None

            except Exception as error:
                print(f"\nAgent error: {error}\n")

    finally:
        close_database()


if __name__ == "__main__":
    main()