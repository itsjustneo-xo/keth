import logging
import traceback

from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """
    Logs all DRF exceptions to terminal and log files.

    Catches:
    - ValidationError
    - PermissionDenied
    - NotAuthenticated
    - AuthenticationFailed
    - NotFound
    - ParseError
    - Any DRF-handled exception
    """

    response = exception_handler(exc, context)

    request = context.get("request")
    view = context.get("view")

    if response is not None:
        logger.error(
            "\n"
            "=== API EXCEPTION ===\n"
            f"View: {view.__class__.__name__ if view else 'Unknown'}\n"
            f"Method: {request.method if request else 'Unknown'}\n"
            f"Path: {request.path if request else 'Unknown'}\n"
            f"User: {request.user if request and request.user.is_authenticated else 'Anonymous'}\n"
            f"Status Code: {response.status_code}\n"
            f"Exception: {exc.__class__.__name__}\n"
            f"Response: {response.data}\n"
            "====================="
        )

    return response


def log_unhandled_exception(exc, request=None):
    """
    Helper for manually logging unexpected exceptions.
    """

    logger.exception(
        "\n"
        "=== UNHANDLED EXCEPTION ===\n"
        f"Method: {request.method if request else 'Unknown'}\n"
        f"Path: {request.path if request else 'Unknown'}\n"
        f"Exception: {exc}\n"
        f"Traceback:\n{traceback.format_exc()}"
        "\n==========================="
    )
