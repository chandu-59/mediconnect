from django.contrib import admin
from .models import Doctor, Availability, DayAvailabilityOverride, Appointment
from patients.models import User
@admin.register(Doctor)
class DoctorAdmin(admin.ModelAdmin):
    list_display = ("first_name", "last_name", "speciality", "phone", "is_active")
    search_fields = ("first_name", "last_name", "speciality")



@admin.register(Availability)
class AvailabilityAdmin(admin.ModelAdmin):
    list_display = ("doctor", "weekday", "start_time", "end_time", "is_active")
    list_filter = ("weekday", "is_active")

@admin.register(DayAvailabilityOverride)
class DayAvailabilityOverrideAdmin(admin.ModelAdmin):
    list_display = ("doctor", "date", "start_time", "end_time", "is_active")
    list_filter = ("date", "is_active")

@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ( "doctor", "scheduled_at", "status")
    list_filter = ("status",)

@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("name", "email", "phone", "role", "is_active")
    search_fields = ("name", "email")
    list_filter = ("role", "is_active")
