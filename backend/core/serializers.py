from rest_framework import serializers
from django.utils import timezone

from .models import (
    Doctor,
    Availability,
    Appointment,
    CaseSheet,
    ChiefComplaint,
    Prescription,
    FollowUp,
)

from patients.models import User as Patient


# =========================
# Availability
# =========================
class AvailabilitySerializer(serializers.ModelSerializer):
    doctor_name = serializers.CharField(
        source="doctor.__str__",
        read_only=True
    )

    class Meta:
        model = Availability
        fields = [
            "id",
            "doctor",
            "doctor_name",
            "weekday",
            "start_time",
            "end_time",
            "is_active",
        ]


# =========================
# Doctor
# =========================
class DoctorSerializer(serializers.ModelSerializer):
    availabilities = AvailabilitySerializer(
        many=True,
        read_only=True
    )
    whatsapp = serializers.SerializerMethodField()

    class Meta:
        model = Doctor
        fields = [
            "id",
            "first_name",
            "last_name",
            "phone",
            "email",
            "speciality",
            "bio",
            "is_active",
            "availabilities",
            "whatsapp",
        ]

    def get_whatsapp(self, obj):
        return obj.whatsapp_link()


# =========================
# Appointment
# =========================
class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(
        source="patient.__str__",
        read_only=True
    )
    doctor_name = serializers.CharField(
        source="doctor.__str__",
        read_only=True
    )

    class Meta:
        model = Appointment
        fields = [
            "id",
            "appointment_code",
            "patient",
            "patient_name",
            "doctor",
            "doctor_name",
            "scheduled_at",
            "reason",
            "status",
            "created_at",
        ]
        read_only_fields = [
            "appointment_code",
            "created_at",
        ]

    def validate_scheduled_at(self, value):
        if value < timezone.now():
            raise serializers.ValidationError(
                "You cannot schedule an appointment in the past."
            )
        return value


# =========================
# Prescription
# =========================
class PrescriptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Prescription
        fields = "__all__"


# =========================
# Chief Complaint
# =========================
class ChiefComplaintSerializer(serializers.ModelSerializer):
    prescriptions = PrescriptionSerializer(
        many=True,
        read_only=True
    )

    class Meta:
        model = ChiefComplaint
        fields = [
            "id",
            "case_sheet",
            "complaint",
            "visit_summary",
            "visit_at",
            "voice_note",
            "prescriptions",
        ]

        read_only_fields = ["visit_at", "case_sheet", "complaint"]


# =========================
# Case Sheet (Basic)
# =========================
class CaseSheetSerializer(serializers.ModelSerializer):
    class Meta:
        model = CaseSheet
        fields = "__all__"
        read_only_fields = ["visit_date", "patient"]


# =========================
# Follow Up
# =========================
class FollowUpSerializer(serializers.ModelSerializer):
    class Meta:
        model = FollowUp
        fields = "__all__"
        read_only_fields = ["created_at"]


# =========================
# Case Sheet (Detail View)
# =========================
class CaseSheetDetailSerializer(serializers.ModelSerializer):
    complaints = ChiefComplaintSerializer(
        many=True,
        read_only=True
    )
    followups = FollowUpSerializer(
        many=True,
        read_only=True
    )

    class Meta:
        model = CaseSheet
        fields = "__all__"


# =========================
# Case Timeline (UI Optimized)
# =========================
class CaseSheetTimelineSerializer(serializers.ModelSerializer):
    complaints = ChiefComplaintSerializer(
        many=True,
        read_only=True
    )

    class Meta:
        model = CaseSheet
        fields = [
            "id",
            "visit_date",
            "clinical_notes",
            "complaints",
        ]


# =========================
# Patient Timeline (Top Level)
# =========================
class PatientTimelineSerializer(serializers.ModelSerializer):
    cases = serializers.SerializerMethodField()

    class Meta:
        model = Patient
        fields = [
            "id",
            "name",
            "cases",
        ]

    def get_cases(self, obj):
        qs = obj.case_sheets.all().order_by("-visit_date")
        return CaseSheetTimelineSerializer(qs, many=True).data
