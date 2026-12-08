import random
import re
from datetime import datetime, timedelta

from auditlog.models import LogEntry
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import User
from django.contrib.contenttypes.models import ContentType
from django.core.mail import EmailMessage
from django.db import transaction
from django.db.models import (
    Avg,
    BigIntegerField,
    Case,
    Count,
    DateField,
    DurationField,
    ExpressionWrapper,
    F,
    IntegerField,
    Max,
    Min,
    OuterRef,
    Prefetch,
    Q,
    Subquery,
    Value,
    When,
)
from django.db.models.functions import Coalesce, TruncDate
from django.forms import ValidationError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import serializers as drf_serializers
from rest_framework import status as http_status
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.filters import SearchFilter
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from app.services import (
    can_view_task,
    delete_stored_files,
    notify,
    notify_mentions_added,
    notify_message_removed,
    notify_new_message,
    notify_reaction,
    related_user_ids,
    run_after_commit,
    user_brief,
    visible_tasks_for,
)

from .filters import TaskFilter
from .models import (
    ActivityLog,
    DiscussionAttachment,
    DiscussionReaction,
    DiscussionReadState,
    LoginOTP,
    Notification,
    PasswordResetOTP,
    Project,
    ProjectStatus,
    Role,
    Task,
    TaskCategory,
    TaskDiscussionMessage,
    TaskPriority,
    TaskStatus,
    choice_label,
    log_activity,
)
from .permissions import (
    IsAdmin,
    IsSuperAdmin,
    ProjectPermission,
    TaskPermission,
    can_manage_task,
    is_admin,
    is_super_admin,
)
from .serializers import (
    MAX_EMOJI_PER_MESSAGE,
    MAX_FILES_PER_MESSAGE,
    ActivityLogSerializer,
    AssignableUserSerializer,
    DiscussionMessageSerializer,
    DiscussionMessageWriteSerializer,
    DiscussionReactionInputSerializer,
    EvidenceSerializer,
    NotificationSerializer,
    ProjectSerializer,
    TaskCommentSerializer,
    TaskSerializer,
    TaskUserSerializer,
    UserSerializer,
    serialize_user,
)


def _resolve_user(user_id):
    if not user_id:
        return None
    try:
        return User.objects.get(pk=int(user_id), is_active=True)
    except (User.DoesNotExist, ValueError, TypeError):
        return None


