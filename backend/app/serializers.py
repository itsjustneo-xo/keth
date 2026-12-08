import mimetypes
import os

from django.conf import settings
from django.contrib.auth.models import User
from django.utils import timezone
from django.db import transaction
from rest_framework import serializers

from app.services import display_name, snippet, user_brief

from .models import (
    ActivityLog,
    DiscussionAttachment,
    Evidence,
    Notification,
    Profile,
    Project,
    Role,
    Task,
    TaskComment,
    TaskDiscussionMessage,
)


def serialize_user(user):
    if user is None:
        return None
    profile = getattr(user, "profile", None)
    return {
        "id": user.id,
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": user.get_full_name() or user.username,
        "email": user.email,
        "role": profile.role if profile else Role.RESOURCE,
        "is_active": user.is_active,
    }


class AssignableUserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "full_name", "role", "email"]

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username

    def get_role(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.role if profile else Role.RESOURCE


class UserSerializer(serializers.ModelSerializer):
    role = serializers.ChoiceField(choices=Role.choices, default=Role.RESOURCE)
    password = serializers.CharField(write_only=True, required=False)
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "full_name",
            "email",
            "password",
            "role",
            "is_active",
        ]

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username

    def create(self, validated_data):
        role = validated_data.pop("role", Role.RESOURCE)
        password = validated_data.pop("password", None)
        user = User(**validated_data)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.is_staff = role == Role.SUPER_ADMIN
        user.is_superuser = role == Role.SUPER_ADMIN
        user.save()
        Profile.objects.update_or_create(user=user, defaults={"role": role})
        return user

    def update(self, instance, validated_data):
        role = validated_data.pop("role", None)
        password = validated_data.pop("password", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        if role is not None:
            instance.is_staff = role == Role.SUPER_ADMIN
            instance.is_superuser = role == Role.SUPER_ADMIN
            Profile.objects.update_or_create(user=instance, defaults={"role": role})
        instance.save()
        return instance

    def to_representation(self, instance):  # type: ignore
        return serialize_user(instance)


class EvidenceSerializer(serializers.ModelSerializer):
    uploaded_by = serializers.SerializerMethodField()
    file_url = serializers.SerializerMethodField()
    file_name = serializers.SerializerMethodField()

    class Meta:
        model = Evidence
        fields = [
            "id",
            "task",
            "file",
            "file_url",
            "file_name",
            "note",
            "uploaded_by",
            "uploaded_at",
        ]
        read_only_fields = ["uploaded_by", "uploaded_at", "task"]
        extra_kwargs = {"file": {"write_only": True}}

    def get_uploaded_by(self, obj):
        return serialize_user(obj.uploaded_by)

    def get_file_url(self, obj):
        if not obj.file:
            return None
        request = self.context.get("request")
        if request:
            return request.build_absolute_uri(obj.file.url)
        return obj.file.url

    def get_file_name(self, obj):
        if not obj.file:
            return None
        return obj.file.name.split("/")[-1]


class ProjectSerializer(serializers.ModelSerializer):
    created_by = serializers.SerializerMethodField()
    lead = serializers.SerializerMethodField()
    members = serializers.SerializerMethodField()
    task_count = serializers.SerializerMethodField()
    open_task_count = serializers.SerializerMethodField()

    delegated_to = serializers.SerializerMethodField()
    delegated_user_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )

    lead_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_active=True),
        source="lead",
        write_only=True,
        required=False,
        allow_null=True,
    )

    class Meta:
        model = Project
        fields = [
            "id",
            "name",
            "description",
            "status",
            "created_by",
            "lead",
            "lead_id",
            "delegated_to",
            "delegated_user_ids",
            "members",
            "created_at",
            "updated_at",
            "task_count",
            "open_task_count",
        ]
        read_only_fields = ["created_by", "lead", "members", "created_at", "updated_at"]

    def get_created_by(self, obj):
        return serialize_user(obj.created_by)

    def get_lead(self, obj):
        return serialize_user(obj.lead)

    def get_members(self, obj):
        return [serialize_user(user) for user in obj.members.all()]

    def get_task_count(self, obj):
        return obj.tasks.count()

    def get_open_task_count(self, obj):
        return obj.tasks.exclude(status="CLOSED").count()

    def get_delegated_to(self, obj):
        return [serialize_user(user) for user in obj.delegated_to.all()]

    def update(self, instance, validated_data):
        delegated_user_ids = validated_data.pop("delegated_user_ids", None)

        project = super().update(instance, validated_data)

        if delegated_user_ids is not None:
            users = User.objects.filter(id__in=delegated_user_ids, is_active=True)

            project.delegated_to.set(users)

        return project


