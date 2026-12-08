import logging

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q

from app.models import Notification, Task, TaskDiscussionMessage
from app.permissions import is_super_admin

logger = logging.getLogger(__name__)
User = get_user_model()


def notify(recipient, message, task=None):
    if recipient is None:
        return
    Notification.objects.create(recipient=recipient, message=message, task=task)


# ----------------------------------------------------------------------
# Small helpers
# ----------------------------------------------------------------------
def display_name(user):
    if user is None:
        return "Deleted user"
    return (user.get_full_name() or "").strip() or user.username


def initials(user):
    parts = display_name(user).split()
    return "".join(p[0].upper() for p in parts[:2]) if parts else "?"


def user_brief(user):
    if user is None:
        return None
    return {
        "id": user.pk,
        "name": display_name(user),
        "username": user.username,
        "initials": initials(user),
    }


def snippet(text, limit=80):
    text = " ".join((text or "").split())
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def run_after_commit(func, *args):
    """Run func once the surrounding transaction commits; never raise."""

    def _run():
        try:
            func(*args)
        except Exception:  # noqa: BLE001
            logger.exception("Discussion side effect failed: %s", func.__name__)

    transaction.on_commit(_run)


def delete_stored_files(paths):
    """paths: list of (storage, name) captured before the DB rows were removed."""
    for storage, name in paths:
        try:
            storage.delete(name)
        except Exception:  # noqa: BLE001
            logger.exception("Could not delete stored file %s", name)


# ----------------------------------------------------------------------
# Visibility (single source of truth for "who can see a task")
# Mirrors TaskViewSet.get_queryset. Consider making TaskViewSet call
# visible_tasks_for() too so the two can never drift apart.
# ----------------------------------------------------------------------
def visible_tasks_for(user):
    if is_super_admin(user):
        return Task.objects.all()

    task_ids = (
        Task.objects.filter(
            Q(project__created_by=user)
            | Q(project__lead=user)
            | Q(project__delegated_to=user)
            | Q(created_by=user)
            | Q(assignees=user)
            | Q(reviewers=user)
            | Q(delegated_to=user)
        )
        .values_list("id", flat=True)
        .distinct()
    )

    return (
        Task.objects.filter(id__in=task_ids)
        .select_related(
            "project",
            "created_by",
            "closed_by",
        )
        .distinct()
    )


def can_view_task(user, task):
    return visible_tasks_for(user).filter(pk=task.pk).exists()


def related_user_ids(task):
    """Users connected to the task through its normal relations."""
    ids = set()
    if task.created_by_id:
        ids.add(task.created_by_id)
    for rel in (task.assignees, task.reviewers, task.delegated_to):
        ids.update(rel.values_list("id", flat=True))

    project = task.project
    if project is not None:
        if project.created_by_id:
            ids.add(project.created_by_id)
        ids.update(project.delegated_to.values_list("id", flat=True))
    return ids


def subscribers(task):
    """
    Everyone who should hear about new activity: related users plus anyone who
    has previously posted in the discussion (and can still see the task).
    """
    related = related_user_ids(task)

    past_ids = (
        set(
            TaskDiscussionMessage.objects.filter(
                task=task, author__isnull=False
            ).values_list("author_id", flat=True)
        )
        - related
    )
    still_allowed = {
        u.id
        for u in User.objects.filter(id__in=past_ids, is_active=True)
        if can_view_task(u, task)
    }
    return User.objects.filter(id__in=related | still_allowed, is_active=True)


# ----------------------------------------------------------------------
# Notifications
# ----------------------------------------------------------------------
def _load_message(message_id):
    return (
        TaskDiscussionMessage.objects.select_related(
            "task", "task__project", "author", "parent", "parent__author"
        )
        .prefetch_related("mentions", "attachments")
        .filter(pk=message_id)
        .first()
    )


def _preview(message):
    text = snippet(message.body)
    if text:
        return text
    count = message.attachments.count()
    return f"[{count} attachment{'s' if count != 1 else ''}]"


def notify_new_message(message_id):
    """
    One notification per person, highest priority wins:
    mention > reply to you > general discussion activity.
    """
    msg = _load_message(message_id)
    if msg is None:
        return

    task, author = msg.task, msg.author
    actor = display_name(author)
    preview = _preview(msg)
    notified = {author.id} if author else set()

    for user in msg.mentions.all():
        if user.is_active and user.id not in notified:
            notify(
                user,
                f'{actor} mentioned you in the discussion on task "{task.title}": "{preview}"',
                task,
            )
            notified.add(user.id)

    parent_author = msg.parent.author if msg.parent else None
    if parent_author and parent_author.is_active and parent_author.id not in notified:
        notify(
            parent_author,
            f'{actor} replied to your message in the discussion on task "{task.title}": "{preview}"',
            task,
        )
        notified.add(parent_author.id)

    for user in subscribers(task):
        if user.id in notified:
            continue
        notify(
            user,
            f'{actor} posted in the discussion on task "{task.title}": "{preview}"',
            task,
        )
        notified.add(user.id)


def notify_mentions_added(message_id, user_ids):
    """Edit flow: only people newly tagged get a notification."""
    msg = _load_message(message_id)
    if msg is None or not user_ids:
        return

    actor = display_name(msg.author)
    preview = _preview(msg)
    for user in User.objects.filter(id__in=user_ids, is_active=True):
        if msg.author_id and user.id == msg.author_id:
            continue
        notify(
            user,
            f'{actor} mentioned you in the discussion on task "{msg.task.title}": "{preview}"',
            msg.task,
        )


def notify_reaction(message_id, reactor_id, emoji):
    msg = _load_message(message_id)
    reactor = User.objects.filter(pk=reactor_id).first()
    if msg is None or reactor is None:
        return

    author = msg.author
    if author is None or not author.is_active or author.id == reactor.id:
        return

    notify(
        author,
        f'{display_name(reactor)} reacted {emoji} to your message in the discussion on task "{msg.task.title}".',
        msg.task,
    )


def notify_message_removed(message_id, remover_id):
    """Tell an author when someone else (a task manager) removed their message."""
    msg = _load_message(message_id)
    remover = User.objects.filter(pk=remover_id).first()
    if msg is None or remover is None:
        return

    author = msg.author
    if author is None or not author.is_active or author.id == remover.id:
        return

    notify(
        author,
        f'{display_name(remover)} removed your message from the discussion on task "{msg.task.title}".',
        msg.task,
    )
