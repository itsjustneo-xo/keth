# app/middleware.py
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.authentication import JWTAuthentication
from auditlog.context import set_actor

class JWTAuditlogMiddleware:
    """
    Ensures django-auditlog captures the real user from SimpleJWT Bearer tokens
    instead of defaulting to 'system'.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        user = getattr(request, "user", None)

        # 1. If not logged in via standard Django session cookies, check for JWT Bearer token
        if not user or isinstance(user, AnonymousUser):
            try:
                jwt_auth = JWTAuthentication()
                auth_result = jwt_auth.authenticate(request)
                if auth_result:
                    user, _ = auth_result
                    request.user = user
            except Exception:
                # Token expired or invalid; let DRF handle the 401 response in the view
                pass

        # 2. Extract client IP Address
        remote_addr = request.META.get("HTTP_X_FORWARDED_FOR")
        if remote_addr:
            remote_addr = remote_addr.split(",")[0].strip()
        else:
            remote_addr = request.META.get("REMOTE_ADDR")

        # 3. CRITICAL: set_actor MUST be used as a context manager (`with ...:`)
        if user and not isinstance(user, AnonymousUser):
            with set_actor(actor=user, remote_addr=remote_addr):
                return self.get_response(request)

        # Fallback for unauthenticated requests
        with set_actor(actor=None, remote_addr=remote_addr):
            return self.get_response(request)