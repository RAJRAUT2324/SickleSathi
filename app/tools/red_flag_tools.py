
from app.tools.red_flag_rules import APPROVED_RED_FLAG_RULES


def check_red_flags(reported_signs):
    """
    Compare reported signs with clinically approved rules.

    This function does not diagnose or predict medical risk.
    """

    if not isinstance(reported_signs, list) or not reported_signs:
        return {
            "status": "not_evaluated",
            "message": "No reported signs were provided."
        }

    if not APPROVED_RED_FLAG_RULES:
        return {
            "status": "not_evaluated",
            "message": (
                "No clinically approved red-flag rules "
                "are configured. A medical professional "
                "must review the reported signs."
            )
        }

    matched_alerts = []

    normalized_signs = {
        sign.strip().casefold()
        for sign in reported_signs
        if isinstance(sign, str) and sign.strip()
    }

    for rule in APPROVED_RED_FLAG_RULES:
        approved_sign = rule["reported_sign"].strip().casefold()

        if approved_sign in normalized_signs:
            matched_alerts.append({
                "rule_id": rule["rule_id"],
                "alert": rule["alert_message"],
                "source": rule["source"],
                "source_page": rule["source_page"]
            })

    if matched_alerts:
        return {
            "status": "alert",
            "message": "A configured warning-sign rule matched.",
            "alerts": matched_alerts,
            "action": "Seek prompt review by a qualified medical professional."
        }

    return {
        "status": "no_configured_match",
        "message": (
            "No configured rule matched the reported signs. "
            "This does not establish that the patient is safe."
        ),
        "alerts": []
    }
