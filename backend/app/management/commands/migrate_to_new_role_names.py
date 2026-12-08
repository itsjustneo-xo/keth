from django.core.management.base import BaseCommand
from django.db import transaction

from app.models import Profile


class Command(BaseCommand):
    help = "Migrate old role names to new role names"

    ROLE_MAPPINGS = {
        "WORKER": "RESOURCE",
        "PROJECT_ADMIN": "PROJECT_MANAGER",
    }

    @transaction.atomic
    def handle(self, *args, **options):
        total_updated = 0

        for old_role, new_role in self.ROLE_MAPPINGS.items():
            updated_count = Profile.objects.filter(role=old_role).update(role=new_role)

            total_updated += updated_count

            self.stdout.write(
                self.style.SUCCESS(
                    f"Updated {updated_count} profiles: " f"{old_role} -> {new_role}"
                )
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Role migration completed. Total profiles updated: {total_updated}"
            )
        )
