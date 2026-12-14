import logging

from django.utils import timezone
from django.db.models import Prefetch

from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.exceptions import PermissionDenied

from patients.models import User as Patient

from .models import (
    Doctor,
    Availability,
    DayAvailabilityOverride,
    Appointment,
    CaseSheet,
    ChiefComplaint,
    Prescription,
    FollowUp,
)

from .serializers import (
    DoctorSerializer,
    AvailabilitySerializer,
    DayAvailabilityOverrideSerializer,
    AppointmentSerializer,
    CaseSheetSerializer,
    CaseSheetDetailSerializer,
    ChiefComplaintSerializer,
    PrescriptionSerializer,
    FollowUpSerializer,
    PatientTimelineSerializer,
)
from .permissions import IsDoctor, IsPatient

logger = logging.getLogger(__name__)


# =========================
# Doctor
# =========================

class DoctorViewSet(viewsets.ModelViewSet):
    queryset = Doctor.objects.filter(is_active=True)
    serializer_class = DoctorSerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ["first_name", "last_name", "speciality"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsAuthenticated(), IsDoctor()]

    def get_queryset(self):
        return super().get_queryset()

# =========================
# Availability
# =========================

class AvailabilityViewSet(viewsets.ModelViewSet):
    serializer_class = AvailabilitySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = Availability.objects.select_related("doctor").all()
        user = self.request.user

        if getattr(user, "role", None) == "doctor" and user.doctor_id:
            return qs.filter(doctor_id=user.doctor_id)

        return qs.none()

    def perform_create(self, serializer):
        user = self.request.user
        if getattr(user, "role", None) == "doctor" and user.doctor_id:
            serializer.save(doctor_id=user.doctor_id)
            return

        raise PermissionDenied("Only logged-in doctors can manage availability.")


class DayAvailabilityOverrideViewSet(viewsets.ModelViewSet):
    serializer_class = DayAvailabilityOverrideSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = DayAvailabilityOverride.objects.select_related("doctor").all()
        user = self.request.user

        if getattr(user, "role", None) == "doctor" and user.doctor_id:
            return qs.filter(doctor_id=user.doctor_id)

        return qs.none()

    def perform_create(self, serializer):
        user = self.request.user
        if getattr(user, "role", None) == "doctor" and user.doctor_id:
            serializer.save(doctor_id=user.doctor_id)
            return

        raise PermissionDenied("Only logged-in doctors can manage one-day overrides.")


# =========================
# Appointment
# =========================

class AppointmentViewSet(viewsets.ModelViewSet):
    serializer_class = AppointmentSerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in ("update", "partial_update", "destroy"):
            if getattr(self.request.user, "role", None) != "doctor":
                return [IsAuthenticated(), IsDoctor()]
        return super().get_permissions()

    def get_queryset(self):
        qs = Appointment.objects.select_related(
            "doctor",
            "patient"
        ).order_by("-scheduled_at")

        user = self.request.user
        if getattr(user, "role", None) == "doctor" and user.doctor_id:
            qs = qs.filter(doctor_id=user.doctor_id)
        elif getattr(user, "role", None) == "patient":
            qs = qs.filter(patient=user)

        doctor_id = self.request.query_params.get("doctor_id")
        patient_id = self.request.query_params.get("patient_id")

        if doctor_id:
            qs = qs.filter(doctor_id=doctor_id)

        if patient_id:
            qs = qs.filter(patient_id=patient_id)

        return qs

    def perform_create(self, serializer):
        user = self.request.user
        if getattr(user, "role", None) == "patient":
            serializer.save(patient=user)
            return
        if getattr(user, "role", None) == "doctor":
            patient_id = self.request.data.get("patient")
            if patient_id:
                serializer.save(doctor_id=user.doctor_id)
                return
        serializer.save()

# =========================
# Case Sheet
# =========================