def tasks_visible_to(user):
    if is_super_admin(user):
        return Task.objects.all()

    ids = (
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

    return Task.objects.filter(id__in=ids).distinct()


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # SimpleJWT injects username/password fields dynamically in __init__.
        # Relax username requirement so frontend can post email/password.
        username_field = self.username_field  # type: ignore
        if username_field in self.fields:
            self.fields[username_field].required = False
            self.fields[username_field].allow_blank = True  # type: ignore
        self.fields["email"] = drf_serializers.EmailField(
            required=False, allow_blank=True
        )

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        profile = getattr(user, "profile", None)
        token["role"] = profile.role if profile else Role.RESOURCE
        return token

    def validate(self, attrs):
        # Allow login by email from the frontend mockup form.
        username_field = self.username_field  # type: ignore
        email = attrs.get("email")
        if not email and isinstance(self.initial_data, dict):
            email = self.initial_data.get("email")

        if not attrs.get(username_field) and email:
            user = User.objects.filter(email__iexact=email.strip()).first()
            if user:
                attrs[username_field] = user.username

        # SimpleJWT directly indexes attrs[self.username_field] and can raise
        # KeyError when only email is posted or email lookup finds no user.
        # Keep the key present so auth fails normally with 401/invalid creds.
        attrs.setdefault(username_field, "")

        attrs.pop("email", None)
        data = super().validate(attrs)
        data["user"] = serialize_user(self.user)  # type: ignore
        return data


class InitiateLoginView(APIView):
    permission_classes = []

    def post(self, request):
        email = request.data.get("email", "").strip()
        password = request.data.get("password", "")

        if not email or not password:
            return Response(
                {"status": False, "message": "Email and password are required."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if not user:
            return Response(
                {"status": False, "message": "Invalid email or password."},
                status=http_status.HTTP_401_UNAUTHORIZED,
            )

        if not user.check_password(password):
            return Response(
                {"status": False, "message": "Invalid email or password."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        # Check Env to Bypass MFA
        if not getattr(settings, "REQUIRE_MFA", True):
            refresh = RefreshToken.for_user(user)
            return Response(
                {
                    "status": True,
                    "mfa_bypassed": True,
                    "access": str(refresh.access_token),
                    "refresh": str(refresh),
                    "user": {
                        "id": user.id,  # type: ignore
                        "email": user.email,
                        "first_name": user.first_name,
                        "last_name": user.last_name,
                    },
                },
                status=http_status.HTTP_200_OK,
            )

        otp_code = f"{random.randint(100000, 999999)}"

        LoginOTP.objects.filter(user=user, is_used=False).update(is_used=True)
        LoginOTP.objects.create(user=user, otp=otp_code)

        print(f"\n==========================================")
        print(f"  LOGIN MFA CODE FOR {user.email}: {otp_code}")
        print(f"==========================================\n")

        try:
            message = EmailMessage(
                subject="KETH Login Verification Code",
                body=f"Hello {user.first_name or 'User'},\n\nYour login verification code is: {otp_code}\n\nThis code is valid for 5 minutes.\n\nBest regards,\nKETH Team",
                from_email="hello@demomailtrap.co",
                to=[user.email],
            )
            message.send(fail_silently=False)
        except Exception as e:
            print("Email dispatch error:", e)
            return Response(
                {
                    "status": False,
                    "message": "Failed to send verification email. Please try again.",
                },
                status=http_status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {
                "status": "otp_required",
                "message": f"Please enter the verification code sent to {user.email}.",
            },
            status=http_status.HTTP_200_OK,
        )


class ForgotPasswordView(APIView):
    permission_classes = []

    def post(self, request):
        email = request.data.get("email", "").strip()
        if not email:
            return Response(
                {"status": False, "message": "Email address is required."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if not user:
            return Response(
                {
                    "status": False,
                    "message": "No account found with this email address.",
                },
                status=http_status.HTTP_404_NOT_FOUND,
            )

        if not getattr(settings, "ENABLE_FORGOT_PASSWORD", True):
            return Response(
                {"status": False, "message": "Password reset is currently disabled."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        email = request.data.get("email", "").strip()

        otp_code = f"{random.randint(100000, 999999)}"

        PasswordResetOTP.objects.filter(user=user, is_used=False).update(is_used=True)
        PasswordResetOTP.objects.create(user=user, otp=otp_code)

        print(f"\n==========================================")
        print(f"  PASSWORD RESET CODE FOR {user.email}: {otp_code}")
        print(f"==========================================\n")

        log_activity(
            actor=user,
            entity_type="USER",
            action_type="UPDATE",
            description=f"requested a password reset code for '{user.username}'",
            changes={"reset_code": {"old": "None", "new": "Sent via email"}},
        )

        try:
            message = EmailMessage(
                subject="KETH Password Reset Code",
                body=f"Hello {user.first_name or 'User'},\n\nYour password reset verification code is: {otp_code}\n\nThis code is valid for 15 minutes.\n\nBest regards,\nKETH Team",
                from_email="hello@demomailtrap.co",
                to=[user.email],
            )
            # send_mail(
            #     subject="KETH Password Reset Code",
            #     message=f"Hello {user.first_name or 'User'},\n\nYour password reset verification code is: {otp_code}\n\nThis code is valid for 15 minutes.\n\nBest regards,\nKETH Team",
            #     from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@keth.com"),
            #     recipient_list=[user.email],
            #     fail_silently=True,
            # )
            message.send(fail_silently=False)

        except Exception as e:
            print("Email dispatch note:", e)

        return Response(
            {
                "status": True,
                "message": f"Verification code sent to {user.email}.",
            },
            status=http_status.HTTP_200_OK,
        )


class VerifyLoginOTPView(APIView):
    permission_classes = []

    def post(self, request):
        email = request.data.get("email", "").strip()
        otp = request.data.get("otp", "").strip()

        if not email or not otp:
            return Response(
                {
                    "status": False,
                    "message": "Email and verification code are required.",
                },
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if not user:
            return Response(
                {"status": False, "message": "Invalid request."},
                status=http_status.HTTP_401_UNAUTHORIZED,
            )

        # 1. Check if the OTP is correct and hasn't expired
        login_otp = (
            LoginOTP.objects.filter(user=user, otp=otp, is_used=False)
            .order_by("-created_at")
            .first()
        )

        if not login_otp or not login_otp.is_valid():
            return Response(
                {"status": False, "message": "Invalid or expired verification code."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        # 2. Mark OTP as used
        login_otp.is_used = True
        login_otp.save(update_fields=["is_used"])

        # 3. Generate the JWT Tokens!
        refresh = RefreshToken.for_user(user)

        # Optional: Add custom claims if your frontend relies on them inside the token
        refresh["email"] = user.email
        # refresh['role'] = user.role.name if hasattr(user, 'role') else ''

        # 4. Log the successful MFA login
        log_activity(
            actor=user,
            entity_type="USER",
            action_type="LOGIN",
            description=f"User '{user.email}' logged in successfully via Two-Step Verification.",
        )

        # 5. Return the payload your frontend api.ts expects
        return Response(
            {
                "status": True,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": {
                    "id": user.id,  # type: ignore
                    "email": user.email,
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                },
            },
            status=http_status.HTTP_200_OK,
        )


class ResetPasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        current_password = request.data.get("current_password", "").strip()
        new_password = request.data.get("new_password", "").strip()

        if not current_password or not new_password:
            return Response(
                {
                    "status": False,
                    "message": "Current password and new password are required.",
                },
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        if len(new_password) < 6:
            return Response(
                {
                    "status": False,
                    "message": "Password must be at least 6 characters long.",
                },
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        user = request.user

        if not user.check_password(current_password):
            return Response(
                {
                    "status": False,
                    "message": "Current password is incorrect.",
                },
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        if user.check_password(new_password):
            return Response(
                {
                    "status": False,
                    "message": "Your new password cannot be the same as your current password.",
                },
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        user.save()

        log_activity(
            actor=user,
            entity_type="USER",
            action_type="UPDATE",
            description=f"changed password for user '{user.username}'",
            changes={"password": {"old": "********", "new": "********"}},
        )

        return Response(
            {
                "status": True,
                "message": "Password updated successfully.",
            },
            status=http_status.HTTP_200_OK,
        )


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"user": serialize_user(request.user)})


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.filter(is_active=True).order_by("id")
    serializer_class = UserSerializer

    def get_permissions(self):
        if self.action == "create":
            return [IsAdmin()]
        if self.action in ["update", "partial_update", "destroy"]:
            return [IsSuperAdmin()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        user = serializer.save()
        profile = getattr(user, "profile", None)
        role = profile.role if profile else Role.RESOURCE

        log_activity(
            actor=self.request.user,
            entity_type="USER",
            action_type="CREATE",
            description=f"created user '{user.username}' ({user.email})",
            changes={
                "username": {"old": None, "new": user.username},
                "email": {"old": None, "new": user.email},
                "new": Role(role).label,
            },
        )

    def perform_update(self, serializer):
        old_user = self.get_object()
        old_profile = getattr(old_user, "profile", None)
        old_role = old_profile.role if old_profile else Role.RESOURCE

        user = serializer.save()
        new_profile = getattr(user, "profile", None)
        new_role = new_profile.role if new_profile else Role.RESOURCE

        changes = {}
        if old_role != new_role:
            changes["role"] = {
                "old": Role(old_role).label,
                "new": Role(new_role).label,
            }

        log_activity(
            actor=self.request.user,
            entity_type="USER",
            action_type="UPDATE",
            description=f"updated account details for '{user.username}'",
            changes=changes or {"profile": {"old": "Previous state", "new": "Updated"}},
        )

    @action(detail=False, methods=["get"], permission_classes=[IsAuthenticated])
    def assignable(self, request):
        users = self.get_queryset().filter(is_active=True)
        serializer = AssignableUserSerializer(users, many=True)
        return Response(serializer.data)

    def destroy(self, request, *args, **kwargs):
        user = self.get_object()
        if user == request.user:
            return Response(
                {"detail": "You cannot delete your own account."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )
        user.is_active = False
        user.save(update_fields=["is_active"])

        log_activity(
            actor=request.user,
            entity_type="USER",
            action_type="DELETE",
            description=f"deactivated user '{user.username}'",
            changes={"is_active": {"old": True, "new": False}},
        )

        return Response(status=http_status.HTTP_204_NO_CONTENT)


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [ProjectPermission]

    def get_queryset(self):
        user = self.request.user

        qs = (
            Project.objects.select_related("created_by", "lead")
            .prefetch_related("members", "delegated_to")
            .exclude(status=ProjectStatus.DELETED)
        )

        profile = getattr(user, "profile", None)

        if not profile:
            return Project.objects.none()

        # Super Admin sees everything
        if profile.role == Role.SUPER_ADMIN:
            return qs

        return qs.filter(
            Q(created_by=user) | Q(delegated_to=user) | Q(lead=user) | Q(members=user)
        ).distinct()

    def perform_create(self, serializer):
        project = serializer.save(created_by=self.request.user)

        if not project.lead:
            project.lead = self.request.user
            project.save(update_fields=["lead"])

        project.members.add(self.request.user)
        if project.lead != self.request.user:
            project.members.add(project.lead)

        log_activity(
            actor=self.request.user,
            project=project,
            entity_type="PROJECT",
            action_type="CREATE",
            description=f"created project '{project.name}'",
            changes={
                "name": {"old": None, "new": project.name},
                "status": {
                    "old": None,
                    "new": choice_label(ProjectStatus, project.status),
                },
            },
            role=ActivityLog.LogRole.PROJECT_MANAGER,
        )

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        project = self.get_object()
        old_status = project.status
        project.status = ProjectStatus.COMPLETED
        project.save(update_fields=["status"])
        log_activity(
            actor=request.user,
            project=project,
            entity_type="PROJECT",
            action_type="UPDATE",
            description=f"marked project '{project.name}' as COMPLETED",
            changes={
                "status": {
                    "old": ProjectStatus(old_status).label,
                    "new": ProjectStatus.COMPLETED.label,
                }
            },
            role=ActivityLog.LogRole.PROJECT_MANAGER,
        )
        return Response(self.get_serializer(project).data)

    @action(detail=True, methods=["post"])
    def reopen(self, request, pk=None):
        project = self.get_object()
        old_status = project.status
        project.status = ProjectStatus.ACTIVE
        project.save(update_fields=["status"])
        log_activity(
            actor=request.user,
            project=project,
            entity_type="PROJECT",
            action_type="UPDATE",
            description=f"marked project '{project.name}' as ACTIVE",
            changes={
                "status": {
                    "old": choice_label(ProjectStatus, old_status),
                    "new": ProjectStatus.ACTIVE.label,
                }
            },
            role=ActivityLog.LogRole.PROJECT_MANAGER,
        )
        return Response(self.get_serializer(project).data)

    @action(detail=True, methods=["post"])
    def hold(self, request, pk=None):
        project = self.get_object()
        old_status = project.status
        project.status = ProjectStatus.ON_HOLD
        project.save(update_fields=["status"])
        log_activity(
            actor=request.user,
            project=project,
            entity_type="PROJECT",
            action_type="UPDATE",
            description=f"marked project '{project.name}' as ON HOLD",
            changes={
                "status": {
                    "old": choice_label(ProjectStatus, old_status),
                    "new": ProjectStatus.ON_HOLD.label,
                }
            },
            role=ActivityLog.LogRole.PROJECT_MANAGER,
        )
        return Response(self.get_serializer(project).data)

    @action(detail=True, methods=["post"])
    def revoked(self, request, pk=None):
        project = self.get_object()
        old_status = project.status
        project.status = ProjectStatus.REVOKED
        project.save(update_fields=["status"])
        log_activity(
            actor=request.user,
            project=project,
            entity_type="PROJECT",
            action_type="UPDATE",
            description=f"marked project '{project.name}' as REVOKED",
            changes={
                "status": {
                    "old": choice_label(ProjectStatus, old_status),
                    "new": ProjectStatus.REVOKED.label,
                }
            },
            role=ActivityLog.LogRole.PROJECT_MANAGER,
        )
        return Response(self.get_serializer(project).data)

    @action(detail=True, methods=["post"])
    def delegate(self, request, pk=None):
        project = self.get_object()

        old_names = ", ".join(project.delegated_to.values_list("first_name", flat=True))

        user_ids = request.data.get("user_ids", [])
        users = User.objects.filter(id__in=user_ids, is_active=True)
        names = ", ".join(users.values_list("first_name", flat=True))

        old_delegate_ids = set(project.delegated_to.values_list("id", flat=True))
        new_delegate_ids = set(users.values_list("id", flat=True))

        project.delegated_to.set(users)

        removed_delegate_ids = old_delegate_ids - new_delegate_ids
        project.members.remove(*removed_delegate_ids)

        for user in users:
            project.members.add(user)
            notify(user, f'You have been delegated project "{project.name}".')

        removed_users = User.objects.filter(id__in=removed_delegate_ids)
        for user in removed_users:
            notify(user, f'You are no longer delegated to project "{project.name}".')

        log_activity(
            actor=request.user,
            project=project,
            entity_type="PROJECT",
            action_type="DELEGATE",
            description=f"delegated project '{project.name}' to {names}",
            changes={"delegated_to": {"old": old_names, "new": names}},
            role=ActivityLog.LogRole.PROJECT_MANAGER,
        )

        return Response(self.get_serializer(project).data)

    @action(detail=True, methods=["post"])
    def add_member(self, request, pk=None):
        project = self.get_object()

        user = _resolve_user(request.data.get("user_id"))
        if user is None:
            return Response(
                {"detail": "A valid user_id is required."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        project.members.add(user)
        notify(user, f'You have been added to the team for project "{project.name}".')

        log_activity(
            actor=request.user,
            project=project,
            entity_type="PROJECT",
            action_type="UPDATE",
            description=f"added '{user.get_full_name() or user.email}' to project '{project.name}'",
            changes={
                "members": {
                    "old": None,
                    "new": user.get_full_name() or user.email,
                }
            },
            role=ActivityLog.LogRole.PROJECT_MANAGER,
        )

        return Response(self.get_serializer(project).data)

    @action(detail=True, methods=["post"])
    def remove_member(self, request, pk=None):
        project = self.get_object()

        user = _resolve_user(request.data.get("user_id"))
        if user is None:
            return Response(
                {"detail": "A valid user_id is required."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        if project.lead_id == user.id:  # type: ignore
            return Response(
                {"detail": "Project lead cannot be removed from members."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        if project.delegated_to.filter(id=user.id).exists():  # type: ignore
            return Response(
                {"detail": "Delegated users cannot be removed from members."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        project.members.remove(user)
        notify(
            user,
            f'You have been removed from the team for project "{project.name}".',
        )

        log_activity(
            actor=request.user,
            project=project,
            entity_type="PROJECT",
            action_type="UPDATE",
            description=f"removed '{user.get_full_name() or user.email}' from project '{project.name}'",
            changes={
                "members": {
                    "old": user.get_full_name() or user.email,
                    "new": None,
                }
            },
            role=ActivityLog.LogRole.PROJECT_MANAGER,
        )

        return Response(self.get_serializer(project).data)

    def destroy(self, request, *args, **kwargs):
        project = self.get_object()
        old_status = project.status

        if old_status == ProjectStatus.COMPLETED:
            return Response(
                {"status": False, "message": "Completed projects cannot be deleted."},
                status=400,
            )

        project.status = ProjectStatus.DELETED
        project.save(update_fields=["status"])

        log_activity(
            actor=request.user,
            project=project,
            entity_type="PROJECT",
            action_type="DELETE",
            description=f"archived project '{project.name}'",
            changes={
                "status": {
                    "old": choice_label(ProjectStatus, old_status),
                    "new": ProjectStatus.DELETED.label,
                }
            },
            role=ActivityLog.LogRole.PROJECT_MANAGER,
        )

        return Response(
            {"detail": "Project archived successfully."}, status=http_status.HTTP_200_OK
        )

    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        project = get_object_or_404(
            Project.objects.prefetch_related("members", "delegated_to"),
            pk=pk,
        )
        self.check_object_permissions(request, project)

        if project.status != ProjectStatus.DELETED:
            return Response(
                {"detail": "Only archived projects can be restored."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        project.status = ProjectStatus.ACTIVE
        project.save(update_fields=["status"])

        log_activity(
            actor=request.user,
            project=project,
            entity_type="PROJECT",
            action_type="UPDATE",
            description=f"restored project '{project.name}'",
            changes={
                "status": {
                    "old": ProjectStatus.DELETED.label,
                    "new": ProjectStatus.ACTIVE.label,
                }
            },
            role=ActivityLog.LogRole.PROJECT_MANAGER,
        )

        serializer = self.get_serializer(project)
        return Response(serializer.data)

    @action(detail=False, methods=["get"])
    def archived(self, request):
        user = request.user
        profile = getattr(user, "profile", None)

        if not profile:
            return Response([], status=http_status.HTTP_200_OK)

        qs = Project.objects.filter(status=ProjectStatus.DELETED)

        if profile.role != Role.SUPER_ADMIN:
            qs = qs.filter(
                Q(created_by=user)
                | Q(delegated_to=user)
                | Q(lead=user)
                | Q(members=user)
            ).distinct()

        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["get"])
    def logs(self, request, pk=None):
        project = get_object_or_404(
            Project.objects.select_related("created_by", "lead").prefetch_related(
                "members", "delegated_to"
            ),
            pk=pk,
        )
        self.check_object_permissions(request, project)

        logs = project.activity_logs.all().select_related("actor")  # type: ignore

        serializer = ActivityLogSerializer(logs, many=True)
        return Response({"status": True, "data": serializer.data})


class TaskPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 100


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [TaskPermission]
    parser_classes = [JSONParser, FormParser, MultiPartParser]
    pagination_class = TaskPagination
    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
    ]

    filterset_class = TaskFilter

    search_fields = [
        "title",
        "description",
        "project__name",
        "assignees__first_name",
        "assignees__last_name",
        "assignees__email",
        "reviewers__first_name",
        "reviewers__last_name",
        "reviewers__email",
        "created_by__first_name",
        "created_by__last_name",
        "created_by__email",
    ]

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        sort = request.query_params.get("sort", "").strip()
        order = request.query_params.get("order", "").strip()

        sort_col = ""
        sortable_cols = [
            "updatedAt",
            "title",
            "category",
            "priority",
            "status",
            "createdAt",
            "plannedCompletionDate",
            "startDate",
            "closureDate",
        ]

        if sort and sort in sortable_cols:
            if order == "desc":
                sort_col += "-"

            sort_snake = re.sub(r"([a-z])([A-Z])", r"\1_\2", sort).lower()
            if sort_snake == "priority" or sort_snake == "status":
                sort_snake += "_order"
            sort_col += sort_snake
            queryset = queryset.order_by(sort_col)

        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    def get_queryset(self):
        priority_order = Case(
            When(priority=TaskPriority.LOW, then=Value(1)),
            When(priority=TaskPriority.MEDIUM, then=Value(2)),
            When(priority=TaskPriority.HIGH, then=Value(3)),
            When(priority=TaskPriority.CRITICAL, then=Value(4)),
            default=Value(0),  # fallback for unmatched values
            output_field=IntegerField(),
        )

        status_order = Case(
            When(status=TaskStatus.NEW, then=Value(0)),
            When(status=TaskStatus.IN_PROGRESS, then=Value(1)),
            When(status=TaskStatus.REVIEW_PENDING, then=Value(2)),
            When(status=TaskStatus.REVIEW_IN_PROGRESS, then=Value(3)),
            When(status=TaskStatus.TESTING_FAILED, then=Value(4)),
            When(status=TaskStatus.DEPLOYMENT_PENDING, then=Value(5)),
            When(status=TaskStatus.COMPLETED, then=Value(6)),
            When(status=TaskStatus.CLOSED, then=Value(7)),
            When(status=TaskStatus.ON_HOLD, then=Value(8)),
            When(status=TaskStatus.CANCELLED, then=Value(9)),
            default=Value(99),  # fallback for unmatched values
            output_field=IntegerField(),
        )

        qs = (
            Task.objects.select_related(
                "project",
                "created_by",
                "closed_by",
            )
            .prefetch_related(
                "evidence",
                "assignees",
                "reviewers",
                "delegated_to",
                "project__delegated_to",
                "project__members",
            )
            .annotate(
                priority_order=priority_order,
                status_order=status_order,
            )
        )
        qs = qs.filter(pk__in=tasks_visible_to(self.request.user).values("pk"))

        overdue = self.request.query_params.get("overdue")
        if overdue == "true":
            qs = qs.filter(planned_completion_date__lt=timezone.now().date()).exclude(
                status__in=[
                    TaskStatus.COMPLETED,
                    TaskStatus.CLOSED,
                    TaskStatus.CANCELLED,
                    TaskStatus.ON_HOLD,
                ]
            )
        elif overdue == "false":
            qs = qs.filter(
                Q(planned_completion_date__gte=timezone.now().date())
                | Q(planned_completion_date__isnull=True)
            ).exclude(
                status__in=[
                    TaskStatus.COMPLETED,
                    TaskStatus.CLOSED,
                    TaskStatus.CANCELLED,
                    TaskStatus.ON_HOLD,
                ]
            )
        return qs

    def perform_create(self, serializer):
        project = serializer.validated_data.get("project")

        if project and project.status == ProjectStatus.COMPLETED:
            raise ValidationError(
                {"project": "Cannot create tasks for a completed project."}
            )

        task = serializer.save(
            created_by=self.request.user,
            status=TaskStatus.NEW,
        )

        role = ActivityLog.LogRole.ASSIGNEE
        if is_super_admin(self.request.user):
            role = ActivityLog.LogRole.SUPER_ADMIN
        elif is_admin(self.request.user):
            role = ActivityLog.LogRole.PROJECT_MANAGER

        log_activity(
            actor=self.request.user,
            task=task,
            entity_type="TASK",
            action_type="CREATE",
            description=f"created task '{task.title}'",
            changes={
                "status": {
                    "old": None,
                    "new": TaskStatus.NEW.label,
                }
            },
            role=role,
        )

        users_notified = set()

        for assignee in task.assignees.all():
            notify(
                assignee,
                f'You have been assigned task "{task.title}".',
                task,
            )
            users_notified.add(assignee.id)

        for reviewer in task.reviewers.all():
            if reviewer.id not in users_notified:
                notify(
                    reviewer,
                    f'You are the reviewer for task "{task.title}".',
                    task,
                )

    def perform_update(self, serializer):
        instance = serializer.instance

        if instance is None:
            raise ValidationError("Task not found.")

        previous_assignee_ids = set(instance.assignees.values_list("id", flat=True))
        previous_reviewer_ids = set(instance.reviewers.values_list("id", flat=True))

        if not (
            can_manage_task(
                self.request.user,
                instance,
            )
        ):
            raise PermissionDenied(
                "Only the task creator, project owner, delegated project users, or Super Admin can edit task details."
            )

        if "planned_completion_date" in serializer.validated_data and not is_admin(
            self.request.user
        ):
            raise PermissionDenied(
                "Only Project Managers and Super Admins can modify planned completion dates."
            )

        task = serializer.save()

        current_assignee_ids = set(task.assignees.values_list("id", flat=True))
        current_reviewer_ids = set(task.reviewers.values_list("id", flat=True))
        new_assignee_ids = current_assignee_ids - previous_assignee_ids
        new_reviewer_ids = current_reviewer_ids - previous_reviewer_ids

        for assignee in task.assignees.filter(id__in=new_assignee_ids):
            notify(
                assignee,
                f'You have been assigned task "{task.title}".',
                task,
            )

        for reviewer in task.reviewers.filter(id__in=new_reviewer_ids):
            notify(
                reviewer,
                f'You are the reviewer for task "{task.title}".',
                task,
            )

    @action(detail=True, methods=["get", "post"])
    def evidence(self, request, pk=None):
        task = self.get_object()
        if request.method == "GET":
            serializer = EvidenceSerializer(
                task.evidence.all(), many=True, context={"request": request}
            )
            return Response(serializer.data)

        serializer = EvidenceSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save(task=task, uploaded_by=request.user)

        return Response(serializer.data, status=http_status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def transition(self, request, pk=None):
        task = self.get_object()

        target = request.data.get("status")
        user = request.user

        if target not in dict(TaskStatus.choices):
            return Response(
                {"detail": "Unknown status."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        old_status = task.status

        if old_status == TaskStatus.CLOSED:
            return Response(
                {
                    "detail": (
                        "Closed tasks cannot be modified. "
                        "Create a new task if additional work is required."
                    )
                },
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        if old_status == target:
            return Response(
                {"detail": "Task is already in this status."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        remarks = request.data.get("remarks", "").strip()
        hold_reason = request.data.get("hold_reason", "").strip()
        cancel_reason = request.data.get("cancel_reason", "").strip()
        closure_date = request.data.get("closure_date")

        # Validation

        if target not in [
            TaskStatus.ON_HOLD,
            TaskStatus.CANCELLED,
        ]:
            if not remarks:
                return Response(
                    {"remarks": "Remarks are required for this transition."},
                    status=http_status.HTTP_400_BAD_REQUEST,
                )

        if target == TaskStatus.ON_HOLD and not hold_reason:
            return Response(
                {"hold_reason": "Hold reason is required."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        if target == TaskStatus.CANCELLED and not cancel_reason:
            return Response(
                {"cancel_reason": "Cancel reason is required."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        is_assignee = task.assignees.filter(id=user.id).exists()
        is_reviewer = task.reviewers.filter(id=user.id).exists()

        if not can_manage_task(user, task):
            allowed = False

            # Hold / Cancel
            if target in [
                TaskStatus.ON_HOLD,
                TaskStatus.CANCELLED,
            ]:
                allowed = False

            # Assignee actions
            elif is_assignee:
                allowed = (
                    (old_status == TaskStatus.NEW and target == TaskStatus.IN_PROGRESS)
                    or (
                        old_status == TaskStatus.IN_PROGRESS
                        and target == TaskStatus.REVIEW_PENDING
                    )
                    or (
                        old_status == TaskStatus.TESTING_FAILED
                        and target == TaskStatus.IN_PROGRESS
                    )
                    or (
                        old_status == TaskStatus.DEPLOYMENT_PENDING
                        and target == TaskStatus.COMPLETED
                    )
                )

            # Reviewer actions
            elif is_reviewer:
                allowed = (
                    old_status == TaskStatus.REVIEW_PENDING
                    and target
                    in [
                        TaskStatus.REVIEW_IN_PROGRESS,
                        TaskStatus.TESTING_FAILED,
                    ]
                ) or (
                    old_status == TaskStatus.REVIEW_IN_PROGRESS
                    and target
                    in [
                        TaskStatus.DEPLOYMENT_PENDING,
                        TaskStatus.COMPLETED,
                        TaskStatus.TESTING_FAILED,
                    ]
                )

            if not allowed:
                return Response(
                    {"detail": "You are not allowed to perform this transition."},
                    status=http_status.HTTP_403_FORBIDDEN,
                )

        update_fields = ["status"]

        if target == TaskStatus.CLOSED:
            if old_status != TaskStatus.COMPLETED:
                return Response(
                    {"detail": ("Only completed tasks can be closed.")},
                    status=http_status.HTTP_400_BAD_REQUEST,
                )

            if not (is_admin(user) and can_manage_task(user, task)):
                return Response(
                    {"detail": ("Only project managers can close completed tasks.")},
                    status=http_status.HTTP_403_FORBIDDEN,
                )

            task.closed_at = timezone.now()
            task.closed_by = user
            update_fields.extend(
                [
                    "closed_at",
                    "closed_by",
                ]
            )

            if closure_date:
                try:
                    effective_closure_date = datetime.strptime(
                        closure_date,
                        "%Y-%m-%d",
                    ).date()

                except ValueError:
                    return Response(
                        {"closure_date": ("Expected format YYYY-MM-DD.")},
                        status=http_status.HTTP_400_BAD_REQUEST,
                    )

                task.closure_date = effective_closure_date
                update_fields.append("closure_date")

        if target in [
            TaskStatus.ON_HOLD,
            TaskStatus.CANCELLED,
        ]:
            task.previous_status = old_status
            update_fields.append("previous_status")

        if (
            old_status == TaskStatus.NEW
            and target == TaskStatus.IN_PROGRESS
            and not task.start_date
        ):
            task.start_date = timezone.now().date()
            update_fields.append("start_date")

        task.status = target

        if target not in [
            TaskStatus.ON_HOLD,
            TaskStatus.CANCELLED,
        ]:
            task.remarks = remarks
            update_fields.append("remarks")

        if target == TaskStatus.ON_HOLD:
            task.hold_reason = hold_reason
            update_fields.append("hold_reason")
        elif task.hold_reason:
            task.hold_reason = None
            update_fields.append("hold_reason")

        if target == TaskStatus.CANCELLED:
            task.cancel_reason = cancel_reason
            update_fields.append("cancel_reason")
        elif task.cancel_reason:
            task.cancel_reason = None
            update_fields.append("cancel_reason")

        if old_status == TaskStatus.ON_HOLD and target != TaskStatus.ON_HOLD:
            task.previous_status = None
            update_fields.append("previous_status")

        if target == TaskStatus.COMPLETED:
            task.closure_date = timezone.now().date()
            update_fields.append("closure_date")

        if old_status == TaskStatus.COMPLETED and target == TaskStatus.TESTING_FAILED:
            task.closure_date = None
            task.closed_at = None
            task.closed_by = None

            update_fields.extend(
                [
                    "closure_date",
                    "closed_at",
                    "closed_by",
                ]
            )

        task.save(update_fields=list(set(update_fields)))

        if target == TaskStatus.REVIEW_PENDING:
            for reviewer in task.reviewers.all():
                notify(
                    reviewer,
                    f'Task "{task.title}" is ready for review.',
                    task,
                )

        elif (
            old_status == TaskStatus.REVIEW_IN_PROGRESS
            and target == TaskStatus.TESTING_FAILED
        ):
            for assignee in task.assignees.all():
                notify(
                    assignee,
                    f'Task "{task.title}" failed review and was sent back.',
                    task,
                )

        elif target == TaskStatus.COMPLETED:
            for assignee in task.assignees.all():
                notify(
                    assignee,
                    f'Task "{task.title}" has been completed.',
                    task,
                )

            if task.created_by and task.created_by_id != user.id:
                notify(
                    task.created_by,
                    f'Task "{task.title}" has been completed.',
                    task,
                )

        elif target == TaskStatus.CLOSED:
            for assignee in task.assignees.all():
                notify(
                    assignee,
                    f'Task "{task.title}" has been closed.',
                    task,
                )

            if task.created_by and task.created_by_id != user.id:
                notify(
                    task.created_by,
                    f'Task "{task.title}" has been closed.',
                    task,
                )

        changes = {
            "status": {
                "old": choice_label(TaskStatus, old_status),
                "new": choice_label(TaskStatus, target),
            }
        }

        if remarks:
            changes["remarks"] = {
                "old": None,
                "new": remarks,
            }

        if target == TaskStatus.ON_HOLD:
            changes["hold_reason"] = {
                "old": None,
                "new": hold_reason,
            }

        if target == TaskStatus.CANCELLED:
            changes["cancel_reason"] = {
                "old": None,
                "new": cancel_reason,
            }

        if target == TaskStatus.CLOSED:
            changes["closed_by"] = {
                "old": None,
                "new": (user.get_full_name() or user.username),
            }

        description = (
            f"moved task '{task.title}' "
            f"from '{TaskStatus(old_status).label}' "
            f"to '{TaskStatus(target).label}'"
        )

        if remarks:
            description += f". Remarks: {remarks}"

        if target == TaskStatus.ON_HOLD:
            description = f"put task '{task.title}' on hold. " f"Reason: {hold_reason}"

        elif target == TaskStatus.CANCELLED:
            description = f"cancelled task '{task.title}'. " f"Reason: {cancel_reason}"

        elif target == TaskStatus.COMPLETED:
            description = f"completed task '{task.title}'. " f"Remarks: {remarks}"

        elif target == TaskStatus.CLOSED:
            description = f"closed task '{task.title}'. " f"Remarks: {remarks}"

        role = ActivityLog.LogRole.ASSIGNEE
        if old_status in [TaskStatus.REVIEW_PENDING, TaskStatus.REVIEW_IN_PROGRESS]:
            role = ActivityLog.LogRole.REVIEWER
        elif old_status == TaskStatus.COMPLETED:
            role = ActivityLog.LogRole.PROJECT_MANAGER

        log_activity(
            actor=user,
            task=task,
            entity_type="TASK",
            action_type="UPDATE",
            description=description,
            changes=changes,
            role=role,
        )

        return Response(self.get_serializer(task).data)

    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):
        task = self.get_object()

        if task.status != TaskStatus.ON_HOLD:
            return Response(
                {"detail": "Only on-hold tasks can be resumed."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        if not task.previous_status:
            return Response(
                {"detail": "Previous status not found."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        old_status = task.status

        task.status = task.previous_status
        task.previous_status = None
        task.hold_reason = None
        task.cancel_reason = None

        task.save(
            update_fields=[
                "status",
                "previous_status",
                "hold_reason",
                "cancel_reason",
            ]
        )

        role = ActivityLog.LogRole.ASSIGNEE
        if task.status in [TaskStatus.REVIEW_PENDING, TaskStatus.REVIEW_IN_PROGRESS]:
            role = ActivityLog.LogRole.REVIEWER
        elif task.status == TaskStatus.COMPLETED:
            role = ActivityLog.LogRole.PROJECT_MANAGER

        log_activity(
            actor=request.user,
            task=task,
            entity_type="TASK",
            action_type="UPDATE",
            description=(
                f"resumed task '{task.title}' " f"from {old_status} to {task.status}"
            ),
            changes={
                "status": {
                    "old": choice_label(TaskStatus, old_status),
                    "new": choice_label(TaskStatus, task.status),
                }
            },
            role=role,
        )

        return Response(self.get_serializer(task).data)

    @action(detail=True, methods=["post"])
    def delegate(self, request, pk=None):
        task = self.get_object()

        user = request.user

        if not can_manage_task(user, task):
            raise PermissionDenied("You are not allowed to add observers to this task.")

        user_ids = request.data.get("user_ids", [])

        users = User.objects.filter(
            id__in=user_ids,
            is_active=True,
        )

        found_ids = set(users.values_list("id", flat=True))

        missing_ids = set(user_ids) - found_ids

        if missing_ids:
            return Response(
                {"user_ids": f"Invalid user ids: {sorted(missing_ids)}"},
                status=http_status.HTTP_400_BAD_REQUEST,
            )

        old_names = ", ".join(
            [u.get_full_name() or u.username for u in task.delegated_to.all()]
        )

        task.delegated_to.set(users)

        new_names = ", ".join([u.get_full_name() or u.username for u in users])

        for delegated_user in users:
            notify(
                delegated_user,
                (
                    f"You have been added as an observer to"
                    f'Task "{task.title}"'
                    f"by "
                    f"{user.get_full_name() or user.username}."
                ),
                task,
            )

        role = ActivityLog.LogRole.ASSIGNEE
        if task.status in [TaskStatus.REVIEW_PENDING, TaskStatus.REVIEW_IN_PROGRESS]:
            role = ActivityLog.LogRole.REVIEWER
        elif task.status == TaskStatus.COMPLETED:
            role = ActivityLog.LogRole.PROJECT_MANAGER

        log_activity(
            actor=user,
            task=task,
            entity_type="TASK",
            action_type="DELEGATE",
            description=(f"Updated observers for '{task.title}' " f"- {new_names}. "),
            changes={
                "observers": {
                    "old": old_names or "-",
                    "new": new_names or "-",
                },
            },
            role=role,
        )

        return Response(self.get_serializer(task).data)

    @action(
        detail=True,
        methods=["get", "post"],
        parser_classes=[MultiPartParser, FormParser, JSONParser],
    )
    def comments(self, request, pk=None):

        task = self.get_object()

        if request.method == "GET":

            serializer = TaskCommentSerializer(
                task.comments.all(), many=True, context={"request": request}
            )

            return Response(serializer.data)

        serializer = TaskCommentSerializer(
            data=request.data, context={"request": request}
        )

        serializer.is_valid(raise_exception=True)

        serializer.save(task=task, user=request.user)

        return Response(serializer.data, status=http_status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def assignees(self, request, pk=None):

        task = self.get_object()

        serializer = TaskUserSerializer(task.assignees.all(), many=True)

        return Response({"status": True, "data": serializer.data})

    @action(detail=True, methods=["get"])
    def reviewers(self, request, pk=None):

        task = self.get_object()

        serializer = TaskUserSerializer(task.reviewers.all(), many=True)

        return Response({"status": True, "data": serializer.data})

    @action(detail=True, methods=["get"])
    def activity_logs(self, request, pk=None):
        task = self.get_object()
        content_type = ContentType.objects.get_for_model(task)

        # Query all auditlog entries for this specific task, newest first
        logs = LogEntry.objects.filter(
            content_type=content_type, object_pk=str(task.pk)
        ).order_by("-timestamp")

        serializer = ActivityLogSerializer(logs, many=True)
        return Response({"status": True, "data": serializer.data})

    @action(detail=True, methods=["get"])
    def logs(self, request, pk=None):
        """
        GET /api/tasks/{id}/logs/
        Returns the activity history exclusively for this task.
        """
        task = self.get_object()
        logs = task.activity_logs.all().select_related("actor")
        serializer = ActivityLogSerializer(logs, many=True)
        return Response({"status": True, "data": serializer.data})


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):  # type: ignore
        return Notification.objects.filter(recipient=self.request.user)

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save(update_fields=["is_read"])
        return Response(self.get_serializer(notif).data)

    @action(detail=False, methods=["post"])
    def read_all(self, request):
        self.get_queryset().update(is_read=True)
        return Response({"detail": "All notifications marked as read."})

    @action(detail=False, methods=["post", "delete"])
    def clear_all(self, request):
        self.get_queryset().delete()
        return Response({"detail": "All notifications cleared."})


def _days(td):
    """Convert a timedelta (or None) to fractional days, rounded to 1 dp."""
    if td is None:
        return 0
    return round(td.total_seconds() / 86400, 1)


class DashboardView(APIView):
    permission_classes = [IsAuthenticated]

    # ------------------------------------------------------------------
    # Scoping
    # ------------------------------------------------------------------
    def _visible_tasks(self, user):
        return tasks_visible_to(user)

    def _visible_projects(self, user):
        qs = Project.objects.exclude(status=ProjectStatus.DELETED)
        if is_super_admin(user):
            return qs
        ids = Project.objects.filter(
            Q(created_by=user) | Q(delegated_to=user) | Q(lead=user) | Q(members=user)
        ).values("pk")
        return qs.filter(pk__in=ids)

    # ------------------------------------------------------------------
    # Sections
    # ------------------------------------------------------------------
    @staticmethod
    def _grouped_counts(queryset, field, choices, exclude=()):
        counts = {value: 0 for value, _ in choices if value not in exclude}
        for row in queryset.order_by().values(field).annotate(c=Count("id")):
            if row[field] in counts:
                counts[row[field]] = row["c"]
        return counts

    @staticmethod
    def _completion_trend(tasks, today):
        trend_start = today - timedelta(days=6)

        completed_qs = (
            tasks.filter(
                status__in=[
                    TaskStatus.COMPLETED,
                    TaskStatus.CLOSED,
                ],
                closure_date__gte=trend_start,
                closure_date__lte=today,
            )
            .values("closure_date")
            .annotate(count=Count("id"))
        )
        created_qs = (
            tasks.annotate(created_date=TruncDate("created_at"))
            .filter(created_date__gte=trend_start, created_date__lte=today)
            .values("created_date")
            .annotate(count=Count("id"))
        )

        trend_map = {
            (today - timedelta(days=i)).isoformat(): {"created": 0, "completed": 0}
            for i in range(7)
        }
        for row in completed_qs:
            if row["closure_date"]:
                key = str(row["closure_date"])[:10]
                if key in trend_map:
                    trend_map[key]["completed"] = row["count"]
        for row in created_qs:
            if row["created_date"]:
                key = str(row["created_date"])[:10]
                if key in trend_map:
                    trend_map[key]["created"] = row["count"]

        return [
            {"date": k, "created": v["created"], "completed": v["completed"]}
            for k, v in sorted(trend_map.items())
        ]

    @staticmethod
    def _employee_stats(tasks):
        rows = (
            tasks.filter(assignees__isnull=False)
            .values("assignees")
            .annotate(
                assigned=Count("id", distinct=True),
                active_tasks=Count(
                    "id",
                    filter=~Q(
                        status__in=[
                            TaskStatus.COMPLETED,
                            TaskStatus.CLOSED,
                            TaskStatus.CANCELLED,
                            TaskStatus.ON_HOLD,
                        ]
                    ),
                    distinct=True,
                ),
                completed=Count(
                    "id",
                    filter=Q(
                        status__in=[
                            TaskStatus.COMPLETED,
                            TaskStatus.CLOSED,
                        ]
                    ),
                    distinct=True,
                ),
                completed_on_time=Count(
                    "id",
                    filter=Q(
                        status__in=[
                            TaskStatus.COMPLETED,
                            TaskStatus.CLOSED,
                        ],
                        closure_date__isnull=False,
                        planned_completion_date__isnull=False,
                        closure_date__lte=F("planned_completion_date"),
                    ),
                    distinct=True,
                ),
                completed_delayed=Count(
                    "id",
                    filter=Q(
                        status__in=[
                            TaskStatus.COMPLETED,
                            TaskStatus.CLOSED,
                        ],
                        closure_date__isnull=False,
                        planned_completion_date__isnull=False,
                        closure_date__gt=F("planned_completion_date"),
                    ),
                    distinct=True,
                ),
                on_hold=Count(
                    "id",
                    filter=Q(status=TaskStatus.ON_HOLD),
                    distinct=True,
                ),
            )
        )

        stats = {r["assignees"]: r for r in rows}

        users = (
            User.objects.filter(
                is_active=True,
                pk__in=stats.keys(),
            )
            .select_related("profile")
            .order_by("first_name", "last_name")
        )

        employee_distribution = []

        for user in users:
            s = stats[user.pk]

            display_name = (
                f"{user.first_name} {user.last_name}"
            ).strip() or user.username

            profile = getattr(user, "profile", None)

            effective_assigned = max(
                s["assigned"] - s["on_hold"],
                0,
            )

            completion_rate = (
                round(
                    min(
                        (s["completed"] / effective_assigned) * 100,
                        100,
                    ),
                    1,
                )
                if effective_assigned > 0
                else 0
            )

            on_time_rate = (
                round(
                    (s["completed_on_time"] / s["completed"]) * 100,
                    1,
                )
                if s["completed"] > 0
                else 0
            )

            performance_score = round(
                (completion_rate * 0.70) + (on_time_rate * 0.30),
                1,
            )

            if performance_score >= 85:
                performance_band = "EXCELLENT"
            elif performance_score >= 70:
                performance_band = "GOOD"
            elif performance_score >= 50:
                performance_band = "NEEDS_ATTENTION"
            else:
                performance_band = "CRITICAL"

            employee_distribution.append(
                {
                    "id": user.pk,
                    "name": display_name,
                    "role": (profile.get_role_display() if profile else "Resource"),
                    "assigned": s["assigned"],
                    "active_tasks": s["active_tasks"],
                    "completed": s["completed"],
                    "completed_on_time": s["completed_on_time"],
                    "completed_delayed": s["completed_delayed"],
                    "on_hold": s["on_hold"],
                    "completion_rate": completion_rate,
                    "on_time_rate": on_time_rate,
                    "performance": performance_score,
                    "performance_band": performance_band,
                }
            )

        return employee_distribution

    # ------------------------------------------------------------------
    # Endpoint
    # ------------------------------------------------------------------
    def get(self, request):
        user = request.user
        admin = is_admin(user)
        today = timezone.localdate()

        # Cancelled tasks never count toward the dashboard.
        tasks = self._visible_tasks(user).exclude(status=TaskStatus.CANCELLED)
        if not is_admin(user):
            tasks = tasks.filter(assignees=user).distinct()

        # 1 & 2. Status / category breakdowns
        status_counts_data = self._grouped_counts(
            tasks, "status", TaskStatus.choices, exclude=(TaskStatus.CANCELLED,)
        )
        category_counts_data = self._grouped_counts(
            tasks, "category", TaskCategory.choices
        )

        # 3-9. All scalar metrics in a single aggregate query
        this_week_start = today - timedelta(days=6)
        last_week_start = today - timedelta(days=13)
        last_week_end = today - timedelta(days=7)
        last_30_days = today - timedelta(days=30)

        completed_q = Q(
            status__in=[
                TaskStatus.COMPLETED,
                TaskStatus.CLOSED,
            ]
        )

        active_open_q = ~Q(
            status__in=[
                TaskStatus.COMPLETED,
                TaskStatus.CLOSED,
                TaskStatus.CANCELLED,
                TaskStatus.ON_HOLD,
            ]
        )

        delayed_q = active_open_q & Q(planned_completion_date__lt=today)

        on_track_q = active_open_q & (
            Q(planned_completion_date__isnull=True)
            | Q(planned_completion_date__gte=today)
        )

        has_dates = Q(closure_date__isnull=False, planned_completion_date__isnull=False)
        late_q = (
            completed_q & has_dates & Q(closure_date__gt=F("planned_completion_date"))
        )
        on_time_q = (
            completed_q & has_dates & Q(closure_date__lte=F("planned_completion_date"))
        )
        completed_this_week_q = completed_q & Q(
            closure_date__gte=this_week_start, closure_date__lte=today
        )
        completed_last_week_q = completed_q & Q(
            closure_date__gte=last_week_start, closure_date__lte=last_week_end
        )

        m = tasks.aggregate(
            total=Count("id"),
            completed=Count(
                "id",
                filter=completed_q,
            ),
            on_hold_tasks=Count(
                "id",
                filter=Q(status=TaskStatus.ON_HOLD),
            ),
            stuck_in_testing=Count(
                "id", filter=Q(status=TaskStatus.REVIEW_IN_PROGRESS)
            ),
            testing_failed=Count("id", filter=Q(status=TaskStatus.TESTING_FAILED)),
            critical_priority_open=Count(
                "id",
                filter=active_open_q & Q(priority=TaskPriority.CRITICAL),
            ),
            high_priority_open=Count(
                "id",
                filter=active_open_q & Q(priority=TaskPriority.HIGH),
            ),
            medium_priority_open=Count(
                "id",
                filter=active_open_q & Q(priority=TaskPriority.MEDIUM),
            ),
            low_priority_open=Count(
                "id",
                filter=active_open_q & Q(priority=TaskPriority.LOW),
            ),
            avg_duration=Avg(
                ExpressionWrapper(
                    F("closure_date") - F("start_date"), output_field=DurationField()
                ),
                filter=completed_q
                & Q(start_date__isnull=False, closure_date__isnull=False),
            ),
            avg_delay=Avg(
                ExpressionWrapper(
                    Value(today, output_field=DateField())
                    - F("planned_completion_date"),
                    output_field=DurationField(),
                ),
                filter=delayed_q,
            ),
            open_total=Count("id", filter=active_open_q),
            open_on_track=Count("id", filter=on_track_q),
            open_delayed=Count("id", filter=delayed_q),
            completed_on_time=Count("id", filter=on_time_q),
            completed_late=Count("id", filter=late_q),
            added_this_week=Count(
                "id",
                filter=Q(
                    created_at__date__gte=this_week_start, created_at__date__lte=today
                ),
            ),
            completed_this_week=Count("id", filter=completed_this_week_q),
            completed_late_this_week=Count("id", filter=completed_this_week_q & late_q),
            completed_last_30_days=Count(
                "id",
                filter=Q(
                    status__in=[
                        TaskStatus.COMPLETED,
                        TaskStatus.CLOSED,
                    ],
                    closure_date__gte=last_30_days,
                ),
            ),
            added_last_week=Count(
                "id",
                filter=Q(
                    created_at__date__gte=last_week_start,
                    created_at__date__lte=last_week_end,
                ),
            ),
            completed_last_week=Count("id", filter=completed_last_week_q),
        )

        timeliness_stats = {
            "open_total": m["open_total"],
            "open_on_track": m["open_on_track"],
            "open_delayed": m["open_delayed"],
            "completed_on_time": m["completed_on_time"],
            "completed_late": m["completed_late"],
        }

        completion_rate = (m["completed"] / m["total"]) * 100 if m["total"] > 0 else 0

        overall_on_time_rate = (
            (m["completed_on_time"] / m["completed"]) * 100 if m["completed"] > 0 else 0
        )

        backlog_health = (
            (m["open_total"] - m["open_delayed"] - (m["on_hold_tasks"] * 0.5))
            / m["open_total"]
            * 100
            if m["open_total"] > 0
            else 100
        )

        delivery_score = round(
            (
                completion_rate * 0.50
                + overall_on_time_rate * 0.30
                + backlog_health * 0.20
            ),
            1,
        )

        if delivery_score >= 85:
            delivery_status = "HEALTHY"
        elif delivery_score >= 70:
            delivery_status = "WATCH"
        else:
            delivery_status = "AT_RISK"

        completed_this_week = m["completed_this_week"]

        weekly_on_time_rate = (
            round(
                (completed_this_week - m["completed_late_this_week"])
                / completed_this_week
                * 100
            )
            if completed_this_week > 0
            else None
        )

        weekly_glance = {
            "added": m["added_this_week"],
            "completed": completed_this_week,
            "currently_delayed": m["open_delayed"],
            "completed_late": m["completed_late_this_week"],
            "net_backlog": m["added_this_week"] - completed_this_week,
            "on_time_rate": weekly_on_time_rate,
            "added_last_week": m["added_last_week"],
            "completed_last_week": m["completed_last_week"],
        }

        velocity = round(
            m["completed_last_30_days"] / 30,
            1,
        )

        days_7 = today - timedelta(days=7)
        days_15 = today - timedelta(days=15)
        days_30 = today - timedelta(days=30)

        aging = tasks.aggregate(
            days_0_7=Count(
                "id",
                filter=active_open_q & Q(created_at__date__gte=days_7),
            ),
            days_8_15=Count(
                "id",
                filter=active_open_q
                & Q(created_at__date__lt=days_7)
                & Q(created_at__date__gte=days_15),
            ),
            days_16_30=Count(
                "id",
                filter=active_open_q
                & Q(created_at__date__lt=days_15)
                & Q(created_at__date__gte=days_30),
            ),
            days_30_plus=Count(
                "id",
                filter=active_open_q & Q(created_at__date__lt=days_30),
            ),
        )

        # 5. Completion trend (last 7 days)
        completion_trend = self._completion_trend(tasks, today)

        # 6. Team workload (admin only)
        employee_distribution, overloaded_resources = [], []
        if admin:
            employee_distribution = self._employee_stats(tasks)
            overloaded_resources = sum(
                1 for e in employee_distribution if e["active_tasks"] > 5
            )

        # 7. Project status overview
        visible_projects = self._visible_projects(user)
        project_status_counts = self._grouped_counts(
            visible_projects,
            "status",
            ProjectStatus.choices,
            exclude=(ProjectStatus.DELETED,),
        )

        if admin:
            totals = {
                "projects": sum(project_status_counts.values()),
                "active_projects": project_status_counts.get(ProjectStatus.ACTIVE, 0),
                "tasks": m["total"],
                "users": User.objects.filter(is_active=True).count(),
            }
        else:
            totals = {"tasks": m["total"]}

        # 8. Recent activity: eager-load only for the 15 rows we serialize
        recent_tasks = TaskSerializer(
            tasks.select_related("project", "created_by", "closed_by")
            .prefetch_related("assignees", "reviewers", "delegated_to")
            .order_by("-updated_at")[:15],
            many=True,
            context={"request": request},
        ).data

        summary = {
            "total_tasks": m["total"],
            "completed_tasks": m["completed"],
            "open_tasks": m["open_total"],
            "on_hold_tasks": m["on_hold_tasks"],
            "delayed_tasks": m["open_delayed"],
            "completion_rate": (
                round((m["completed"] / m["total"]) * 100) if m["total"] else 0
            ),
        }

        priority_counts = {
            "CRITICAL": m["critical_priority_open"],
            "HIGH": m["high_priority_open"],
            "MEDIUM": m["medium_priority_open"],
            "LOW": m["low_priority_open"],
        }

        data = {
            "is_admin": admin,
            "summary": summary,
            "priority_counts": priority_counts,
            "delivery_score": {
                "score": delivery_score,
                "status": delivery_status,
                "completion_rate": round(completion_rate, 1),
                "on_time_rate": (
                    round(overall_on_time_rate, 1)
                    if overall_on_time_rate is not None
                    else None
                ),
                "backlog_health": round(backlog_health, 1),
            },
            "aging": aging,
            "totals": totals,
            "status_counts": status_counts_data,
            "category_counts": category_counts_data,
            "stuck_in_testing": m["stuck_in_testing"],
            "testing_failed": m["testing_failed"],
            "avg_duration": _days(m["avg_duration"]),
            "avg_delay": _days(m["avg_delay"]),
            "completion_trend": completion_trend,
            "timeliness_stats": timeliness_stats,
            "weekly_glance": weekly_glance,
            "employee_distribution": employee_distribution,
            "overloaded_resources": overloaded_resources,
            "project_status_counts": project_status_counts,
            "recent_tasks": recent_tasks,
        }
        return Response(data)


class ProjectDashboardView(DashboardView):
    permission_classes = [IsAuthenticated]

    def get(self, request, project_id):
        user = request.user
        today = timezone.localdate()

        project = get_object_or_404(
            self._visible_projects(user),
            pk=project_id,
        )

        tasks = (
            self._visible_tasks(user)
            .filter(project_id=project_id)
            .exclude(status=TaskStatus.CANCELLED)
        )

        if not is_admin(user):
            tasks = tasks.filter(assignees=user).distinct()

        # ------------------------------------------------------------------
        # Status / Category Breakdown
        # ------------------------------------------------------------------

        status_counts_data = self._grouped_counts(
            tasks,
            "status",
            TaskStatus.choices,
            exclude=(TaskStatus.CANCELLED,),
        )

        category_counts_data = self._grouped_counts(
            tasks,
            "category",
            TaskCategory.choices,
        )

        # ------------------------------------------------------------------
        # Dates
        # ------------------------------------------------------------------

        this_week_start = today - timedelta(days=6)
        last_week_start = today - timedelta(days=13)
        last_week_end = today - timedelta(days=7)

        completed_q = Q(
            status__in=[
                TaskStatus.COMPLETED,
                TaskStatus.CLOSED,
            ]
        )
        active_open_q = ~Q(
            status__in=[
                TaskStatus.COMPLETED,
                TaskStatus.CLOSED,
                TaskStatus.CANCELLED,
                TaskStatus.ON_HOLD,
            ]
        )

        delayed_q = active_open_q & Q(
            planned_completion_date__isnull=False,
            planned_completion_date__lt=today,
        )
        on_track_q = active_open_q & (
            Q(planned_completion_date__isnull=True)
            | Q(planned_completion_date__gte=today)
        )

        has_dates = Q(
            closure_date__isnull=False,
            planned_completion_date__isnull=False,
        )

        late_q = (
            completed_q & has_dates & Q(closure_date__gt=F("planned_completion_date"))
        )

        on_time_q = (
            completed_q & has_dates & Q(closure_date__lte=F("planned_completion_date"))
        )

        completed_this_week_q = completed_q & Q(
            closure_date__gte=this_week_start,
            closure_date__lte=today,
        )

        completed_last_week_q = completed_q & Q(
            closure_date__gte=last_week_start,
            closure_date__lte=last_week_end,
        )

        # ------------------------------------------------------------------
        # Single Aggregate Query
        # ------------------------------------------------------------------

        m = tasks.aggregate(
            total=Count("id"),
            stuck_in_testing=Count(
                "id",
                filter=Q(status=TaskStatus.REVIEW_IN_PROGRESS),
            ),
            testing_failed=Count(
                "id",
                filter=Q(status=TaskStatus.TESTING_FAILED),
            ),
            avg_duration=Avg(
                ExpressionWrapper(
                    F("closure_date") - F("start_date"),
                    output_field=DurationField(),
                ),
                filter=completed_q
                & Q(
                    start_date__isnull=False,
                    closure_date__isnull=False,
                ),
            ),
            avg_delay=Avg(
                ExpressionWrapper(
                    Value(today, output_field=DateField())
                    - F("planned_completion_date"),
                    output_field=DurationField(),
                ),
                filter=delayed_q,
            ),
            open_total=Count("id", filter=active_open_q),
            open_on_track=Count("id", filter=on_track_q),
            open_delayed=Count("id", filter=delayed_q),
            completed_on_time=Count("id", filter=on_time_q),
            completed_late=Count("id", filter=late_q),
            added_this_week=Count(
                "id",
                filter=Q(
                    created_at__date__gte=this_week_start,
                    created_at__date__lte=today,
                ),
            ),
            completed_this_week=Count(
                "id",
                filter=completed_this_week_q,
            ),
            completed_late_this_week=Count(
                "id",
                filter=completed_this_week_q & late_q,
            ),
            added_last_week=Count(
                "id",
                filter=Q(
                    created_at__date__gte=last_week_start,
                    created_at__date__lte=last_week_end,
                ),
            ),
            completed_last_week=Count(
                "id",
                filter=completed_last_week_q,
            ),
            high_priority_open=Count(
                "id",
                filter=active_open_q & Q(priority=TaskPriority.HIGH),
            ),
            critical_priority_open=Count(
                "id",
                filter=active_open_q & Q(priority=TaskPriority.CRITICAL),
            ),
            completed=Count(
                "id",
                filter=Q(
                    status__in=[
                        TaskStatus.COMPLETED,
                        TaskStatus.CLOSED,
                    ]
                ),
            ),
            on_hold_tasks=Count(
                "id",
                filter=Q(status=TaskStatus.ON_HOLD),
            ),
        )

        # ------------------------------------------------------------------
        # Timeliness
        # ------------------------------------------------------------------

        timeliness_stats = {
            "open_total": m["open_total"],
            "open_on_track": m["open_on_track"],
            "open_delayed": m["open_delayed"],
            "completed_on_time": m["completed_on_time"],
            "completed_late": m["completed_late"],
        }

        completed_this_week = m["completed_this_week"]

        on_time_rate = (
            round(
                (completed_this_week - m["completed_late_this_week"])
                / completed_this_week
                * 100
            )
            if completed_this_week
            else None
        )

        weekly_glance = {
            "added": m["added_this_week"],
            "completed": completed_this_week,
            "currently_delayed": m["open_delayed"],
            "completed_late": m["completed_late_this_week"],
            "net_backlog": (m["added_this_week"] - completed_this_week),
            "on_time_rate": on_time_rate,
            "added_last_week": m["added_last_week"],
            "completed_last_week": m["completed_last_week"],
        }

        # ------------------------------------------------------------------
        # Trend
        # ------------------------------------------------------------------

        completion_trend = self._completion_trend(
            tasks,
            today,
        )

        # ------------------------------------------------------------------
        # Team Metrics
        # ------------------------------------------------------------------

        employee_distribution = self._employee_stats(tasks)

        # ------------------------------------------------------------------
        # Project Progress
        # ------------------------------------------------------------------

        total_tasks = m["total"]
        completed_tasks = m["completed"]

        progress_percentage = (
            round((completed_tasks / total_tasks) * 100) if total_tasks else 0
        )

        # ------------------------------------------------------------------
        # Recent Activity
        # ------------------------------------------------------------------

        recent_tasks = TaskSerializer(
            tasks.select_related(
                "project",
                "created_by",
                "closed_by",
            )
            .prefetch_related(
                "assignees",
                "reviewers",
                "delegated_to",
            )
            .order_by("-updated_at")[:15],
            many=True,
            context={"request": request},
        ).data

        project_dates = tasks.aggregate(
            start_date=Min("start_date"),
            end_date=Max("planned_completion_date"),
        )

        # ------------------------------------------------------------------
        # Response
        # ------------------------------------------------------------------

        return Response(
            {
                "project": {
                    "id": project.id,
                    "name": project.name,
                    "status": project.status,
                    "lead": (
                        (
                            f"{project.lead.first_name} " f"{project.lead.last_name}"
                        ).strip()
                        if project.lead
                        else None
                    ),
                    "planned_start_date": project_dates["start_date"],
                    "planned_end_date": project_dates["end_date"],
                },
                "summary": {
                    "total_tasks": total_tasks,
                    "completed_tasks": completed_tasks,
                    "open_tasks": m["open_total"],
                    "on_hold_tasks": m["on_hold_tasks"],
                    "delayed_tasks": m["open_delayed"],
                    "progress_percentage": progress_percentage,
                    "high_priority_open": m["high_priority_open"],
                    "critical_priority_open": m["critical_priority_open"],
                },
                "status_counts": status_counts_data,
                "category_counts": category_counts_data,
                "stuck_in_testing": m["stuck_in_testing"],
                "testing_failed": m["testing_failed"],
                "avg_duration": _days(m["avg_duration"]),
                "avg_delay": _days(m["avg_delay"]),
                "completion_trend": completion_trend,
                "timeliness_stats": timeliness_stats,
                "weekly_glance": weekly_glance,
                "employee_distribution": employee_distribution,
                "recent_tasks": recent_tasks,
                "delay_counts": {
                    "completed_delayed": m["completed_late"],
                    "active_delayed": m["open_delayed"],
                },
            }
        )


class ActivityLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    GET /api/activity-logs/
    Returns the global activity feed exclusively for Super Admins.
    """

    queryset = ActivityLog.objects.all().select_related("actor", "project", "task")
    serializer_class = ActivityLogSerializer
    permission_classes = [IsSuperAdmin]  # Uses your existing IsSuperAdmin permission!

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({"status": True, "data": serializer.data})


User = get_user_model()

DEFAULT_PAGE_SIZE = 30
MAX_PAGE_SIZE = 100
MAX_SYNC_RESULTS = 200


class DiscussionMessageViewSet(viewsets.GenericViewSet):
    """
    /tasks/<task_id>/discussion/messages/...

    Anyone who can see the task can read and post. Responses use the same
    {"status": true, "data": ...} envelope as your other newer endpoints.
    """

    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser, FormParser, MultiPartParser]
    lookup_value_regex = r"\d+"

    # ------------------------------------------------------------------
    # Plumbing
    # ------------------------------------------------------------------
    def get_task(self):
        if not hasattr(self, "_task"):
            task = (
                visible_tasks_for(self.request.user)
                .select_related("project", "created_by")
                .filter(pk=self.kwargs["task_id"])
                .first()
            )
            if task is None:
                # Same response whether it doesn't exist or isn't visible.
                raise NotFound("Task not found.")
            self._task = task
        return self._task

    def get_queryset(self):  # type: ignore[override]
        return (
            TaskDiscussionMessage.objects.filter(task=self.get_task())
            .select_related("author", "parent", "parent__author")
            .prefetch_related(
                "attachments",
                "mentions",
                "parent__attachments",
                Prefetch(
                    "reactions",
                    queryset=DiscussionReaction.objects.select_related("user").order_by(
                        "created_at", "id"
                    ),
                ),
            )
        )

    def _can_moderate(self):
        if not hasattr(self, "_moderate"):
            user, task = self.request.user, self.get_task()
            self._moderate = bool(is_super_admin(user) or can_manage_task(user, task))
        return self._moderate

    def _serialize(self, instance, many=False):
        return DiscussionMessageSerializer(
            instance,
            many=many,
            context={"request": self.request, "can_moderate": self._can_moderate()},
        ).data

    def _ensure_writable(self, task):
        if task.status == TaskStatus.CANCELLED:
            raise PermissionDenied("The discussion is locked for cancelled tasks.")

    @staticmethod
    def _int_param(request, name, default=None, minimum=1, maximum=None):
        raw = request.query_params.get(name)
        if raw in (None, ""):
            return default
        try:
            value = int(raw)
        except ValueError:
            raise ValidationError({name: "Must be an integer."})
        value = max(value, minimum)
        return min(value, maximum) if maximum else value

    # ------------------------------------------------------------------
    # Read-state helpers
    # ------------------------------------------------------------------
    def _last_read_id(self, task):
        return (
            DiscussionReadState.objects.filter(task=task, user=self.request.user)
            .values_list("last_read_message_id", flat=True)
            .first()
            or 0
        )

    def _unread_count(self, task):
        return (
            TaskDiscussionMessage.objects.filter(
                task=task, is_deleted=False, id__gt=self._last_read_id(task)
            )
            .exclude(author=self.request.user)
            .count()
        )

    def _mark_read(self, task, user, upto):
        state, created = DiscussionReadState.objects.get_or_create(
            task=task, user=user, defaults={"last_read_message_id": upto}
        )
        if not created and state.last_read_message_id < upto:
            state.last_read_message_id = upto
            state.save(update_fields=["last_read_message_id", "updated_at"])

    # ------------------------------------------------------------------
    # Input resolution
    # ------------------------------------------------------------------
    def _resolve_parent(self, task, parent_id):
        if not parent_id:
            return None
        parent = TaskDiscussionMessage.objects.filter(pk=parent_id, task=task).first()
        if parent is None:
            raise ValidationError(
                {"parent": "Parent message not found in this discussion."}
            )
        if parent.is_deleted:
            raise ValidationError({"parent": "You cannot reply to a deleted message."})
        return parent

    def _resolve_mentions(self, task, ids):
        ids = set(ids) - {self.request.user.id}
        if not ids:
            return []

        users = list(User.objects.filter(id__in=ids, is_active=True))
        missing = ids - {u.id for u in users}
        if missing:
            raise ValidationError(
                {"mention_ids": f"Invalid user ids: {sorted(missing)}"}
            )

        # You can only tag people who can actually open this task.
        blocked = [u for u in users if not can_view_task(u, task)]
        if blocked:
            names = ", ".join(u.get_full_name() or u.username for u in blocked)
            raise ValidationError(
                {"mention_ids": f"These users cannot access this task: {names}"}
            )
        return users

    @staticmethod
    def _save_attachments(message, items, created):
        for item in items:
            created.append(
                DiscussionAttachment.objects.create(
                    message=message,
                    file=item["file"],
                    original_name=item["name"],
                    content_type=item["content_type"],
                    size=item["size"],
                    is_image=item["is_image"],
                    width=item["width"],
                    height=item["height"],
                )
            )

    @staticmethod
    def _discard_files(attachments):
        """Remove files already written to storage when the transaction failed."""
        for att in attachments:
            try:
                att.file.storage.delete(att.file.name)
            except Exception:  # noqa: BLE001
                pass

    # ------------------------------------------------------------------
    # GET  /tasks/<id>/discussion/messages/
    #   ?limit=30            latest page (oldest -> newest)
    #   ?before_id=123       older page (scroll up)
    #   ?since=<ISO time>    everything new OR changed (edits, deletes,
    #                        reactions) since then; use for polling
    # ------------------------------------------------------------------
    def list(self, request, *args, **kwargs):
        task = self.get_task()
        qs = self.get_queryset()
        limit = self._int_param(
            request, "limit", DEFAULT_PAGE_SIZE, maximum=MAX_PAGE_SIZE
        )

        since_raw = request.query_params.get("since")
        # Safety margin so a message committed mid-request is never missed;
        # clients merge by id, so overlap is harmless.
        server_time = (timezone.now() - timedelta(seconds=5)).isoformat()

        if since_raw:
            since = parse_datetime(since_raw.replace(" ", "+"))
            if since is None:
                raise ValidationError({"since": "Invalid ISO 8601 datetime."})
            if timezone.is_naive(since):
                since = timezone.make_aware(since)

            messages = list(
                qs.filter(updated_at__gt=since).order_by("updated_at", "id")[
                    :MAX_SYNC_RESULTS
                ]
            )
            has_more_before = False
        else:
            before_id = self._int_param(request, "before_id")
            if before_id:
                qs = qs.filter(id__lt=before_id)
            page = list(qs.order_by("-id")[: limit + 1])
            has_more_before = len(page) > limit
            messages = page[:limit][::-1]

        latest_id = (
            TaskDiscussionMessage.objects.filter(task=task).aggregate(m=Max("id"))["m"]
            or 0
        )

        return Response(
            {
                "status": True,
                "data": {
                    "results": self._serialize(messages, many=True),
                    "has_more_before": has_more_before,
                    "latest_id": latest_id,
                    "unread_count": self._unread_count(task),
                    "server_time": server_time,
                },
            }
        )

    def retrieve(self, request, *args, **kwargs):
        message = self.get_object()
        return Response({"status": True, "data": self._serialize(message)})

    # ------------------------------------------------------------------
    # POST /tasks/<id>/discussion/messages/
    # JSON or multipart: body, parent, mention_ids[], attachments[]
    # ------------------------------------------------------------------
    def create(self, request, *args, **kwargs):
        task = self.get_task()
        self._ensure_writable(task)

        serializer = DiscussionMessageWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        body = (data.get("body") or "").strip()
        uploads = data.get("attachments", [])
        if not body and not uploads:
            raise ValidationError({"body": "Write a message or attach a file."})

        parent = self._resolve_parent(task, data.get("parent"))
        mentions = self._resolve_mentions(task, data.get("mention_ids", []))

        created = []
        try:
            with transaction.atomic():
                message = TaskDiscussionMessage.objects.create(
                    task=task,
                    author=request.user,
                    body=body,
                    parent=parent,
                )
                if mentions:
                    message.mentions.set(mentions)
                self._save_attachments(message, uploads, created)
                self._mark_read(task, request.user, message.id)
                run_after_commit(notify_new_message, message.id)
        except Exception:
            self._discard_files(created)
            raise

        message = self.get_queryset().get(pk=message.pk)
        return Response(
            {"status": True, "data": self._serialize(message)},
            status=http_status.HTTP_201_CREATED,
        )

    # ------------------------------------------------------------------
    # PATCH /tasks/<id>/discussion/messages/<id>/
    # body, mention_ids[], attachments[] (add), remove_attachment_ids[]
    # ------------------------------------------------------------------
    def partial_update(self, request, *args, **kwargs):
        task = self.get_task()
        self._ensure_writable(task)

        message = self.get_object()
        if message.is_deleted:
            raise ValidationError("This message has been deleted.")
        if message.author_id != request.user.id:
            raise PermissionDenied("You can only edit your own messages.")

        serializer = DiscussionMessageWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        new_body = data["body"].strip() if "body" in data else message.body
        uploads = data.get("attachments", [])
        remove_ids = set(data.get("remove_attachment_ids", []))

        existing = list(message.attachments.all())
        to_remove = [a for a in existing if a.id in remove_ids]
        remaining = len(existing) - len(to_remove) + len(uploads)

        if not new_body and remaining == 0:
            raise ValidationError({"body": "A message cannot be empty."})
        if remaining > MAX_FILES_PER_MESSAGE:
            raise ValidationError(
                {
                    "attachments": f"A message can have at most "
                    f"{MAX_FILES_PER_MESSAGE} attachments."
                }
            )

        mentions, added_ids = None, set()
        if "mention_ids" in data:
            previous = {u.id for u in message.mentions.all()}
            mentions = self._resolve_mentions(task, data["mention_ids"])
            added_ids = {u.id for u in mentions} - previous

        changed = new_body != message.body or bool(to_remove) or bool(uploads)
        stale_files = [(a.file.storage, a.file.name) for a in to_remove]

        created = []
        try:
            with transaction.atomic():
                message.body = new_body
                if changed:
                    message.edited_at = timezone.now()
                message.save()

                if mentions is not None:
                    message.mentions.set(mentions)
                for att in to_remove:
                    att.delete()
                self._save_attachments(message, uploads, created)

                if stale_files:
                    run_after_commit(delete_stored_files, stale_files)
                if added_ids:
                    run_after_commit(notify_mentions_added, message.id, list(added_ids))
        except Exception:
            self._discard_files(created)
            raise

        message = self.get_queryset().get(pk=message.pk)
        return Response({"status": True, "data": self._serialize(message)})

    # ------------------------------------------------------------------
    # DELETE /tasks/<id>/discussion/messages/<id>/
    # Author or a task manager/super admin. Soft delete; returns the tombstone.
    # ------------------------------------------------------------------
    def destroy(self, request, *args, **kwargs):
        message = self.get_object()
        user = request.user

        if message.is_deleted:
            return Response({"status": True, "data": self._serialize(message)})
        if message.author_id != user.id and not self._can_moderate():
            raise PermissionDenied("You cannot delete this message.")

        stale_files = [(a.file.storage, a.file.name) for a in message.attachments.all()]

        with transaction.atomic():
            message.is_deleted = True
            message.deleted_at = timezone.now()
            message.deleted_by = user
            message.save()
            message.attachments.all().delete()
            message.reactions.all().delete()

            run_after_commit(delete_stored_files, stale_files)
            if message.author_id and message.author_id != user.id:
                run_after_commit(notify_message_removed, message.id, user.id)

        message = self.get_queryset().get(pk=message.pk)
        return Response({"status": True, "data": self._serialize(message)})

    # ------------------------------------------------------------------
    # POST /tasks/<id>/discussion/messages/<id>/react/   {"emoji": "👍"}
    # Toggles: adds the reaction, or removes it if you already reacted.
    # ------------------------------------------------------------------
    @action(detail=True, methods=["post"])
    def react(self, request, *args, **kwargs):
        task = self.get_task()
        self._ensure_writable(task)

        message = self.get_object()
        if message.is_deleted:
            raise ValidationError("You cannot react to a deleted message.")

        serializer = DiscussionReactionInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        emoji = serializer.validated_data["emoji"]

        with transaction.atomic():
            reaction, created = DiscussionReaction.objects.get_or_create(
                message=message, user=request.user, emoji=emoji
            )
            if created:
                distinct = message.reactions.values("emoji").distinct().count()
                if distinct > MAX_EMOJI_PER_MESSAGE:
                    # Raising inside atomic() rolls the new reaction back.
                    raise ValidationError(
                        "This message already has the maximum number of "
                        "different reactions."
                    )
                run_after_commit(notify_reaction, message.id, request.user.id, emoji)
            else:
                reaction.delete()
            message.touch()

        message = self.get_queryset().get(pk=message.pk)
        return Response(
            {
                "status": True,
                "data": {"added": created, "message": self._serialize(message)},
            }
        )

    # ------------------------------------------------------------------
    # POST /tasks/<id>/discussion/messages/read/   {"message_id": 123} (optional)
    # ------------------------------------------------------------------
    @action(detail=False, methods=["post"])
    def read(self, request, *args, **kwargs):
        task = self.get_task()

        latest = (
            TaskDiscussionMessage.objects.filter(task=task).aggregate(m=Max("id"))["m"]
            or 0
        )
        upto = latest
        raw = request.data.get("message_id")
        if raw not in (None, ""):
            try:
                upto = min(int(raw), latest)
            except (TypeError, ValueError):
                raise ValidationError({"message_id": "Must be an integer."})

        self._mark_read(task, request.user, upto)
        return Response(
            {"status": True, "data": {"unread_count": self._unread_count(task)}}
        )

    # ------------------------------------------------------------------
    # GET /tasks/<id>/discussion/messages/participants/?q=ann
    # For the @mention picker. Without q: people connected to the task.
    # With q: searches all users but only returns those who can see the task.
    # ------------------------------------------------------------------
    @action(detail=False, methods=["get"])
    def participants(self, request, *args, **kwargs):
        task = self.get_task()
        q = request.query_params.get("q", "").strip()

        if q:
            candidates = (
                User.objects.filter(is_active=True)
                .filter(
                    Q(first_name__icontains=q)
                    | Q(last_name__icontains=q)
                    | Q(username__icontains=q)
                    | Q(email__icontains=q)
                )
                .exclude(pk=request.user.pk)
                .order_by("first_name", "last_name")[:30]
            )
            users = [u for u in candidates if can_view_task(u, task)]
        else:
            users = list(
                User.objects.filter(id__in=related_user_ids(task), is_active=True)
                .exclude(pk=request.user.pk)
                .order_by("first_name", "last_name")
            )

        return Response({"status": True, "data": [user_brief(u) for u in users]})


class DiscussionUnreadSummaryView(APIView):
    """
    GET /discussion/unread/
    Unread discussion counts per task, for badges on the task list.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user

        visible = Task.objects.filter(pk__in=visible_tasks_for(user).values("pk"))
        last_read = DiscussionReadState.objects.filter(
            task=OuterRef("pk"), user=user
        ).values("last_read_message_id")[:1]

        rows = (
            visible.annotate(
                _last_read=Coalesce(
                    Subquery(last_read, output_field=BigIntegerField()),
                    Value(0, output_field=BigIntegerField()),
                )
            )
            .annotate(
                unread=Count(
                    "discussion_messages",
                    filter=Q(
                        discussion_messages__is_deleted=False,
                        discussion_messages__id__gt=F("_last_read"),
                    )
                    & ~Q(discussion_messages__author=user),
                )
            )
            .filter(unread__gt=0)
            .values("id", "unread")
        )

        per_task = {row["id"]: row["unread"] for row in rows}
        return Response(
            {
                "status": True,
                "data": {
                    "total_unread": sum(per_task.values()),
                    "tasks": per_task,
                },
            }
        )
