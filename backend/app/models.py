# Create your models here.
"""Domain models for the Task Tracking-Tool.

Roles
-----
Every user has a Profile carrying a role:
  - SUPER_ADMIN    -> access to everything; can act on behalf of all roles.
  - PROJECT_MANAGER  -> create projects/tasks, close tasks, edit any task data,
                      delegate tasks/projects, add team members to a project.
  - RESOURCE         -> create tasks, update only task status, delegate tasks.

Task workflow
-------------
  TO DO -> IN PROGRESS -> TESTING -> COMPLETE
With the exception that a failed test sends TESTING back to IN PROGRESS.

Delegation
----------
Delegating a task hands it to another user (sets them as the assignee/doer) so
that person works on it and provides updates. Delegating a project hands the
project lead role to another user.
"""

import os
import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import User
from django.db import models
from django.utils import timezone

User = get_user_model()


class LoginOTP(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="login_otps")
    otp = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    is_used = models.BooleanField(default=False)

    def is_valid(self):
        return not self.is_used and (timezone.now() - self.created_at) < timedelta(
            minutes=10
        )


class Role(models.TextChoices):
    SUPER_ADMIN = "SUPER_ADMIN", "Super Admin"
    PROJECT_MANAGER = "PROJECT_MANAGER", "Project Manager"
    RESOURCE = "RESOURCE", "Resource"


# class TaskStatus(models.TextChoices):
#     TODO = "TODO", "To Do"
#     IN_PROGRESS = "IN_PROGRESS", "In Progress"
#     TESTING = "TESTING", "Testing"
#     COMPLETE = "COMPLETE", "Complete"
#     DELETED = "DELETED", "Deleted"


class TaskStatus(models.TextChoices):
    NEW = "NEW", "New"
    IN_PROGRESS = "IN_PROGRESS", "Task in Progress"
    REVIEW_PENDING = "REVIEW_PENDING", "Review Pending"
    REVIEW_IN_PROGRESS = "REVIEW_IN_PROGRESS", "Review in Progress"
    TESTING_FAILED = "TESTING_FAILED", "Testing Failed"
    DEPLOYMENT_PENDING = "DEPLOYMENT_PENDING", "Deployment Pending"
    COMPLETED = "COMPLETED", "Completed"
    CLOSED = "CLOSED", "Closed"
    ON_HOLD = "ON_HOLD", "On Hold"
    CANCELLED = "CANCELLED", "Cancelled"


class TaskCategory(models.TextChoices):
    BUG = "BUG", "Bug"
    NEW_DEVELOPMENT = "NEW_DEVELOPMENT", "New Development"
    REWORK = "REWORK", "Rework"
    MINOR_CHANGE = "MINOR_CHANGE", "Minor Change"
    PROPOSAL = "PROPOSAL", "Proposal"
    SECURITY_TESTING = "SECURITY_TESTING", "Security Testing"
    REPORTING = "REPORTING", "Reporting"
    RESEARCH = "RESEARCH", "Research"
    DOCUMENTATION = "DOCUMENTATION", "Documentation"
    DESIGN = "DESIGN", "Design"


class TaskPriority(models.TextChoices):
    CRITICAL = "CRITICAL", "Critical"
    HIGH = "HIGH", "High"
    MEDIUM = "MEDIUM", "Medium"
    LOW = "LOW", "Low"


class ProjectStatus(models.TextChoices):
    ACTIVE = "ACTIVE", "Active"
    ON_HOLD = "ON_HOLD", "On Hold"
    REVOKED = "REVOKED", "Revoked"
    COMPLETED = "COMPLETED", "Completed"
    DELETED = "DELETED", "Deleted"


class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.RESOURCE)

    def __str__(self) -> str:
        return f"{self.user.username} ({self.get_role_display()})"  # type: ignore


class PasswordResetOTP(models.Model):
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="password_reset_otps"
    )
    otp = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    is_used = models.BooleanField(default=False)

    def is_valid(self):
        from datetime import timedelta

        from django.utils import timezone

        return not self.is_used and (timezone.now() - self.created_at) < timedelta(
            minutes=15
        )

    def __str__(self):
        return f"OTP for {self.user.email}: {self.otp}"