class TaskSerializer(serializers.ModelSerializer):
    assignees = serializers.SerializerMethodField()
    reviewers = serializers.SerializerMethodField()
    delegated_to = serializers.SerializerMethodField()

    created_by = serializers.SerializerMethodField()
    closed_by = serializers.SerializerMethodField()

    project_name = serializers.CharField(
        source="project.name",
        read_only=True,
    )
    project_managers = serializers.SerializerMethodField()

    evidence = EvidenceSerializer(
        many=True,
        read_only=True,
    )

    category_display = serializers.CharField(
        source="get_category_display",
        read_only=True,
    )

    priority_display = serializers.CharField(
        source="get_priority_display",
        read_only=True,
    )

    status_display = serializers.CharField(
        source="get_status_display",
        read_only=True,
    )

    previous_status_display = serializers.CharField(
        source="get_previous_status_display",
        read_only=True,
    )

    assignee_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        write_only=True,
    )

    reviewer_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        write_only=True,
    )

    delegated_user_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        write_only=True,
    )

    start_date = serializers.DateField(read_only=True)

    closure_date = serializers.DateField(read_only=True)

    closed_at = serializers.DateTimeField(
        read_only=True,
    )

    remarks = serializers.CharField(
        required=False,
        allow_blank=True,
    )

    cancel_reason = serializers.CharField(
        required=False,
        allow_blank=True,
    )

    hold_reason = serializers.CharField(
        required=False,
        allow_blank=True,
    )

    class Meta:
        model = Task

        fields = [
            "id",
            "project",
            "project_name",
            "project_managers",
            "title",
            "description",
            "category",
            "category_display",
            "priority",
            "priority_display",
            "status",
            "status_display",
            "previous_status",
            "previous_status_display",
            "assignees",
            "assignee_ids",
            "reviewers",
            "reviewer_ids",
            "delegated_to",
            "delegated_user_ids",
            "planned_completion_date",
            "start_date",
            "closure_date",
            "closed_by",
            "closed_at",
            "remarks",
            "cancel_reason",
            "hold_reason",
            "created_by",
            "created_at",
            "updated_at",
            "evidence",
        ]

        read_only_fields = [
            "project_managers",
            "status",
            "previous_status",
            "start_date",
            "closure_date",
            "closed_by",
            "closed_at",
            "cancel_reason",
            "hold_reason",
            "created_by",
            "created_at",
            "updated_at",
        ]

    def get_project_managers(self, obj):
        user_ids = []
        if obj.project.lead_id:
            user_ids.append(obj.project.lead_id)
        user_ids.extend(obj.project.delegated_to.values_list("id", flat=True))
        users = User.objects.filter(id__in=set(user_ids)).distinct()
        return TaskUserSerializer(users, many=True).data

    def get_assignees(self, obj):
        return [serialize_user(user) for user in obj.assignees.all()]

    def get_reviewers(self, obj):
        return [serialize_user(user) for user in obj.reviewers.all()]

    def get_delegated_to(self, obj):
        return [serialize_user(user) for user in obj.delegated_to.all()]

    def get_created_by(self, obj):
        return serialize_user(obj.created_by) if obj.created_by else None

    def get_closed_by(self, obj):
        return serialize_user(obj.closed_by) if obj.closed_by else None

    def validate_assignee_ids(self, value):
        if len(value) != len(set(value)):
            raise serializers.ValidationError("Duplicate assignee IDs are not allowed.")
        return value

    def validate_reviewer_ids(self, value):
        if len(value) != len(set(value)):
            raise serializers.ValidationError("Duplicate reviewer IDs are not allowed.")
        return value

    def validate_delegated_user_ids(self, value):
        if len(value) != len(set(value)):
            raise serializers.ValidationError(
                "Duplicate delegated user IDs are not allowed."
            )
        return value

    def validate(self, attrs):
        # Remarks mandatory on every update
        if self.instance:
            remarks = attrs.get("remarks")
            if remarks is None or not str(remarks).strip():
                raise serializers.ValidationError(
                    {"remarks": "Remarks required when updating a task."}
                )

        return attrs

    def _resolve_assignee_users(self, assignee_ids):
        users = list(
            User.objects.filter(
                id__in=assignee_ids,
                is_active=True,
            )
        )

        user_by_id = {user.id: user for user in users}  # type: ignore

        missing_ids = set(assignee_ids) - set(user_by_id.keys())

        if missing_ids:
            raise serializers.ValidationError(
                {"assignee_ids": f"Invalid user ids: {sorted(missing_ids)}"}
            )

        return [user_by_id[user_id] for user_id in assignee_ids]

    def _resolve_reviewer_users(self, reviewer_ids):
        users = list(
            User.objects.filter(
                id__in=reviewer_ids,
                is_active=True,
            )
        )

        user_by_id = {user.id: user for user in users}  # type: ignore

        missing_ids = set(reviewer_ids) - set(user_by_id.keys())

        if missing_ids:
            raise serializers.ValidationError(
                {"reviewer_ids": f"Invalid user ids: {sorted(missing_ids)}"}
            )

        return [user_by_id[user_id] for user_id in reviewer_ids]

    def _resolve_delegated_users(self, user_ids):
        users = list(
            User.objects.filter(
                id__in=user_ids,
                is_active=True,
            )
        )

        user_by_id = {user.id: user for user in users}  # type: ignore

        missing_ids = set(user_ids) - set(user_by_id.keys())

        if missing_ids:
            raise serializers.ValidationError(
                {"delegated_user_ids": f"Invalid user ids: {sorted(missing_ids)}"}
            )

        return [user_by_id[user_id] for user_id in user_ids]

    @transaction.atomic
    def create(self, validated_data):
        assignee_ids = validated_data.pop(
            "assignee_ids",
            None,
        )

        reviewer_ids = validated_data.pop(
            "reviewer_ids",
            None,
        )

        delegated_user_ids = validated_data.pop(
            "delegated_user_ids",
            None,
        )

        task = super().create(validated_data)

        if assignee_ids is not None:
            task.assignees.set(self._resolve_assignee_users(assignee_ids))

        if reviewer_ids is not None:
            task.reviewers.set(self._resolve_reviewer_users(reviewer_ids))

        if delegated_user_ids is not None:
            task.delegated_to.set(self._resolve_delegated_users(delegated_user_ids))

        return task

    @transaction.atomic
    def update(self, instance, validated_data):
        assignee_ids = validated_data.pop(
            "assignee_ids",
            None,
        )

        reviewer_ids = validated_data.pop(
            "reviewer_ids",
            None,
        )

        delegated_user_ids = validated_data.pop(
            "delegated_user_ids",
            None,
        )

        # Extra protection
        validated_data.pop("status", None)
        validated_data.pop("previous_status", None)
        validated_data.pop("start_date", None)
        validated_data.pop("closure_date", None)
        validated_data.pop("closed_by", None)
        validated_data.pop("closed_at", None)
        validated_data.pop("cancel_reason", None)
        validated_data.pop("hold_reason", None)
        validated_data.pop("created_by", None)

        task = super().update(
            instance,
            validated_data,
        )

        if assignee_ids is not None:
            task.assignees.set(self._resolve_assignee_users(assignee_ids))

        if reviewer_ids is not None:
            task.reviewers.set(self._resolve_reviewer_users(reviewer_ids))

        if delegated_user_ids is not None:
            task.delegated_to.set(self._resolve_delegated_users(delegated_user_ids))

        return task


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "message", "task", "is_read", "created_at"]
        read_only_fields = fields


