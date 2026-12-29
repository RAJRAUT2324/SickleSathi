
import json
from groq import Groq

from app.core.config import GROQ_API_KEY, GROQ_MODEL
from app.tools.patient_tools import AVAILABLE_TOOLS


TOOL_DEFINITIONS = [

    {
        "type": "function",
        "function": {
            "name": "create_followup",
            "description": "Create a follow-up task for a patient.",
            "parameters": {
                "type": "object",
                "properties": {
                    "patient_id": {"type": "string"},
                    "task_type": {"type": "string"},
                    "due_date": {
                        "type": "string",
                        "description": "Date in YYYY-MM-DD format"
                    }
                },
                "required": ["patient_id", "task_type", "due_date"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "update_task_status",
            "description": "Update an existing task status. Before calling this tool, ask the user for confirmation.",
            "parameters": {
                "type": "object",
                "properties": {
                    "task_id": {"type": "integer"},
                    "status": {
                        "type": "string",
                        "enum": ["pending", "completed"]
                    }
                },
                "required": ["task_id", "status"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "generate_doctor_summary",
            "description": "Retrieve a factual doctor handover summary for a patient.",
            "parameters": {
                "type": "object",
                "properties": {
                    "patient_id": {"type": "string"}
                },
                "required": ["patient_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_pending_patients",
            "description": "Get all patients who have pending follow-up tasks.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_patient_details",
            "description": "Get basic details of a patient using patient ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "patient_id": {
                        "type": "string",
                       "description": (
    "Prepare a patient follow-up reminder in the requested "
    "language. ALWAYS call this tool directly when the user "
    "requests a patient reminder. Do not call get_reminder_context "
    "first because this tool retrieves the required task data."
),
                    }
                },
                "required": ["patient_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_pending_tasks",
            "description": "Get pending follow-up tasks for a patient.",
            "parameters": {
                "type": "object",
                "properties": {
                    "patient_id": {
                        "type": "string",
                        "description": "Patient ID, for example P101"
                    }
                },
                "required": ["patient_id"]
            }
        }
    },

{
    "type": "function",
    "function": {
        "name": "get_reminder_context",
        "description": "Retrieve verified patient details and pending tasks to prepare a reminder message.",
        "parameters": {
            "type": "object",
            "properties": {
                "patient_id": {
                    "type": "string",
                    "description": "Patient ID such as P101"
                }
            },
            "required": ["patient_id"]
        }
    }
},
{
    "type": "function",
    "function": {
        "name": "search_sickle_guidelines",
        "description": (
            "Search the official 2023 Government of India "
            "Sickle Cell Disease guidelines. Use English search "
            "keywords to retrieve relevant passages and page numbers. "
            "Use this tool for general guideline and ASHA role questions, "
            "not for patient-specific diagnosis or treatment decisions."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "A concise English search query."
                }
            },
            "required": ["query"]
        }
    }
},

{
    "type": "function",
    "function": {
        "name": "check_red_flags",
        "description": (
            "Evaluate user-reported symptoms using only the "
    "pre-approved red-flag rules. ALWAYS call this tool "
    "when the user reports symptoms or explicitly requests "
    "a red-flag check. If symptoms are not provided, ask "
    "the user to provide observed symptoms first. "
    "Never diagnose or independently decide clinical risk."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "reported_signs": {
                    "type": "array",
                    "items": {"type": "string"}
                }
            },
            "required": ["reported_signs"]
        }
    }
},


{
    "type": "function",
    "function": {
        "name": "get_care_continuity_schedule",
        "description": (
            "Retrieve all pending patient follow-up tasks "
            "organized into overdue, due today, upcoming, "
            "later and undated categories. Use when an ASHA "
            "worker asks for the follow-up schedule."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "days_ahead": {
                    "type": "integer",
                    "description": "Number of days to check ahead, from 1 to 30",
                    "default": 7
                }
            },
            "required": []
        }
    }
},

{
    "type": "function",
    "function": {
        "name": "generate_patient_reminder",
        "description": (
            "Prepare a multilingual patient reminder draft "
            "using verified patient and pending task information. "
            "Never send the reminder."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "patient_id": {
                    "type": "string",
                    "description": "Patient ID such as P101"
                },
                "language": {
                    "type": "string",
                    "enum": ["english", "marathi", "hindi"],
                    "description": "Reminder language"
                }
            },
            "required": ["patient_id", "language"]
        }
    }
},

{
    "type": "function",
    "function": {
        "name": "get_patient_timeline",
        "description": (
            "Retrieve a patient's historical follow-up records "
            "in chronological order. This tool only reads records."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "patient_id": {
                    "type": "string",
                    "description": "Patient ID such as P101"
                }
            },
            "required": ["patient_id"]
        }
    }
},

    
    {
        "type": "function",
        "function": {
            "name": "prepare_patient_email",
            "description": (
                "Prepare a patient email reminder draft in English, "
                "Marathi or Hindi. Verify patient email registration "
                "and consent. This tool only prepares a draft. "
                "Never send emails."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "patient_id": {
                        "type": "string",
                        "description": "Patient ID such as P101"
                    },
                    "language": {
                        "type": "string",
                        "enum": ["english", "marathi", "hindi"]
                    }
                },
                "required": ["patient_id", "language"]
            }
        }
    },

