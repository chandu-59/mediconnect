import uuid
from django.db import models
from django.utils import timezone

class Doctor(models.Model):
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=30)  # E.164 recommended
    speciality = models.CharField(max_length=120, blank=True)
    email = models.EmailField(blank=True)
    bio = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    
    def whatsapp_link(self, text=""):
        digits = ''.join(c for c in self.phone if c.isdigit())
        if not digits:
            return None
        base = f"https://wa.me/{digits}"
        if text:
            import urllib.parse
            return f"{base}?text={urllib.parse.quote(text)}"
        return base

    def __str__(self):
        return f"Dr. {self.first_name} {self.last_name}"


class Availability(models.Model):
    WEEKDAYS = [
        (0, 'Mon'), (1, 'Tue'), (2, 'Wed'), (3, 'Thu'), (4, 'Fri'), (5, 'Sat'), (6, 'Sun')
    ]
    doctor = models.ForeignKey(Doctor, on_delete=models.CASCADE, related_name='availabilities')
    weekday = models.IntegerField(choices=WEEKDAYS)
    start_time = models.TimeField()
    end_time = models.TimeField()
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['doctor', 'weekday', 'start_time']

    def __str__(self):
        return f"{self.get_weekday_display()} {self.start_time}-{self.end_time} ({self.doctor})"

class Appointment(models.Model):
    STATUS_CHOICES = [
        ('scheduled', 'Scheduled'),
        ('approved', 'Approved'),
        ('rescheduled', 'Rescheduled'),
        ('cancelled', 'Cancelled'),
        ('done', 'Done'),
    ]
    appointment_code = models.CharField(
        max_length=12,
        unique=True,
        editable=False
    )
    patient = models.ForeignKey('patients.User', on_delete=models.CASCADE, related_name='appointments', null=True, blank=True)
    doctor = models.ForeignKey(Doctor, on_delete=models.CASCADE, related_name='appointments')
    scheduled_at = models.DateTimeField()
    reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='scheduled')

    def save(self, *args, **kwargs):
            if not self.appointment_code:
                ist_time = timezone.localtime(timezone.now())
                self.appointment_code = (
                    ist_time.strftime("%d%m%y%H%M%S")
                    + uuid.uuid4().hex[:2]
                )
            super().save(*args, **kwargs)

    def __str__(self):
        return f"Appt → {self.doctor} @ {self.scheduled_at}"
    
from django.db.models import JSONField  # Django 3.1+

class CaseSheet(models.Model):
    patient = models.ForeignKey(
        'patients.User',
        on_delete=models.CASCADE,
        related_name="case_sheets"
    )

    visit_date = models.DateTimeField(auto_now_add=True)
    is_followup = models.BooleanField(default=False)

    clinical_notes = models.TextField()

    structured_data = JSONField(blank=True, null=True)
    # Example future usage:
    # {
    #   "diagnosis": "...",
    #   "miasm": "...",
    #   "key_symptoms": [...]
    # }

    case_status = models.CharField(
        max_length=20,
        choices=[("active", "Active"), ("closed", "Closed")],
        default="active"
    )



class ChiefComplaint(models.Model):
    case_sheet = models.ForeignKey(CaseSheet, on_delete=models.CASCADE, related_name="complaints")
    complaint = models.CharField(max_length=255)
    duration = models.CharField(max_length=100)
    onset = models.CharField(max_length=50)
    progress = models.CharField(max_length=50)
    aggravating_factors = models.CharField(max_length=255, blank=True)
    relieving_factors = models.CharField(max_length=255, blank=True)

class Prescription(models.Model):
    case_sheet = models.ForeignKey(CaseSheet, on_delete=models.CASCADE, related_name="prescriptions")
    remedy = models.CharField(max_length=100)
    potency = models.CharField(max_length=50)
    dosage = models.CharField(max_length=100)
    frequency = models.CharField(max_length=100)
    duration = models.CharField(max_length=100)
    instructions = models.TextField(blank=True)
    notes = models.TextField(blank=True)

class FollowUp(models.Model):
    case_sheet = models.ForeignKey(CaseSheet, on_delete=models.CASCADE, related_name="followups")
    date = models.DateTimeField(auto_now_add=True)
    patient_response = models.TextField()
    doctor_observation = models.TextField(blank=True)
    next_plan = models.TextField(blank=True)
    prescription = models.ForeignKey(Prescription, on_delete=models.SET_NULL, null=True, blank=True)