class TaskCommentSerializer(serializers.ModelSerializer):

    user = serializers.SerializerMethodField()
    attachment_url = serializers.SerializerMethodField()

    comment = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = TaskComment
        fields = [
            "id",
            "task",
            "user",
            "comment",
            "attachment",
            "attachment_url",
            "created_at",
        ]

        read_only_fields = [
            "user",
            "created_at",
            "task",
        ]

    def get_user(self, obj):
        return serialize_user(obj.user)

    def get_attachment_url(self, obj):

        if not obj.attachment:
            return None

        request = self.context.get("request")

        if request:
            return request.build_absolute_uri(obj.attachment.url)

        return obj.attachment.url

    def validate(self, attrs):

        comment = attrs.get("comment", "")

        attachment = attrs.get("attachment")

        if not comment and not attachment:
            raise serializers.ValidationError(
                "Either comment or attachment is required."
            )

        return attrs


class TaskUserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="get_full_name")
    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "full_name",
            "email",
            "role",
        ]

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username

    def get_role(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.role if profile else Role.RESOURCE


class ActivityLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()
    created_at_display = serializers.SerializerMethodField()
    role_display = serializers.CharField(
        source="get_role_display",
        read_only=True,
    )

    class Meta:
        model = ActivityLog
        fields = [
            "id",
            "actor",
            "actor_name",
            "entity_type",
            "action_type",
            "role",
            "role_display",
            "description",
            "changes",
            "created_at",
            "created_at_display",
            "project",
            "task",
        ]

    def get_actor_name(self, obj):
        if obj.actor:
            return obj.actor.get_full_name() or obj.actor.username
        return "System"

    def get_created_at_display(self, obj):
        local_dt = timezone.localtime(obj.created_at)
        return local_dt.strftime("%d %b %Y, %I:%M %p")


MAX_BODY_LENGTH = 5000
MAX_FILES_PER_MESSAGE = 10
MAX_FILE_SIZE = 25 * 1024 * 1024  # 25 MB per file
MAX_MENTIONS = 20
MAX_EMOJI_PER_MESSAGE = 20

# Only these are treated as images and rendered inline.
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}

