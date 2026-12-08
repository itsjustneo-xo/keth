from django.urls import include, path
from rest_framework.routers import DefaultRouter, SimpleRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    ActivityLogViewSet,
    DashboardView,
    ProjectDashboardView,
    DiscussionMessageViewSet,
    DiscussionUnreadSummaryView,
    ForgotPasswordView,
    InitiateLoginView,
    MeView,
    NotificationViewSet,
    ProjectViewSet,
    ResetPasswordView,
    TaskViewSet,
    UserViewSet,
    VerifyLoginOTPView,
)

router = DefaultRouter()
router.register(r"users", UserViewSet, basename="user")
router.register(r"projects", ProjectViewSet, basename="project")
router.register(r"tasks", TaskViewSet, basename="task")
router.register(r"notifications", NotificationViewSet, basename="notification")
router.register(r"activity-logs", ActivityLogViewSet, basename="activity-log")

# Task discussion: nested under /tasks/<task_id>/discussion/messages/...
discussion_router = SimpleRouter()
discussion_router.register(
    r"messages", DiscussionMessageViewSet, basename="task-discussion"
)

urlpatterns = [
    # Discussion routes must come BEFORE the main router so they match first.
    # Task ids are assumed to be integers; use <uuid:task_id> if Task uses UUIDs.
    path("tasks/<int:task_id>/discussion/", include(discussion_router.urls)),
    path(
        "discussion/unread/",
        DiscussionUnreadSummaryView.as_view(),
        name="discussion_unread",
    ),
    path("", include(router.urls)),
    path("dashboard/", DashboardView.as_view(), name="dashboard"),
    path(
        "dashboard/projects/<int:project_id>/",
        ProjectDashboardView.as_view(),
        name="project-dashboard",
    ),
    # MFA Login Endpoints
    path("auth/login/", InitiateLoginView.as_view(), name="initiate_login"),
    path("auth/verify-login/", VerifyLoginOTPView.as_view(), name="verify_login"),
    # Standard Token Refresh
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("auth/me/", MeView.as_view(), name="auth_me"),
    path("auth/forgot-password/", ForgotPasswordView.as_view(), name="forgot_password"),
    path("auth/reset-password/", ResetPasswordView.as_view(), name="reset_password"),
]
