# app/admin.py
from django.contrib import admin
from django.utils.html import format_html
from auditlog.models import LogEntry
from auditlog.admin import LogEntryAdmin

# 1. Unregister django-auditlog's default buggy admin
admin.site.unregister(LogEntry)

# 2. Register a safe custom Admin that handles M2M dictionaries without throwing KeyError
@admin.register(LogEntry)
class CustomLogEntryAdmin(LogEntryAdmin):
    list_display = [
        "created",
        "resource_url",
        "action",
        "exact_changes_display",  # <── Replaces the buggy changes_str / msg_short column
        "user_url",
    ]

    def exact_changes_display(self, obj):
        """
        Safely renders exact before-and-after values for normal fields
        AND Many-to-Many assignment changes without triggering KeyError.
        """
        if not obj.changes_dict:
            return "-"

        lines = []
        for field, diff in obj.changes_dict.items():
            # Case 1: Standard Field -> diff is a list/tuple: [old_value, new_value]
            if isinstance(diff, (list, tuple)) and len(diff) == 2:
                old_val, new_val = diff[0], diff[1]
                lines.append(
                    f"<span style='color: #888;'>{field}:</span> "
                    f"<del style='color: #E53E3E;'>{old_val}</del> "
                    f"<b>➔</b> "
                    f"<b style='color: #38A169;'>{new_val}</b>"
                )
            # Case 2: Many-to-Many Field -> diff is a dictionary e.g. {"type": "m2m", ...}
            elif isinstance(diff, dict):
                operation = diff.get("operation", "changed")
                objects = ", ".join(str(item) for item in diff.get("objects", []))
                color = "#38A169" if operation == "add" else "#E53E3E"
                lines.append(
                    f"<span style='color: #888;'>{field} ({operation}):</span> "
                    f"<b style='color: {color};'>{objects}</b>"
                )
            # Case 3: Fallback for any other format
            else:
                lines.append(f"<b>{field}:</b> {diff}")

        return format_html("<br>".join(lines))

    exact_changes_display.short_description = "Exact Changes (Old ➔ New)"