from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

from app.models import (
    Profile,
    Task,
    Project,
    ActivityLog,
)


class Command(BaseCommand):
    help = "Migrate old char choice cols to ints"

    role_map = {
        "SUPER_ADMIN": "0",
        "PROJECT_MANAGER": "1",
        "RESOURCE": "2",
    }

    task_status_map = {
        "NEW": "0",
        "TODO": "0",
        "IN_PROGRESS": "1",
        "REVIEW_PENDING": "2",
        "REVIEW_IN_PROGRESS": "3",
        "TESTING": "3",
        "TESTING_FAILED": "4",
        "DEPLOYMENT_PENDING": "5",
        "CLOSED": "6",
        "ON_HOLD": "7",
        "CANCELLED": "8",
        "DELETED": "8",
        "COMPLETE": "8",
    }

    task_category_map = {
        "BUG": "0",
        "REWORK": "1",
        "MINOR_CHANGE": "2",
        "NEW_DEVELOPMENT": "3",
    }

    task_priority_map = {
        "LOW": "0",
        "MEDIUM": "1",
        "HIGH": "2",
        "CRITICAL": "3",
    }

    project_status_map = {
        "ACTIVE": "0",
        "ON_HOLD": "1",
        "REVOKED": "2",
        "COMPLETED": "3",
        "DELETED": "4",
    }

    log_entity_type_map = {
        "PROJECT": "0",
        "TASK": "1",
        "USER": "2",
        "OTHER": "3",
    }

    log_action_type_map = {
        "CREATE": "0",
        "UPDATE": "1",
        "DELETE": "2",
        "DELEGATE": "3",
        "OTHER": "4",
    }

    def handle(self, *args, **options):
        profiles = Profile.objects.all()
        for p in profiles:
            new_role = self.role_map.get((p.role))
            if new_role:
                p.role = new_role
            p.save()

        tasks = Task.objects.all()
        for t in tasks:
            new_status = self.task_status_map.get((t.status))
            if new_status:
                t.status = new_status
            new_previous_status = self.task_status_map.get((t.previous_status))
            if new_previous_status:
                t.previous_status = new_previous_status
            new_category = self.task_category_map.get((t.category))
            if new_category:
                t.category = new_category
            new_priority = self.task_priority_map.get((t.priority))
            if new_priority:
                t.priority = new_priority
            t.save()

        projects = Project.objects.all()
        for p in projects:
            new_status = self.project_status_map.get((p.status))
            if new_status:
                p.status = new_status
            p.save()

        logs = ActivityLog.objects.all()
        for l in logs:
            new_entity_type = self.log_entity_type_map.get((l.entity_type))
            if new_entity_type:
                l.entity_type = new_entity_type
            new_action_type = self.log_action_type_map.get((l.action_type))
            if new_action_type:
                l.action_type = new_action_type
            l.save()
