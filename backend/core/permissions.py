# app/permissions.py
from rest_framework import permissions


class IsDoctor(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, "role", None) == "doctor"
        )


class IsPatient(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, "role", None) == "patient"
        )


class IsDoctorOrPatient(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, "role", None) in ("doctor", "patient")
        )

class IsOwnerOrReadOnly(permissions.BasePermission):
    """
    Custom permission: Only owners (doctor or patient) can view/edit their own records.
    """

    def has_object_permission(self, request, view, obj):
        user = request.user

        # Safe methods (GET, HEAD, OPTIONS) are always allowed
        if request.method in permissions.SAFE_METHODS:
            return True

        # For appointments
        if hasattr(obj, "patient") and hasattr(user, "patient"):
            return obj.patient == user.patient

        if hasattr(obj, "doctor") and hasattr(user, "doctor"):
            return obj.doctor == user.doctor

        # For availability
        if hasattr(obj, "doctor") and hasattr(user, "doctor"):
            return obj.doctor == user.doctor

        return False
