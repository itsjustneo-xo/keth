from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

from app.models import (
    Profile,
    Project,
    ProjectStatus,
    Role,
    Task,
    TaskCategory,
    TaskStatus,
)


class Command(BaseCommand):
    help = "Create deterministic seed data for local development"

    def handle(self, *args, **options):
        users = [
            {
                "username": "aarav",
                "email": "aarav@mockup.local",
                "first_name": "Aarav",
                "last_name": "Singh",
                "role": Role.SUPER_ADMIN,
            },
            {
                "username": "priya",
                "email": "priya@mockup.local",
                "first_name": "Priya",
                "last_name": "Nair",
                "role": Role.PROJECT_MANAGER,
            },
            {
                "username": "rahul",
                "email": "rahul@mockup.local",
                "first_name": "Rahul",
                "last_name": "Mehta",
                "role": Role.RESOURCE,
            },
            {
                "username": "nina",
                "email": "nina@mockup.local",
                "first_name": "Nina",
                "last_name": "Das",
                "role": Role.RESOURCE,
            },
        ]

        created_users = {}
        for item in users:
            role = item.pop("role")
            user, _ = User.objects.update_or_create(
                username=item["username"], defaults=item
            )
            user.set_password("Password@123")
            user.is_staff = role == Role.SUPER_ADMIN
            user.is_superuser = role == Role.SUPER_ADMIN
            user.is_active = True
            user.save()
            Profile.objects.update_or_create(user=user, defaults={"role": role})
            created_users[user.username] = user

        p1, _ = Project.objects.update_or_create(
            name="Finance Ticket Revamp",
            defaults={
                "description": "Modernize the finance ticketing system with improved UI and workflow automation.",
                "status": ProjectStatus.ACTIVE,
                "created_by": created_users["priya"],
                "lead": created_users["priya"],
            },
        )
        p1.members.set(
            [created_users["priya"], created_users["rahul"], created_users["nina"]]
        )

        p2, _ = Project.objects.update_or_create(
            name="SLA Automation",
            defaults={
                "description": "Implement automated SLA tracking and escalation rules for service tickets.",
                "status": ProjectStatus.ACTIVE,
                "created_by": created_users["aarav"],
                "lead": created_users["aarav"],
            },
        )
        p2.members.set([created_users["aarav"], created_users["rahul"]])

        Task.objects.update_or_create(
            project=p1,
            title="Design role matrix screen",
            defaults={
                "description": "Create UI mockups for RBAC role assignment and mapping.",
                "category": TaskCategory.NEW_DEVELOPMENT,
                "status": TaskStatus.IN_PROGRESS,
                "assignee": created_users["rahul"],
                "reviewer": created_users["nina"],
                "created_by": created_users["priya"],
            },
        )
        Task.objects.update_or_create(
            project=p1,
            title="Build approval workflow",
            defaults={
                "description": "Implement backend approval routing for ticket escalations.",
                "category": TaskCategory.NEW_DEVELOPMENT,
                "status": TaskStatus.TESTING,
                "assignee": created_users["nina"],
                "reviewer": created_users["nina"],
                "created_by": created_users["priya"],
            },
        )
        Task.objects.update_or_create(
            project=p2,
            title="Refactor search index",
            defaults={
                "description": "Optimize indexing for faster ticket lookup.",
                "category": TaskCategory.REWORK,
                "status": TaskStatus.TODO,
                "assignee": created_users["rahul"],
                "reviewer": created_users["nina"],
                "created_by": created_users["aarav"],
            },
        )

        self.stdout.write(self.style.SUCCESS("Seed data created/updated successfully."))
