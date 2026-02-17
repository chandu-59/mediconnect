from django.utils import timezone
from django.db.models import Prefetch

from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from patients.models import User as Patient

from .models import (
    Doctor,
    Availability,
    Appointment,
    CaseSheet,
    ChiefComplaint,
    Prescription,
    FollowUp,
)

from .serializers import (
    DoctorSerializer,
    AvailabilitySerializer,
    AppointmentSerializer,
    CaseSheetSerializer,
    CaseSheetDetailSerializer,
    ChiefComplaintSerializer,
    PrescriptionSerializer,
    FollowUpSerializer,
    PatientTimelineSerializer,
)


# =========================
# Doctor
# =========================

class DoctorViewSet(viewsets.ModelViewSet):
    queryset = Doctor.objects.filter(is_active=True)
    serializer_class = DoctorSerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ["first_name", "last_name", "speciality"]

# =========================
# Availability
# =========================

class AvailabilityViewSet(viewsets.ModelViewSet):
    queryset = Availability.objects.all()
    serializer_class = AvailabilitySerializer


# =========================
# Appointment
# =========================

class AppointmentViewSet(viewsets.ModelViewSet):
    serializer_class = AppointmentSerializer

    def get_queryset(self):
        qs = Appointment.objects.select_related(
            "doctor",
            "patient"
        ).order_by("-scheduled_at")

        doctor_id = self.request.query_params.get("doctor_id")
        patient_id = self.request.query_params.get("patient_id")

        if doctor_id:
            qs = qs.filter(doctor_id=doctor_id)

        if patient_id:
            qs = qs.filter(patient_id=patient_id)

        return qs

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

    def get_queryset(self):
        patient_id = self.kwargs.get("patient_id")

        return CaseSheet.objects.filter(
            patient_id=patient_id
        ).order_by("-visit_date")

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
            return Response(
                {"error": "Case sheet already exists for this patient"},
                status=status.HTTP_400_BAD_REQUEST
            )
        print("data received for case sheet:", request.data)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(patient=patient)

        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def retrieve(self, request, *args, **kwargs):
        """
        Full case sheet detail:
        CaseSheet → Complaints → Prescriptions → FollowUps
        """
        case_sheet = CaseSheet.objects.prefetch_related(
            Prefetch(
                "complaints",
                queryset=ChiefComplaint.objects.prefetch_related("prescriptions")
            ),
            "followups",
        ).get(pk=kwargs["pk"])

        serializer = CaseSheetDetailSerializer(case_sheet)
        return Response(serializer.data)


# =========================
# Chief Complaint
# =========================

class ChiefComplaintViewSet(viewsets.ModelViewSet):
    serializer_class = ChiefComplaintSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return ChiefComplaint.objects.filter(
            case_sheet_id=self.kwargs.get("case_sheet_id")
        ).order_by("visit_at")

    def create(self, request, *args, **kwargs):
        patient_id = self.kwargs.get("patient_id")

        if not patient_id:
            return Response(
                {"error": "patient_id missing in URL"},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            patient = Patient.objects.get(id=patient_id)
            cs = CaseSheet.objects.get(patient=patient)
            if not cs:
                return Response(
                    {"error": "Case sheet not found for this patient"},
                    status=status.HTTP_404_NOT_FOUND
                )
            latest_appt = Appointment.objects.filter(
                patient=patient,
            ).order_by("-scheduled_at").first()
            if latest_appt:
                reason = latest_appt.reason
            else:
                reason = "N/A"
        except Patient.DoesNotExist:
            return Response(
                {"error": "Patient not found"},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(case_sheet=cs, complaint=reason)

            

        return Response(serializer.data, status=status.HTTP_201_CREATED)
    



# =========================
# Prescription
# =========================

class PrescriptionViewSet(viewsets.ModelViewSet):
    serializer_class = PrescriptionSerializer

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

    def get_queryset(self):
        return FollowUp.objects.filter(
            case_sheet_id=self.kwargs.get("case_sheet_id")
        ).order_by("created_at")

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

    def get_queryset(self):
        return Patient.objects.filter(
            role="patient"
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
    queryset = Patient.objects.filter(role = "patient" ).prefetch_related(
    'case_sheets'
)
    

# =========================
# Prescription History (Patient-Level)
# =========================

class PrescriptionHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PrescriptionSerializer

    def get_queryset(self):
        patient_id = self.kwargs.get("patient_id")

        return Prescription.objects.filter(
            chief_complaint__case_sheet__patient_id=patient_id
        ).select_related(
            "chief_complaint"
        ).order_by(
            "-chief_complaint__visit_at"
        )
