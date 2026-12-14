import logging

from django.db import DatabaseError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger("mediconnect.api")


def _request_context(context):
    request = context.get("request")
    view = context.get("view")
    user = getattr(request, "user", None)
    return (
        f"{getattr(request, 'method', '?')} {getattr(request, 'path', '?')} "
        f"view={view.__class__.__name__ if view else '?'} "
        f"user_id={getattr(user, 'id', None)}"
    )


def api_exception_handler(exc, context):
    ctx = _request_context(context)
    response = drf_exception_handler(exc, context)

    if response is not None:
        if response.status_code >= 500:
            logger.error("API error %s on %s", response.status_code, ctx, exc_info=exc)
        else:
            logger.warning("API %s on %s: %s", response.status_code, ctx, response.data)
        return response

    if isinstance(exc, DatabaseError):
        logger.error("Database error on %s", ctx, exc_info=exc)
        return Response(
            {"detail": "Database is unavailable. Check server logs for details."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    logger.error("Unhandled exception on %s", ctx, exc_info=exc)
    return Response(
        {"detail": "Internal server error. Check server logs for details."},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
