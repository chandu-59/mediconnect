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

class create_doctor(viewsets.ViewSet):
    def create_doctor(request):
        if request.method == 'POST':
            serializer = DoctorSerializer(data=request.data)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)