# Executables and anything a browser could run as a page on our origin
# (SVG/HTML can carry scripts), so they are never accepted.
BLOCKED_EXTENSIONS = {
    ".exe",
    ".bat",
    ".cmd",
    ".com",
    ".scr",
    ".msi",
    ".dll",
    ".jar",
    ".sh",
    ".ps1",
    ".vbs",
    ".php",
    ".html",
    ".htm",
    ".xhtml",
    ".svg",
}


# ----------------------------------------------------------------------
# Upload inspection
# ----------------------------------------------------------------------
def inspect_upload(upload):
    name = os.path.basename(upload.name or "file")
    ext = os.path.splitext(name)[1].lower()

    if ext in BLOCKED_EXTENSIONS:
        raise serializers.ValidationError(f'Files of type "{ext}" are not allowed.')
    if upload.size > MAX_FILE_SIZE:
        raise serializers.ValidationError(
            f'"{name}" is larger than {MAX_FILE_SIZE // (1024 * 1024)} MB.'
        )

    info = {
        "file": upload,
        "name": name[:255],
        "size": upload.size,
        # Guessed from the extension, never trusted from the client header.
        "content_type": mimetypes.guess_type(name)[0] or "application/octet-stream",
        "is_image": False,
        "width": None,
        "height": None,
    }

    if ext in IMAGE_EXTENSIONS:
        try:
            from PIL import Image
        except ImportError:  # Pillow not installed: fall back to extension only
            info["is_image"] = True
            return info

        try:
            upload.seek(0)
            with Image.open(upload) as img:
                info["width"], info["height"] = img.size
                img.verify()
        except Exception:  # noqa: BLE001
            raise serializers.ValidationError(f'"{name}" is not a valid image.')
        finally:
            upload.seek(0)
        info["is_image"] = True

    return info


# ----------------------------------------------------------------------
# Input
# ----------------------------------------------------------------------
class DiscussionMessageWriteSerializer(serializers.Serializer):
    body = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=MAX_BODY_LENGTH,
        trim_whitespace=True,
    )
    parent = serializers.IntegerField(required=False, allow_null=True)
    mention_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        max_length=MAX_MENTIONS,
    )
    attachments = serializers.ListField(
        child=serializers.FileField(allow_empty_file=False),
        required=False,
        max_length=MAX_FILES_PER_MESSAGE,
    )
    # Edit only
    remove_attachment_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
    )

    def validate_attachments(self, uploads):
        return [inspect_upload(upload) for upload in uploads]


