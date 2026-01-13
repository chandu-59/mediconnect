from rest_framework import serializers
from .models import *
from django.utils import timezone
from django.utils.timezone import now
class AvailabilitySerializer(serializers.ModelSerializer):
    doctor_name = serializers.CharField(source='doctor.__str__', read_only=True)

    class Meta:
        model = Availability
        fields = ['id','doctor','doctor_name','weekday','start_time','end_time','is_active']

class DoctorSerializer(serializers.ModelSerializer):
    availabilities = AvailabilitySerializer(many=True, read_only=True)
    whatsapp = serializers.SerializerMethodField()

    class Meta:
        model = Doctor
        fields = ['id','first_name','last_name','phone','email','speciality','bio','is_active','availabilities','whatsapp']

    def get_whatsapp(self, obj):
        return obj.whatsapp_link()


class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source='patient.__str__', read_only=True)
    doctor_name = serializers.CharField(source='doctor.__str__', read_only=True)

    class Meta:
        model = Appointment
        fields = [
            'id',
            'patient',
            'patient_name',
            'doctor',
            'doctor_name',
            'scheduled_at',
            'reason',
            'status',
            'created_at'
        ]
        read_only_fields = ['created_at', 'appointment_code']


    def validate_scheduled_at(self, value):
        if value < timezone.now():
            raise serializers.ValidationError(
                "You cannot schedule an appointment in the past."
            )
        return value
    
class CaseSheetSerializer(serializers.ModelSerializer):
    class Meta:
        model = CaseSheet
        fields = '__all__'
        read_only_fields = ['created_at', 'doctor', 'patient']  # doctor will be set from request user
    
class CaseSheetDetailSerializer(serializers.ModelSerializer):
    prescriptions = serializers.SerializerMethodField()
    
    class Meta:
        model = CaseSheet
        fields = '__all__'
        read_only_fields = ['created_at', 'doctor']  # doctor will be set from request user

    def get_prescriptions(self, obj):
        prescriptions = Prescription.objects.filter(casesheet=obj)
        return PrescriptionSerializer(prescriptions, many=True).data

class FollowUpSerializer(serializers.ModelSerializer):
    class Meta:
        model = FollowUp
        fields = '__all__'
        read_only_fields = ['created_at', 'doctor']  # doctor will be set from request user

class PrescriptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Prescription
        fields = '__all__'
        read_only_fields = ['created_at', 'doctor']  # doctor will be set from request user
