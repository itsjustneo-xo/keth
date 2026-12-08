from rest_framework import permissions

from .models import ProjectStatus, Role


def _role(user):
    if not user or not user.is_authenticated:
        return None
    profile = getattr(user, "profile", None)
    return profile.role if profile else None


def is_super_admin(user):
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser:
        return True
    return _role(user) == Role.SUPER_ADMIN


def is_project_manager(user):
    return _role(user) == Role.PROJECT_MANAGER


def is_admin(user):
    return is_super_admin(user) or is_project_manager(user)


class IsSuperAdmin(permissions.BasePermission):
    def has_permission(self, request, view):  # type: ignore
        return is_super_admin(request.user)


class IsAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_admin(request.user)


class IsAdminOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):  # type: ignore
        if not request.user.is_authenticated:
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return is_admin(request.user)


def can_manage_project(user, project):
    if not user or not user.is_authenticated:
        return False

    if is_super_admin(user):
        return True

    return (
        project.created_by_id == user.id
        or project.lead_id == user.id
        or project.delegated_to.filter(id=user.id).exists()
    )


def can_view_project(user, project):
    if not user or not user.is_authenticated:
        return False

    if is_super_admin(user):
        return True

    return (
        can_manage_project(user, project) or project.members.filter(id=user.id).exists()
    )


class ProjectPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return can_view_project(request.user, obj)

        if obj.status == ProjectStatus.COMPLETED:
            return False

        return can_manage_project(request.user, obj)


def can_manage_task(user, task):
    if not user or not user.is_authenticated:
        return False

    return (
        is_super_admin(user)
        or can_manage_project(user, task.project)
        or task.created_by_id == user.id  # type: ignore
        or task.delegated_to.filter(id=user.id).exists()
    )


class TaskPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated

    def has_object_permission(self, request, view, obj):  # type: ignore

        is_related_user = (
            request.user == obj.created_by
            or obj.assignees.filter(id=request.user.id).exists()  # type: ignore
            or obj.reviewers.filter(id=request.user.id).exists()  # type: ignore
            or obj.delegated_to.filter(id=request.user.id).exists()  # type: ignore
        )

        if is_super_admin(request.user):
            return True

        if can_manage_task(request.user, obj):
            return True

        if request.method in permissions.SAFE_METHODS:
            return is_related_user

        if request.method == "DELETE":
            return False

        if request.method in ("PUT", "PATCH"):
            return is_related_user

        return is_related_user