class Project(models.Model):
    name = models.CharField(max_length=256)
    description = models.TextField(null=True, blank=True)
    status = models.CharField(
        max_length=20, choices=ProjectStatus.choices, default=ProjectStatus.ACTIVE
    )
    team_size = models.PositiveIntegerField(default=1)
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_projects",
    )
    lead = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="led_projects",
    )
    delegated_to = models.ManyToManyField(
        User, blank=True, related_name="delegated_projects"
    )
    members = models.ManyToManyField(User, blank=True, related_name="member_projects")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.name


class Task(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="tasks")
    title = models.CharField(max_length=256)
    description = models.TextField(null=True, blank=True)
    category = models.CharField(
        max_length=20,
        choices=TaskCategory.choices,
        default=TaskCategory.NEW_DEVELOPMENT,
    )
    priority = models.CharField(
        max_length=20, choices=TaskPriority.choices, default=TaskPriority.HIGH
    )
    status = models.CharField(
        max_length=20, choices=TaskStatus.choices, default=TaskStatus.NEW
    )
    previous_status = models.CharField(
        max_length=20, choices=TaskStatus.choices, null=True, blank=True
    )
    assignees = models.ManyToManyField(User, blank=True, related_name="assigned_tasks")
    reviewers = models.ManyToManyField(User, blank=True, related_name="testing_tasks")
    delegated_to = models.ManyToManyField(
        User, blank=True, related_name="delegated_tasks"
    )
    planned_completion_date = models.DateField()
    start_date = models.DateField(null=True, blank=True)
    closure_date = models.DateField(null=True, blank=True)
    closed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="closed_tasks",
    )
    closed_at = models.DateTimeField(null=True, blank=True)
    remarks = models.TextField(null=True, blank=True)
    cancel_reason = models.TextField(null=True, blank=True)
    hold_reason = models.TextField(null=True, blank=True)
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_tasks",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"#{self.pk} {self.title}"


def evidence_upload_path(instance: "Evidence", filename: str) -> str:
    return f"evidence/task_{instance.task_id}/{filename}"  # type: ignore


class Evidence(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="evidence")
    file = models.FileField(upload_to=evidence_upload_path)
    note = models.CharField(max_length=255, blank=True)
    uploaded_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_evidence",
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at"]

    def __str__(self) -> str:
        return f"Evidence {self.pk} for task {self.task_id}"  # type: ignore


class Notification(models.Model):
    recipient = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="notifications"
    )
    message = models.CharField(max_length=255)
    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="notifications",
    )
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"To {self.recipient.username}: {self.message}"


def task_comment_attachment_path(instance, filename):
    return f"task_comments/task_{instance.task_id}/{filename}"


class TaskComment(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="comments")

    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="task_comments"
    )

    comment = models.TextField()

    attachment = models.FileField(
        upload_to=task_comment_attachment_path, null=True, blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.user.username} - {self.task.title}"


class ActivityLog(models.Model):
    class EntityType(models.TextChoices):
        PROJECT = "PROJECT", "Project"
        TASK = "TASK", "Task"
        USER = "USER", "User"
        OTHER = "OTHER", "Other"

    class ActionType(models.TextChoices):
        CREATE = "CREATE", "Create"
        UPDATE = "UPDATE", "Update"
        DELETE = "DELETE", "Delete"
        DELEGATE = "DELEGATE", "Delegate"
        OTHER = "OTHER", "Other"

    class LogRole(models.TextChoices):
        ASSIGNEE = "ASSIGNEE", "Assignee"
        REVIEWER = "REVIEWER", "Reviewer"
        PROJECT_MANAGER = "PROJECT_MANAGER", "Project Manager"
        SUPER_ADMIN = "SUPER_ADMIN", "Super Admin"
        USER = "USER", "User"

    actor = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="activity_logs",
    )
    project = models.ForeignKey(
        "Project",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="activity_logs",
    )
    task = models.ForeignKey(
        "Task",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="activity_logs",
    )

    entity_type = models.CharField(
        max_length=20, choices=EntityType.choices, default=EntityType.OTHER
    )
    action_type = models.CharField(
        max_length=20, choices=ActionType.choices, default=ActionType.OTHER
    )

    role = models.CharField(
        max_length=20,
        choices=LogRole.choices,
        default=LogRole.USER,
    )

    description = models.CharField(max_length=255)
    changes = models.JSONField(default=dict, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.created_at.strftime('%Y-%m-%d %H:%M')} | {self.description}"


