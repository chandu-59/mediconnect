import logging

from django.utils import timezone
from django.db import transaction
from django.db.models import Prefetch
from django.shortcuts import get_object_or_404

from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from rest_framework.views import APIView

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
    MediKit,
    Notification,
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
    MediKitSerializer,
    MediKitRequestSerializer,
    MediKitFulfillmentSerializer,
    MediKitProvisionSerializer,
    NotificationSerializer,
)
from .notifications import describe_time, display_name, notify, notify_doctor
from .permissions import IsDoctor, IsPatient

logger = logging.getLogger(__name__)

NOTIFICATION_LIMIT = 50


class PatientMediKitView(APIView):
    permission_classes = [IsAuthenticated, IsPatient]

    def get(self, request):
        kits = MediKit.objects.select_related("patient", "doctor").filter(
            patient=request.user
        ).order_by("-pending", "-id")
        eligible_doctors = Appointment.objects.filter(
            patient=request.user
        ).exclude(status="cancelled").values("doctor_id")
        doctors = Doctor.objects.filter(
            is_active=True, pk__in=eligible_doctors
        ).order_by("first_name", "last_name", "id").values("id", "first_name", "last_name")
        return Response({
            "kits": MediKitSerializer(kits, many=True).data,
            "doctors": list(doctors),
        })

    def post(self, request):
        serializer = MediKitRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        doctor_id = serializer.validated_data["doctor_id"]
        with transaction.atomic():
            patient = Patient.objects.select_for_update().get(pk=request.user.pk)
            kit = MediKit.objects.select_for_update().select_related("patient", "doctor").filter(
                patient=patient, doctor_id=doctor_id
            ).first()
            if kit:
                if kit.pending:
                    return Response(
                        {"detail": "A Medi-Kit request is already pending with this doctor."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                kit.pending = True
                kit.requested_at = timezone.now()
                kit.save(update_fields=["pending", "requested_at"])
            else:
                if not Appointment.objects.filter(
                    patient=patient, doctor_id=doctor_id, doctor__is_active=True
                ).exclude(status="cancelled").exists():
                    return Response(
                        {"detail": "Select a doctor from your non-cancelled appointments."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                kit = MediKit.objects.create(
                    patient=patient, doctor_id=doctor_id, requested_at=timezone.now()
                )
        logger.info("Medi-Kit requested kit_id=%s patient_id=%s", kit.pk, request.user.pk)
        notify_doctor(
            kit.doctor_id, "medikit_requested",
            f"{display_name(patient)} requested a Medi-Kit.",
        )
        return Response(MediKitSerializer(kit).data, status=status.HTTP_201_CREATED)


class DoctorMediKitView(APIView):
    permission_classes = [IsAuthenticated, IsDoctor]

    def get(self, request):
        kits = MediKit.objects.select_related("patient", "doctor").filter(
            doctor_id=request.user.doctor_id
        ).order_by("-pending", "-requested_at", "-id")
        return Response(MediKitSerializer(kits, many=True).data)

    def post(self, request):
        serializer = MediKitProvisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        patient = get_object_or_404(
            Patient, pk=serializer.validated_data["patient_id"], role="patient"
        )
        with transaction.atomic():
            kit = MediKit.objects.select_for_update().select_related("patient", "doctor").filter(
                patient=patient, doctor_id=request.user.doctor_id
            ).first()
            created = kit is None
            if created:
                kit = MediKit(patient=patient, doctor_id=request.user.doctor_id)
            kit.medication_details = serializer.validated_data["medication_details"]
            kit.fulfilled_at = timezone.now()
            kit.pending = False
            kit.save()
        logger.info(
            "Medi-Kit provided kit_id=%s patient_id=%s doctor_user_id=%s",
            kit.pk, patient.pk, request.user.pk,
        )
        notify(patient, "medikit_provided", f"{kit.doctor} provided you a Medi-Kit.")
        return Response(
            MediKitSerializer(kit).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class FulfillMediKitView(APIView):
    permission_classes = [IsAuthenticated, IsDoctor]

    def post(self, request, pk):
        serializer = MediKitFulfillmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            kit = get_object_or_404(
                MediKit.objects.select_for_update().select_related("patient", "doctor"),
                pk=pk, doctor_id=request.user.doctor_id,
            )
            if not kit.pending:
                return Response(
                    {"detail": "There is no pending request for this kit."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            kit.medication_details = serializer.validated_data["medication_details"]
            kit.fulfilled_at = timezone.now()
            kit.pending = False
            kit.save(update_fields=["medication_details", "fulfilled_at", "pending"])
        logger.info("Medi-Kit fulfilled kit_id=%s doctor_user_id=%s", kit.pk, request.user.pk)
        notify(kit.patient, "medikit_provided", f"{kit.doctor} provided you a Medi-Kit.")
        return Response(MediKitSerializer(kit).data)


class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        notifications = Notification.objects.filter(recipient=request.user)[:NOTIFICATION_LIMIT]
        unread_count = Notification.objects.filter(recipient=request.user, is_read=False).count()
        return Response({
            "notifications": NotificationSerializer(notifications, many=True).data,
            "unread_count": unread_count,
        })


class NotificationReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        notification = get_object_or_404(Notification, pk=pk, recipient=request.user)
        if not notification.is_read:
            notification.is_read = True
            notification.save(update_fields=["is_read"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class NotificationReadAllView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AuditLogMixin:
    """Logs successful writes. Rejected requests are logged by api_exception_handler."""

    def create(self, request, *args, **kwargs):
        response = super().create(request, *args, **kwargs)
        logger.info(
            "%s created id=%s user_id=%s",
            self.__class__.__name__, response.data.get("id"), getattr(request.user, "id", None),
        )
        return response

    def update(self, request, *args, **kwargs):
        response = super().update(request, *args, **kwargs)
        logger.info(
            "%s updated id=%s user_id=%s",
            self.__class__.__name__, kwargs.get("pk"), getattr(request.user, "id", None),
        )
        return response

    def destroy(self, request, *args, **kwargs):
        response = super().destroy(request, *args, **kwargs)
        logger.info(
            "%s deleted id=%s user_id=%s",
            self.__class__.__name__, kwargs.get("pk"), getattr(request.user, "id", None),
        )
        return response


# =========================
# Doctor
# =========================

class DoctorViewSet(AuditLogMixin, viewsets.ModelViewSet):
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

class AvailabilityViewSet(AuditLogMixin, viewsets.ModelViewSet):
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


class DayAvailabilityOverrideViewSet(AuditLogMixin, viewsets.ModelViewSet):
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

class AppointmentViewSet(AuditLogMixin, viewsets.ModelViewSet):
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
            appointment = serializer.save(patient=user)
            notify_doctor(
                appointment.doctor_id, "appointment_booked",
                f"{display_name(user)} booked an appointment for {describe_time(appointment.scheduled_at)}.",
            )
            return
        if getattr(user, "role", None) == "doctor":
            patient_id = self.request.data.get("patient")
            if patient_id:
                serializer.save(doctor_id=user.doctor_id)
                return
        serializer.save()

    def perform_update(self, serializer):
        old_status = serializer.instance.status
        appointment = serializer.save()
        if appointment.status != old_status and appointment.patient_id:
            notify(
                appointment.patient, "appointment_status",
                f"Your appointment with {appointment.doctor} on {describe_time(appointment.scheduled_at)} "
                f"is now {appointment.get_status_display().lower()}.",
            )

# =========================
# Case Sheet
# =========================

class CaseSheetViewSet(AuditLogMixin, viewsets.ModelViewSet):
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
        logger.info("Case sheet viewed id=%s user_id=%s", case_sheet.id, getattr(request.user, "id", None))
        serializer = CaseSheetDetailSerializer(case_sheet)
        return Response(serializer.data)


# =========================
# Chief Complaint
# =========================

class ChiefComplaintViewSet(AuditLogMixin, viewsets.ModelViewSet):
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
        complaint = serializer.instance
        logger.info(
            "Chief complaint created id=%s patient_id=%s case_sheet_id=%s note_mode=%s voice_note=%s scribble=%s",
            complaint.id, patient_id, cs.id, complaint.note_mode,
            bool(complaint.voice_note), bool(complaint.scribble),
        )

            

        return Response(serializer.data, status=status.HTTP_201_CREATED)
    



# =========================
# Prescription
# =========================

class PrescriptionViewSet(AuditLogMixin, viewsets.ModelViewSet):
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

class FollowUpViewSet(AuditLogMixin, viewsets.ModelViewSet):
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
            logger.warning("Timeline access denied patient_id=%s user_id=%s", patient_id, user.id)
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

    def retrieve(self, request, *args, **kwargs):
        response = super().retrieve(request, *args, **kwargs)
        logger.info("Timeline viewed patient_id=%s user_id=%s", self.kwargs.get("patient_id"), request.user.id)
        return response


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

    def list(self, request, *args, **kwargs):
        logger.info("All patients timeline viewed user_id=%s", request.user.id)
        return super().list(request, *args, **kwargs)
    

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
            logger.warning("Prescription history access denied patient_id=%s user_id=%s", patient_id, user.id)
            return Prescription.objects.none()

        return Prescription.objects.filter(
            chief_complaint__case_sheet__patient_id=patient_id
        ).select_related(
            "chief_complaint"
        ).order_by(
            "-chief_complaint__visit_at"
        )
