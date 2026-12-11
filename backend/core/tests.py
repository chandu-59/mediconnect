from django.test import TestCase
from rest_framework.test import APIClient
from django.utils import timezone
from datetime import timedelta

from patients.models import User
from .models import Doctor, Appointment

class SmokeTest(TestCase):
    def test_doctors_list(self):
        Doctor.objects.create(first_name='A', last_name='Doc', phone='9999999999')
        client = APIClient()
        resp = client.get('/doctors/')
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(len(resp.json()) >= 1)


class RegistrationAndPermissionTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_patient_registration(self):
        response = self.client.post("/patients/register/", {
            "phone": "9876543210",
            "password": "StrongPass123!",
            "first_name": "Test",
            "last_name": "Patient",
            "email": "patient@example.com",
            "role": "patient",
        }, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["user"]["role"], "patient")

    def test_privileged_role_cannot_be_registered(self):
        response = self.client.post("/patients/register/", {
            "phone": "9876543211",
            "password": "StrongPass123!",
            "role": "admin",
        }, format="json")
        self.assertEqual(response.status_code, 400)

    def test_patient_cannot_view_another_patients_appointments(self):
        patient = User.objects.create_user(
            phone="9876543212",
            password="StrongPass123!",
            role="patient",
        )
        other = User.objects.create_user(
            phone="9876543213",
            password="StrongPass123!",
            role="patient",
        )
        doctor = Doctor.objects.create(
            first_name="Test",
            last_name="Doctor",
            phone="9876543214",
        )
        Appointment.objects.create(
            patient=other,
            doctor=doctor,
            scheduled_at=timezone.now() + timedelta(days=1),
            status="approved",
        )

        self.client.force_authenticate(patient)
        response = self.client.get("/appointments/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 0)

    def test_doctor_can_manage_availability_only_for_self(self):
        doctor = Doctor.objects.create(
            first_name="Test",
            last_name="Doctor",
            phone="9876543215",
        )
        user = User.objects.create_user(
            phone="9876543216",
            password="StrongPass123!",
            role="doctor",
            doctor=doctor,
        )
        self.client.force_authenticate(user)
        response = self.client.post("/availabilities/", {
            "weekday": 0,
            "start_time": "09:00:00",
            "end_time": "17:00:00",
            "is_active": True,
        }, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["doctor"], doctor.id)