def choice_label(choice_class, value):
    if value is None:
        return None

    try:
        return choice_class(value).label
    except Exception:
        return str(value)


def log_activity(
    actor,
    description,
    entity_type="OTHER",
    action_type="OTHER",
    task=None,
    project=None,
    changes=None,
    role=None,
):
    """
    Creates an activity log entry safely with entity and action type support.
    """
    # Automatically infer project from task if project isn't explicitly provided
    resolved_project = project or (task.project if task else None)

    ActivityLog.objects.create(
        actor=actor,
        project=resolved_project,
        task=task,
        entity_type=entity_type,
        action_type=action_type,
        description=description,
        changes=changes or {},
        role=role or ActivityLog.LogRole.USER,
    )


def discussion_upload_path(instance, filename):
    ext = os.path.splitext(filename)[1].lower()[:10]
    now = timezone.now()
    # Random filename: the stored path is not guessable from the original name.
    return (
        f"task_discussion/{instance.message.task_id}/"
        f"{now:%Y/%m}/{uuid.uuid4().hex}{ext}"
    )


class TaskDiscussionMessage(models.Model):
    """A single chat message in a task's discussion room."""

    task = models.ForeignKey(
        "Task",
        on_delete=models.CASCADE,
        related_name="discussion_messages",
    )
    # SET_NULL so the history survives if a user account is removed.
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        on_delete=models.SET_NULL,
        related_name="discussion_messages",
    )
    # Reply-to. Flat timeline; the reply carries a quote of its parent.
    parent = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="replies",
    )
    body = models.TextField(blank=True)
    mentions = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="discussion_mentions",
    )

    created_at = models.DateTimeField(default=timezone.now, editable=False)
    # Bumped on edit, delete, and reaction changes so clients can sync
    # incrementally with `?since=`.
    updated_at = models.DateTimeField(default=timezone.now, db_index=True)
    edited_at = models.DateTimeField(null=True, blank=True)

    # Soft delete: keeps reply chains intact; content is hidden by the serializer.
    is_deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)
    deleted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )

    class Meta:
        ordering = ["id"]
        indexes = [
            models.Index(fields=["task", "id"]),
            models.Index(fields=["task", "updated_at"]),
        ]

    def __str__(self):
        return f"Message {self.pk} on task {self.task_id}"

    def save(self, *args, **kwargs):
        self.updated_at = timezone.now()
        update_fields = kwargs.get("update_fields")
        if update_fields is not None:
            kwargs["update_fields"] = list(set(update_fields) | {"updated_at"})
        super().save(*args, **kwargs)

    def touch(self):
        """Bump updated_at without a full save (used by reactions)."""
        type(self).objects.filter(pk=self.pk).update(updated_at=timezone.now())


class DiscussionAttachment(models.Model):
    message = models.ForeignKey(
        TaskDiscussionMessage,
        on_delete=models.CASCADE,
        related_name="attachments",
    )
    file = models.FileField(upload_to=discussion_upload_path, max_length=500)
    original_name = models.CharField(max_length=255)
    content_type = models.CharField(max_length=100, blank=True)
    size = models.PositiveBigIntegerField(default=0)
    # True only for verified raster images (jpg/png/gif/webp): safe to render inline.
    is_image = models.BooleanField(default=False)
    width = models.PositiveIntegerField(null=True, blank=True)
    height = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.original_name


class DiscussionReaction(models.Model):
    message = models.ForeignKey(
        TaskDiscussionMessage,
        on_delete=models.CASCADE,
        related_name="reactions",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="discussion_reactions",
    )
    emoji = models.CharField(max_length=32)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["message", "user", "emoji"],
                name="unique_discussion_reaction",
            )
        ]


class DiscussionReadState(models.Model):
    """Per-user read marker, used for unread counts."""

    task = models.ForeignKey(
        "Task",
        on_delete=models.CASCADE,
        related_name="discussion_read_states",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="discussion_read_states",
    )
    last_read_message_id = models.BigIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["task", "user"],
                name="unique_discussion_read_state",
            )
        ]
