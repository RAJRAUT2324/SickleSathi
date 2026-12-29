
"""
Red-flag rules configuration.

IMPORTANT:
Only add rules approved by a qualified medical professional
or taken from an applicable official clinical guideline.
"""

APPROVED_RED_FLAG_RULES = []

# Expected rule format after clinical validation:
#
# {
#     "rule_id": "RF001",
#     "reported_sign": "exact approved sign",
#     "alert_message": "approved alert message",
#     "source": "Guideline or clinical protocol",
#     "source_page": 0
# }