class DiscussionReactionInputSerializer(serializers.Serializer):
    emoji = serializers.CharField(max_length=32)

    def validate_emoji(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Emoji is required.")
        # Emoji only: no letters/digits/whitespace (blocks arbitrary text reactions).
        if any(ch.isalnum() or ch.isspace() for ch in value):
            raise serializers.ValidationError("Reaction must be an emoji.")
        return value


# ----------------------------------------------------------------------
# Output
# ----------------------------------------------------------------------
class DiscussionAttachmentSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="original_name", read_only=True)
    url = serializers.SerializerMethodField()

    class Meta:
        model = DiscussionAttachment
        fields = [
            "id",
            "name",
            "url",
            "content_type",
            "size",
            "is_image",
            "width",
            "height",
        ]

    def get_url(self, obj):
        return f"{settings.BASE_URL.rstrip('/')}{obj.file.url}"


class DiscussionMessageSerializer(serializers.ModelSerializer):
    """
    Expects context: request, can_moderate (bool).
    Query with select_related("author", "parent", "parent__author") and
    prefetch_related("attachments", "mentions", "reactions__user",
    "parent__attachments") to avoid N+1 queries.
    """

    author = serializers.SerializerMethodField()
    body = serializers.SerializerMethodField()
    parent = serializers.SerializerMethodField()
    mentions = serializers.SerializerMethodField()
    attachments = serializers.SerializerMethodField()
    reactions = serializers.SerializerMethodField()
    is_edited = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()
    can_edit = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()

    class Meta:
        model = TaskDiscussionMessage
        fields = [
            "id",
            "task",
            "author",
            "body",
            "parent",
            "mentions",
            "attachments",
            "reactions",
            "created_at",
            "updated_at",
            "edited_at",
            "is_edited",
            "is_deleted",
            "is_mine",
            "can_edit",
            "can_delete",
        ]

    def _me(self):
        return self.context["request"].user

    def get_author(self, obj):
        return user_brief(obj.author)

    def get_body(self, obj):
        return "" if obj.is_deleted else obj.body

    def get_parent(self, obj):
        parent = obj.parent
        if parent is None:
            return None
        return {
            "id": parent.id,
            "author": user_brief(parent.author),
            "snippet": "" if parent.is_deleted else snippet(parent.body),
            "has_attachments": (not parent.is_deleted)
            and bool(parent.attachments.all()),
            "is_deleted": parent.is_deleted,
        }

    def get_mentions(self, obj):
        if obj.is_deleted:
            return []
        return [user_brief(u) for u in obj.mentions.all()]

    def get_attachments(self, obj):
        if obj.is_deleted:
            return []
        return DiscussionAttachmentSerializer(
            obj.attachments.all(), many=True, context=self.context
        ).data

    def get_reactions(self, obj):
        if obj.is_deleted:
            return []
        me = self._me().id
        grouped = {}
        for reaction in obj.reactions.all():
            group = grouped.setdefault(
                reaction.emoji,
                {
                    "emoji": reaction.emoji,
                    "count": 0,
                    "reacted_by_me": False,
                    "users": [],
                },
            )
            group["count"] += 1
            if reaction.user_id == me:
                group["reacted_by_me"] = True
            if len(group["users"]) < 10:
                group["users"].append(
                    {"id": reaction.user_id, "name": display_name(reaction.user)}
                )
        return list(grouped.values())

    def get_is_edited(self, obj):
        return obj.edited_at is not None and not obj.is_deleted

    def get_is_mine(self, obj):
        return obj.author_id is not None and obj.author_id == self._me().id

    def get_can_edit(self, obj):
        return self.get_is_mine(obj) and not obj.is_deleted

    def get_can_delete(self, obj):
        if obj.is_deleted:
            return False
        return self.get_is_mine(obj) or bool(self.context.get("can_moderate"))
