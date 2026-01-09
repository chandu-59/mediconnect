from rest_framework import viewsets, filters
from .models import Doctor, Appointment, Availability
from .serializers import DoctorSerializer, AppointmentSerializer, AvailabilitySerializer
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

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
