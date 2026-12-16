import os

from rest_framework import serializers
from django.utils import timezone

from .models import (
    Doctor,
    Availability,
    DayAvailabilityOverride,
    Appointment,
    CaseSheet,
    ChiefComplaint,
    Prescription,
    FollowUp,
    MediKit,
    Notification,
)

from patients.models import User as Patient


MAX_VOICE_NOTE_SIZE = 10 * 1024 * 1024
MAX_SCRIBBLE_SIZE = 5 * 1024 * 1024
VOICE_NOTE_FORMATS = {
    ".webm": ({"audio/webm"}, b"\x1a\x45\xdf\xa3"),
    ".ogg": ({"audio/ogg", "application/ogg"}, b"OggS"),
    ".m4a": ({"audio/mp4", "audio/x-m4a"}, b"ftyp"),
}


class MediKitSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.name", read_only=True)
    patient_phone = serializers.CharField(source="patient.phone", read_only=True)
    doctor_name = serializers.CharField(source="doctor.__str__", read_only=True)

    class Meta:
        model = MediKit
        fields = [
            "id", "patient", "patient_name", "patient_phone", "doctor", "doctor_name", "requested_at",
            "pending", "fulfilled_at", "medication_details",
        ]
        read_only_fields = fields


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "kind", "message", "is_read", "created_at"]
        read_only_fields = fields


class MediKitRequestSerializer(serializers.Serializer):
    doctor_id = serializers.IntegerField(min_value=1)


class MediKitFulfillmentSerializer(serializers.Serializer):
    medication_details = serializers.CharField(max_length=10000, trim_whitespace=True)


class MediKitProvisionSerializer(MediKitFulfillmentSerializer):
    patient_id = serializers.IntegerField(min_value=1)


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
        extra_kwargs = {
            "doctor": {"required": False},
        }

    def validate(self, attrs):
        attrs = super().validate(attrs)

        start_time = attrs.get("start_time") or getattr(self.instance, "start_time", None)
        end_time = attrs.get("end_time") or getattr(self.instance, "end_time", None)

        if start_time and end_time and start_time >= end_time:
            raise serializers.ValidationError(
                {"end_time": "End time must be later than start time."}
            )

        return attrs


class DayAvailabilityOverrideSerializer(serializers.ModelSerializer):
    doctor_name = serializers.CharField(
        source="doctor.__str__",
        read_only=True
    )

    class Meta:
        model = DayAvailabilityOverride
        fields = [
            "id",
            "doctor",
            "doctor_name",
            "date",
            "start_time",
            "end_time",
            "is_active",
        ]
        extra_kwargs = {
            "doctor": {"required": False},
        }

    def validate(self, attrs):
        attrs = super().validate(attrs)

        start_time = attrs.get("start_time") or getattr(self.instance, "start_time", None)
        end_time = attrs.get("end_time") or getattr(self.instance, "end_time", None)

        if start_time and end_time and start_time >= end_time:
            raise serializers.ValidationError(
                {"end_time": "End time must be later than start time."}
            )

        return attrs