class CaseSheetViewSet(viewsets.ModelViewSet):
    """
    Handles:
    - List case sheets for a patient
    - Create case sheet (1 per patient)
    - Retrieve full case sheet detail
    """

    serializer_class = CaseSheetSerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsAuthenticated(), IsDoctor()]
        return super().get_permissions()

    def get_queryset(self):
        user = self.request.user
        patient_id = self.kwargs.get("patient_id")
        qs = CaseSheet.objects.all().order_by("-visit_date")
        if getattr(user, "role", None) == "patient":
            qs = qs.filter(patient=user)
        if patient_id:
            qs = qs.filter(patient_id=patient_id)
        if self.action == "retrieve":
            qs = qs.prefetch_related(
                Prefetch(
                    "complaints",
                    queryset=ChiefComplaint.objects.prefetch_related("prescriptions")
                ),
                "followups",
            )
        return qs

    def create(self, request, *args, **kwargs):
        patient_id = self.kwargs.get("patient_id")

        if not patient_id:
            return Response(
                {"error": "patient_id missing in URL"},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            patient = Patient.objects.get(id=patient_id)
        except Patient.DoesNotExist:
            return Response(
                {"error": "Patient not found"},
                status=status.HTTP_404_NOT_FOUND
            )

        if CaseSheet.objects.filter(patient=patient).exists():
            logger.warning("Case sheet create rejected: already exists patient_id=%s", patient_id)
            return Response(
                {"error": "Case sheet already exists for this patient"},
                status=status.HTTP_400_BAD_REQUEST
            )
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(patient=patient)
        logger.info("Case sheet created patient_id=%s", patient_id)

        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def retrieve(self, request, *args, **kwargs):
        """
        Full case sheet detail:
        CaseSheet → Complaints → Prescriptions → FollowUps
        """
        case_sheet = self.get_object()
        serializer = CaseSheetDetailSerializer(case_sheet)
        return Response(serializer.data)


# =========================
# Chief Complaint
# =========================

class ChiefComplaintViewSet(viewsets.ModelViewSet):
    serializer_class = ChiefComplaintSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsAuthenticated(), IsDoctor()]
        return super().get_permissions()

    def get_queryset(self):
        user = self.request.user
        patient_id = self.kwargs.get("patient_id")
        case_sheet_id = self.kwargs.get("case_sheet_id")

        qs = ChiefComplaint.objects.all().order_by("visit_at")
        if getattr(user, "role", None) == "patient":
            qs = qs.filter(case_sheet__patient=user)
        if patient_id:
            qs = qs.filter(case_sheet__patient_id=patient_id)
        if case_sheet_id:
            qs = qs.filter(case_sheet_id=case_sheet_id)
        return qs

    def create(self, request, *args, **kwargs):
        patient_id = self.kwargs.get("patient_id")

        if not patient_id:
            return Response(
                {"error": "patient_id missing in URL"},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            patient = Patient.objects.get(id=patient_id)
        except Patient.DoesNotExist:
            return Response(
                {"error": "Patient not found"},
                status=status.HTTP_404_NOT_FOUND
            )
        try:
            cs = CaseSheet.objects.get(patient=patient)
        except CaseSheet.DoesNotExist:
            logger.warning("Chief complaint create rejected: no case sheet patient_id=%s", patient_id)
            return Response(
                {"error": "Case sheet not found for this patient"},
                status=status.HTTP_404_NOT_FOUND
            )

        appointment_id = request.data.get("appointment_id")
        selected_appt = None

        if appointment_id:
            selected_appt = Appointment.objects.filter(
                id=appointment_id,
                patient=patient
            ).first()

        if selected_appt:
            reason = selected_appt.reason or "N/A"
        else:
            latest_appt = Appointment.objects.filter(
                patient=patient,
                status__in=["approved", "done"],
            ).order_by("-scheduled_at").first()
            reason = latest_appt.reason if latest_appt else "N/A"

        complaint_data = request.data.copy()
        complaint_data.pop("appointment_id", None)

        serializer = self.get_serializer(data=complaint_data)
        serializer.is_valid(raise_exception=True)
        serializer.save(case_sheet=cs, complaint=reason)

            

        return Response(serializer.data, status=status.HTTP_201_CREATED)
    



# =========================
# Prescription
# =========================

class PrescriptionViewSet(viewsets.ModelViewSet):
    serializer_class = PrescriptionSerializer
    permission_classes = [IsAuthenticated, IsDoctor]

    def get_queryset(self):
        return Prescription.objects.filter(
            chief_complaint_id=self.kwargs.get("complaint_id")
        )

    def perform_create(self, serializer):
        serializer.save(
            chief_complaint_id=self.kwargs.get("complaint_id")
        )


# =========================
# Follow-Up
# =========================

class FollowUpViewSet(viewsets.ModelViewSet):
    serializer_class = FollowUpSerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsAuthenticated(), IsDoctor()]
        return super().get_permissions()

    def get_queryset(self):
        qs = FollowUp.objects.filter(case_sheet_id=self.kwargs.get("case_sheet_id"))
        if getattr(self.request.user, "role", None) == "patient":
            qs = qs.filter(case_sheet__patient=self.request.user)
        return qs.order_by("created_at")

    def perform_create(self, serializer):
        serializer.save(
            case_sheet_id=self.kwargs.get("case_sheet_id")
        )


# =========================
# Patient Timeline (Read-Only)
# =========================

class PatientTimelineViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Patient → CaseSheets → Complaints → Prescriptions
    Optimized for timeline UI
    """

    serializer_class = PatientTimelineSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        patient_id = self.kwargs.get("patient_id")
        user = self.request.user
        if getattr(user, "role", None) == "patient" and str(user.id) != str(patient_id):
            return Patient.objects.none()
        return Patient.objects.filter(
            role="patient",
            id=patient_id
        ).prefetch_related(
            Prefetch(
                "case_sheets",
                queryset=CaseSheet.objects.order_by("-visit_date").prefetch_related(
                    Prefetch(
                        "complaints",
                        queryset=ChiefComplaint.objects.prefetch_related("prescriptions")
                    )
                )
            )
        )

class AllPatientsTimelineViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Timeline API:
    Patient -> Case Sheets -> Chief Complaint summary
    """
    serializer_class = PatientTimelineSerializer
    permission_classes = [IsAuthenticated, IsDoctor]
    queryset = Patient.objects.filter(role = "patient" ).prefetch_related(
    'case_sheets'
)
    

# =========================
# Prescription History (Patient-Level)
# =========================

class PrescriptionHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PrescriptionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        patient_id = self.kwargs.get("patient_id")
        user = self.request.user
        if getattr(user, "role", None) == "patient" and str(user.id) != str(patient_id):
            return Prescription.objects.none()

        return Prescription.objects.filter(
            chief_complaint__case_sheet__patient_id=patient_id
        ).select_related(
            "chief_complaint"
        ).order_by(
            "-chief_complaint__visit_at"
        )