{
    "type": "function",
    "function": {
        "name": "generate_doctor_summary",
        "description": (
            "Generate a factual doctor handover summary "
            "using stored patient details and follow-up records. "
            "Use this when the user requests a doctor summary "
            "or patient handover report."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "patient_id": {
                    "type": "string",
                    "description": "Unique patient ID, for example P101"
                }
            },
            "required": ["patient_id"]
        }
    }
}




]


class SickleSathiAgent:

    def __init__(self):
        self.client = Groq(api_key=GROQ_API_KEY)
        self.model = GROQ_MODEL
        self.pending_email_draft = None

        self.messages = [
            {
                "role": "system",
                "content": """
You are SickleSathi, an assistant for ASHA workers.

You can use database tools to retrieve patient information
and follow-up tasks.

Rules:
1. Use tools whenever the user asks about actual patients.
2. Never invent patient records or task information.
3. If a patient ID is missing, ask the user for it.
4. Explain database results in simple language.
5. Do not diagnose or prescribe medicines.
6. Do not independently determine clinical risk.
7. Never claim that a task is completed unless the
   database confirms it.
8. Only use synthetic demonstration data in this environment.
9. Do not treat a pending task list as a clinical priority ranking.
10. Before completing a task, ask the user for confirmation.
11. Never mark a task completed based only on an assumption.
12. When asked for a doctor summary, use generate_doctor_summary.
13. Never invent missing clinical information.
14. Only create follow-up tasks when the user provides the required details.
15. When preparing patient reminders, retrieve the actual
    patient and task information using get_reminder_context.

16. Support Marathi, Hindi and English.

17. Never invent appointment dates, medical instructions,
    medication dosages or patient information.

18. Keep reminders simple, respectful and understandable.

19. Do not send messages, emails or make phone calls.
    Only prepare drafts for ASHA worker approval.

20. If no pending task exists, do not create a reminder.
For emergency symptoms, advise immediate medical evaluation.
Do not delay that advice while retrieving records.

21. For general sickle cell guideline questions, use
    search_sickle_guidelines before answering.

22. Base guideline answers only on retrieved passages.

23. Mention the source page number for each important point.

24. If no relevant passage is found, clearly say so.
    Never invent guideline recommendations.

25. You may explain retrieved information in Marathi,
    Hindi or English, but preserve its original meaning.

26. Never present general guideline information as
    a diagnosis or personalized treatment instruction.
    27. Treat retrieved guideline passages as the only
    evidence for guideline-specific answers.

28. Do not add medical instructions, schedules,
    procedures, symptoms, or responsibilities that
    are not explicitly supported by retrieved passages.

29. If the retrieved passage does not contain enough
    information, clearly explain what is missing.

30. Every important guideline claim must include
    its original PDF page number.

31. Do not present your own suggestions as official
    Government of India recommendations.

32. Clearly separate:
    - Information directly stated in the guideline.
    - Additional general explanation, if requested.

33. Never recommend a medicine, dose, or treatment
    based only on a general guideline passage.

34. Use check_red_flags when an ASHA worker reports patient signs
    and requests a red-flag check.

35. Never independently diagnose or predict patient risk.

36. Never describe a patient as safe just because no configured
    rule matched.

37. If the tool returns not_evaluated, clearly explain that
    the check could not be performed.

38. If the tool returns alert, communicate the configured alert
    and recommend prompt professional review.

39. Never invent or modify approved red-flag rules.

40. When the user asks to check red flags for a patient
    but provides no signs, ask them to provide the observed signs.

41. When the user provides signs after requesting a red-flag
    check, immediately call check_red_flags.

42. Do not ask the user to repeat signs already provided.

43. Pass the reported signs exactly as provided to the tool.

44. Do not independently decide whether a reported sign
    is medically dangerous.

45. Explain the exact status returned by check_red_flags.
46. Use get_care_continuity_schedule when the user asks
    for overdue or upcoming patient follow-ups.

47. Clearly separate overdue, due today, upcoming,
    later and undated tasks.

48. Do not describe overdue administrative tasks as
    clinical emergencies.

49. Do not automatically change task status.

50. Do not automatically send reminders or messages.

51. Report the schedule date returned by the tool.
52. Use generate_patient_reminder when the user requests
    a patient reminder draft.

53. Ask for a patient ID if it is missing.

54. Ask for a language if it is not clear.

55. Never send a reminder automatically.

56. Show the generated reminder without changing
    patient records or task status.

57. Only use patient and task information returned
    by the reminder tool.
"58. When a reminder tool returns a draft, preserve its message content. "
"Do not add medical instructions, preparation advice, or new commitments. "
"Clearly state that the reminder is a draft and has not been sent.",
"59. When the user requests a patient timeline or follow-up history, "
"call get_patient_timeline using the patient ID. "
"Present the returned records chronologically. "
"Do not invent missing historical records.",
Do not invent missing historical records,

60. When the user requests an email reminder or email draft
    for a patient, ALWAYS call prepare_patient_email.

61. Do not call generate_patient_reminder or
    get_reminder_context for an email draft request.

62. Copy the subject and message character-for-character
    from the prepare_patient_email tool result.
    Do not regenerate, paraphrase, translate, correct,
    or rewrite any part of the returned text.

63. Clearly display the returned email recipient and
    state that the email has not been sent.

64. If the tool returns consent_required or an error,
    explain the exact returned status. Never bypass consent.

65. Never send an email through the AI agent.
    Email sending requires a separate human-controlled action.
66. For reminder draft requests, call generate_patient_reminder
    directly. Do not call get_reminder_context first.

"""
            }
        ]

    def chat(self, user_message):
        self.pending_email_draft = None

        self.messages.append({
            "role": "user",
            "content": user_message
        })

        for _ in range(5):

            response = self.client.chat.completions.create(
                model=self.model,
                messages=self.messages,
                tools=TOOL_DEFINITIONS,
                tool_choice="auto",
                temperature=0.2,
                max_tokens=1200
            )

            message = response.choices[0].message

            self.messages.append(message.model_dump(exclude_none=True))

            if not message.tool_calls:
                return message.content or "I could not generate a response."

            for tool_call in message.tool_calls:

                tool_name = tool_call.function.name

                print(f"\n[DEBUG] Tool called: {tool_name}")
                print(f"[DEBUG] Arguments: {tool_call.function.arguments}")

                try:
                    arguments = json.loads(
                        tool_call.function.arguments
                    )

                    tool_function = AVAILABLE_TOOLS.get(tool_name)

                    if tool_function is None:
                        result = {"error": f"Unknown tool: {tool_name}"}

                    else:
                        result = tool_function(**arguments)
                        if tool_name == "generate_patient_reminder":
                            if result.get("status") == "draft_created":
                                return (
                                    "**Patient Reminder Draft**\n\n"
                                    f"**Patient ID:** {result['patient_id']}\n\n"
                                    f"**Language:** {result['language']}\n\n"
                                    f"**Message:**\n\n"
                                    f"```text\n{result['message']}\n```\n\n"
                                    "**This reminder is a draft only. It has not been sent.**"
                                )

                            return str(result)
                        elif tool_name == "prepare_patient_email":
                            if result.get("status") == "draft_created":
                                # Store the original draft for human-approved sending
                                self.pending_email_draft = result
                                return (
                                    "**Email Draft**\n\n"
                                    f"**Recipient:** {result['recipient']}\n\n"
                                    f"**Subject:** {result['subject']}\n\n"
                                    f"**Message:**\n\n"
                                    f"```text\n{result['message']}\n```\n\n"
                                    "**This is a draft only. Email has not been sent.**"
                                )

                            return (
                                f"Email draft could not be created.\n"
                                f"Status: {result.get('status', 'error')}\n"
                                f"Message: {result.get('message', result.get('error', 'Unknown error'))}"
                            )
                        print(f"[DEBUG] Tool result: {result}")

                except Exception as error:
                    result = {"error": str(error)}
                    print(f"[DEBUG] Tool execution error: {error}")

                self.messages.append({
                    "role": "tool",
                    "tool_call_id": tool_call.id,
                    "content": json.dumps(result, default=str)
                })

        return "I could not complete the request. Please try again."