# =========================
# Doctor
# =========================
class DoctorSerializer(serializers.ModelSerializer):
    availabilities = AvailabilitySerializer(
        many=True,
        read_only=True
    )
    day_availability_overrides = DayAvailabilityOverrideSerializer(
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
            "day_availability_overrides",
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

    def validate(self, attrs):
        attrs = super().validate(attrs)

        doctor = attrs.get("doctor") or getattr(self.instance, "doctor", None)
        scheduled_at = attrs.get("scheduled_at") or getattr(self.instance, "scheduled_at", None)

        if not doctor or not scheduled_at:
            return attrs

        local_dt = timezone.localtime(scheduled_at)
        local_date = local_dt.date()
        weekday = local_dt.weekday()
        slot_time = local_dt.time().replace(second=0, microsecond=0)

        day_override_qs = DayAvailabilityOverride.objects.filter(
            doctor=doctor,
            date=local_date,
        )

        if day_override_qs.exists():
            is_available = day_override_qs.filter(
                is_active=True,
                start_time__lte=slot_time,
                end_time__gte=slot_time,
            ).exists()
        else:
            is_available = Availability.objects.filter(
                doctor=doctor,
                is_active=True,
                weekday=weekday,
                start_time__lte=slot_time,
                end_time__gte=slot_time,
            ).exists()

        if not is_available:
            raise serializers.ValidationError(
                {
                    "scheduled_at": (
                        "Doctor is unavailable at this time. "
                        "If there is a one-day override, only that day's slots are valid."
                    )
                }
            )

        overlapping = Appointment.objects.filter(
            doctor=doctor,
            scheduled_at=scheduled_at,
        ).exclude(status="cancelled")

        if self.instance:
            overlapping = overlapping.exclude(pk=self.instance.pk)

        if overlapping.exists():
            raise serializers.ValidationError(
                {
                    "scheduled_at": (
                        "This slot is already booked for the doctor. "
                        "Please choose another time."
                    )
                }
            )

        return attrs


# =========================
# Prescription
# =========================
class PrescriptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Prescription
        fields = ["id", "chief_complaint", "prescription_text"]
        read_only_fields = ["chief_complaint"]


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
            "note_mode",
            "scribble",
            "prescriptions",
        ]

        read_only_fields = ["visit_at", "case_sheet", "complaint"]

    def validate_scribble(self, file):
        if file.size > MAX_SCRIBBLE_SIZE:
            raise serializers.ValidationError("Scribbles must be 5 MB or smaller.")
        if getattr(file, "content_type", None) != "image/png":
            raise serializers.ValidationError("Scribble must be a PNG image.")
        return file

    def validate(self, attrs):
        mode = attrs.get("note_mode", getattr(self.instance, "note_mode", "typed"))
        scribble = attrs.get("scribble", getattr(self.instance, "scribble", None))

        if mode == "scribble" and not scribble:
            raise serializers.ValidationError({"scribble": "A scribble image is required in scribble mode."})
        return attrs

    def validate_voice_note(self, value):
        if value.size > MAX_VOICE_NOTE_SIZE:
            raise serializers.ValidationError(
                "Voice notes must be 10 MB or smaller."
            )

        extension = os.path.splitext(value.name)[1].lower()
        allowed_types = VOICE_NOTE_FORMATS.get(extension)
        content_type = (value.content_type or "").split(";", 1)[0].strip().lower()
        if not allowed_types or content_type not in allowed_types[0]:
            raise serializers.ValidationError(
                "Upload a WebM, Ogg, or M4A audio file."
            )

        signature = value.read(12)
        value.seek(0)
        expected_signature = allowed_types[1]
        signature_matches = (
            signature[4:8] == expected_signature
            if extension == ".m4a"
            else signature.startswith(expected_signature)
        )
        if not signature_matches:
            raise serializers.ValidationError(
                "The uploaded file does not match its audio format."
            )

        return value


# =========================
# Case Sheet (Basic)
# =========================
class CaseSheetSerializer(serializers.ModelSerializer):
    class Meta:
        model = CaseSheet
        fields = "__all__"
        read_only_fields = ["visit_date", "patient"]

    def validate_scribble(self, file):
        if file and getattr(file, "content_type", None) != "image/png":
            raise serializers.ValidationError("Scribble must be a PNG image.")
        return file

    def validate(self, attrs):
        mode = attrs.get("note_mode", getattr(self.instance, "note_mode", "typed"))
        notes = attrs.get("clinical_notes", getattr(self.instance, "clinical_notes", ""))
        scribble = attrs.get("scribble", getattr(self.instance, "scribble", None))

        if mode == "scribble" and not scribble:
            raise serializers.ValidationError({"scribble": "A scribble image is required in scribble mode."})
        if mode == "typed" and not (notes or "").strip():
            raise serializers.ValidationError({"clinical_notes": "Clinical notes are required in free-style mode."})
        return attrs


# =========================
# Follow Up
# =========================
class FollowUpSerializer(serializers.ModelSerializer):
    class Meta:
        model = FollowUp
        fields = "__all__"
        read_only_fields = ["created_at", "case_sheet"]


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
