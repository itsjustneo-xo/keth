from datetime import date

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
                "username": "sagaryadav74809@gmail.com",
                "email": "sagaryadav74809@gmail.com",
                "first_name": "Sagar",
                "last_name": "Yadav",
                "role": Role.SUPER_ADMIN,
            },
            {
                "username": "superadmin",
                "email": "superadmin@example.com",
                "first_name": "Aarav",
                "last_name": "Singh",
                "role": Role.SUPER_ADMIN,
            },
            {
                "username": "projectmanager",
                "email": "projectmanager@example.com",
                "first_name": "Priya",
                "last_name": "Nair",
                "role": Role.PROJECT_MANAGER,
            },
            {
                "username": "resource1",
                "email": "resource1@example.com",
                "first_name": "Rahul",
                "last_name": "Mehta",
                "role": Role.RESOURCE,
            },
            {
                "username": "resource2",
                "email": "resource2@example.com",
                "first_name": "Nina",
                "last_name": "Das",
                "role": Role.RESOURCE,
            },
            {
                "username": "resource3",
                "email": "resource3@example.com",
                "first_name": "Karan",
                "last_name": "Patel",
                "role": Role.RESOURCE,
            },
            {
                "username": "resource4",
                "email": "resource4@example.com",
                "first_name": "Sneha",
                "last_name": "Shah",
                "role": Role.RESOURCE,
            },
        ]

        created_users = {}

        for item in users:
            role = item.pop("role")

            user, _ = User.objects.update_or_create(
                username=item["username"],
                defaults=item,
            )

            user.set_password("Password@123")
            user.is_active = True
            user.is_staff = role == Role.SUPER_ADMIN
            user.is_superuser = role == Role.SUPER_ADMIN
            user.save()

            Profile.objects.update_or_create(
                user=user,
                defaults={"role": role},
            )

            created_users[user.username] = user

        data_migration_project, _ = Project.objects.update_or_create(
            name="Enterprise Data Migration",
            defaults={
                "description": "Migration of legacy business data to the new cloud platform.",
                "status": ProjectStatus.ACTIVE,
                "created_by": created_users["projectmanager"],
                "lead": created_users["projectmanager"],
                "team_size": 5,
            },
        )

        data_migration_project.members.set(
            [
                created_users["projectmanager"],
                created_users["resource1"],
                created_users["resource2"],
                created_users["resource3"],
                created_users["resource4"],
            ]
        )

        audit_project, _ = Project.objects.update_or_create(
            name="Audit Compliance Portal",
            defaults={
                "description": "Development of a centralized audit and compliance management portal.",
                "status": ProjectStatus.ACTIVE,
                "created_by": created_users["superadmin"],
                "lead": created_users["superadmin"],
                "team_size": 4,
            },
        )

        audit_project.members.set(
            [
                created_users["superadmin"],
                created_users["resource1"],
                created_users["resource2"],
                created_users["resource3"],
            ]
        )

        dashboard_project, _ = Project.objects.update_or_create(
            name="Executive Reporting Dashboard",
            defaults={
                "description": "Interactive reporting dashboard for leadership and project governance.",
                "status": ProjectStatus.ON_HOLD,
                "created_by": created_users["projectmanager"],
                "lead": created_users["projectmanager"],
                "team_size": 3,
            },
        )

        dashboard_project.members.set(
            [
                created_users["projectmanager"],
                created_users["resource2"],
                created_users["resource4"],
            ]
        )

        Task.objects.update_or_create(
            project=data_migration_project,
            title="Analyze Legacy Database Schema",
            defaults={
                "description": "Review current database structure and identify migration dependencies.",
                "category": TaskCategory.NEW_DEVELOPMENT,
                "status": TaskStatus.IN_PROGRESS,
                "created_by": created_users["projectmanager"],
                "planned_completion_date": date(2026, 10, 20),
            },
        )

        Task.objects.update_or_create(
            project=data_migration_project,
            title="Build Migration Validation Scripts",
            defaults={
                "description": "Create scripts to verify migrated records and data integrity.",
                "category": TaskCategory.NEW_DEVELOPMENT,
                "status": TaskStatus.NEW,
                "created_by": created_users["projectmanager"],
                "planned_completion_date": date(2026, 10, 20),
            },
        )

        Task.objects.update_or_create(
            project=data_migration_project,
            title="Fix Migration Mapping Issues",
            defaults={
                "description": "Resolve source-to-target field mapping defects.",
                "category": TaskCategory.BUG,
                "status": TaskStatus.CLOSED,
                "created_by": created_users["projectmanager"],
                "planned_completion_date": date(2026, 10, 20),
            },
        )

        Task.objects.update_or_create(
            project=audit_project,
            title="Implement User Access Controls",
            defaults={
                "description": "Develop RBAC functionality for auditors and administrators.",
                "category": TaskCategory.NEW_DEVELOPMENT,
                "status": TaskStatus.IN_PROGRESS,
                "created_by": created_users["superadmin"],
                "planned_completion_date": date(2026, 10, 20),
            },
        )

        Task.objects.update_or_create(
            project=audit_project,
            title="Generate Compliance Reports",
            defaults={
                "description": "Develop exportable quarterly compliance reports.",
                "category": TaskCategory.NEW_DEVELOPMENT,
                "status": TaskStatus.NEW,
                "created_by": created_users["superadmin"],
                "planned_completion_date": date(2026, 10, 20),
            },
        )

        Task.objects.update_or_create(
            project=audit_project,
            title="Resolve Report Download Issue",
            defaults={
                "description": "Fix PDF export failure reported during UAT.",
                "category": TaskCategory.BUG,
                "status": TaskStatus.CLOSED,
                "created_by": created_users["superadmin"],
                "planned_completion_date": date(2026, 10, 20),
            },
        )

        Task.objects.update_or_create(
            project=dashboard_project,
            title="Design Dashboard Wireframes",
            defaults={
                "description": "Prepare executive dashboard UX and visualization mockups.",
                "category": TaskCategory.NEW_DEVELOPMENT,
                "status": TaskStatus.CLOSED,
                "created_by": created_users["projectmanager"],
                "planned_completion_date": date(2026, 10, 20),
            },
        )

        Task.objects.update_or_create(
            project=dashboard_project,
            title="Develop KPI Widgets",
            defaults={
                "description": "Build reusable KPI cards and chart components.",
                "category": TaskCategory.NEW_DEVELOPMENT,
                "status": TaskStatus.IN_PROGRESS,
                "created_by": created_users["projectmanager"],
                "planned_completion_date": date(2026, 10, 20),
            },
        )

        Task.objects.update_or_create(
            project=dashboard_project,
            title="Update Theme Styling",
            defaults={
                "description": "Apply latest corporate branding guidelines across dashboard pages.",
                "category": TaskCategory.MINOR_CHANGE,
                "status": TaskStatus.NEW,
                "created_by": created_users["projectmanager"],
                "planned_completion_date": date(2026, 10, 20),
            },
        )

        self.stdout.write(self.style.SUCCESS("Seed data created successfully."))
