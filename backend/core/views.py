from rest_framework import viewsets, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework import status

from .models import *
from patients.models import User as Patient
from .serializers import (
    CaseSheetSerializer,
    CaseSheetDetailSerializer,
    FollowUpSerializer,
    PrescriptionSerializer
)

from .serializers import (
    DoctorSerializer,
    AppointmentSerializer,
    AvailabilitySerializer
)

class DoctorViewSet(viewsets.ModelViewSet):
    queryset = Doctor.objects.filter(is_active=True)
    serializer_class = DoctorSerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ['first_name', 'last_name', 'speciality']


class AppointmentViewSet(viewsets.ModelViewSet):
    queryset = Appointment.objects.all().order_by('-scheduled_at')
    serializer_class = AppointmentSerializer

class AvailabilityViewSet(viewsets.ModelViewSet):
    queryset = Availability.objects.all()
    serializer_class = AvailabilitySerializer

class CreateDoctorView(viewsets.ViewSet):
    def create_doctor(self, request, *args, **kwargs):
        serializer = DoctorSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
class AppointmentbyDoctorViewSet(viewsets.ModelViewSet):
    serializer_class = AppointmentSerializer

    def get_queryset(self):
        queryset = Appointment.objects.all().order_by('-scheduled_at')
        # print only doctor from querset
        print("doctor columns from Queryset before filtering:", queryset.values_list('doctor', flat=True)) 
        doctor_id = self.request.query_params.get('doctor_id')
        if doctor_id:
            queryset = queryset.filter(doctor=doctor_id)
        return queryset

class CaseSheetViewSet(viewsets.ModelViewSet):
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

        today = timezone.now().date()

        if CaseSheet.objects.filter(
            patient=patient,
        ).exists():
            return Response(
                {"error": "Case sheet already exists for this patient."},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(patient=patient)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )

    def perform_create(self, serializer):
        """
        🔑 Only place where serializer.save() must be called
        """
        serializer.save(patient=self.request._patient)

    


    def retrieve(self, request, pk=None):
        """
        Get full case sheet (detail view)
        """
        case_sheet = self.get_object()
        serializer = CaseSheetDetailSerializer(case_sheet)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def followups(self, request, pk=None):
        """
        Add follow-up to a case sheet
        """
        case_sheet = self.get_object()
        serializer = FollowUpSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(case_sheet=case_sheet)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

class PatientCaseSheetViewSet(viewsets.ViewSet):
    def list(self, request, patient_id=None):
        case_sheets = CaseSheet.objects.filter(
            patient_id=patient_id
        ).order_by('-visit_date')

        serializer = CaseSheetSerializer(case_sheets, many=True)
        return Response(serializer.data)
    def create(self, request, patient_id=None):
        """
        Create a new case sheet for a patient
        """
        data = request.data.copy()
        data['patient'] = patient_id
        serializer = CaseSheetSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        case_sheet = serializer.save()
        return Response(
            {"id": case_sheet.id, "case_status": case_sheet.case_status},
            status=status.HTTP_201_CREATED
        )

class PatientTimelineViewSet(viewsets.ViewSet):
    def list(self, request, patient_id=None):
        timeline = []

        case_sheets = CaseSheet.objects.filter(patient_id=patient_id)
        for cs in case_sheets:
            timeline.append({
                "type": "case_sheet",
                "id": cs.id,
                "date": cs.visit_date,
                "summary": cs.chief_complaint_summary
            })

            followups = FollowUp.objects.filter(case_sheet=cs)
            for f in followups:
                timeline.append({
                    "type": "followup",
                    "id": f.id,
                    "date": f.date,
                    "summary": f.patient_response
                })

        timeline.sort(key=lambda x: x["date"], reverse=True)
        return Response(timeline)

class PrescriptionHistoryViewSet(viewsets.ViewSet):
    def list(self, request, patient_id=None):
        prescriptions = Prescription.objects.filter(
            case_sheet__patient_id=patient_id
        ).order_by('-case_sheet__visit_date')

        serializer = PrescriptionSerializer(prescriptions, many=True)
        return Response(serializer.data)
