import tempfile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.conf import settings
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIClient
from django.utils import timezone
from datetime import time, timedelta
from pathlib import Path

from patients.models import User
from .models import Appointment, Availability, CaseSheet, ChiefComplaint, Doctor, MediKit
from .serializers import (
    ChiefComplaintSerializer,
    CaseSheetSerializer,
    MAX_SCRIBBLE_SIZE,
    MAX_VOICE_NOTE_SIZE,
)


class PublicRouteTests(SimpleTestCase):
    def test_api_root_is_public(self):
        response = self.client.get('/api/')

        self.assertEqual(response.status_code, 200)
        self.assertIn('doctors', response.json())

    def test_root_serves_frontend_shell(self):
        with tempfile.TemporaryDirectory() as frontend_dir:
            Path(frontend_dir, 'index.html').write_text(
                '<html><div id="root"></div></html>',
                encoding='utf-8',
            )
            templates = list(settings.TEMPLATES)
            templates[0] = {
                **templates[0],
                'DIRS': [frontend_dir],
            }

            with override_settings(TEMPLATES=templates):
                for path in ('/', '/doctors', '/dashboard', '/patients/1/complaint', '/my-medi-kit'):
                    with self.subTest(path=path):
                        response = self.client.get(path)
                        self.assertEqual(response.status_code, 200)
                        self.assertContains(response, '<div id="root"></div>')

    def test_health_check_is_public_and_returns_ok(self):
        response = self.client.get('/health/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.content, b'ok')

    def test_health_check_only_accepts_get(self):
        response = self.client.post('/health/')

        self.assertEqual(response.status_code, 405)

    def test_health_check_accepts_alb_private_ip_host(self):
        response = self.client.get('/health/', HTTP_HOST='10.0.1.216')

        self.assertEqual(response.status_code, 200)

    def test_private_ip_host_is_still_rejected_for_other_routes(self):
        response = self.client.get('/doctors/', HTTP_HOST='10.0.1.216')

        self.assertEqual(response.status_code, 400)


class SmokeTest(TestCase):
    def test_doctors_list(self):
        Doctor.objects.create(first_name='A', last_name='Doc', phone='9999999999')
        client = APIClient()
        resp = client.get('/doctors/')
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(len(resp.json()) >= 1)


class VoiceNoteValidationTests(SimpleTestCase):
    def test_accepts_valid_webm_audio(self):
        upload = SimpleUploadedFile(
            "note.webm",
            b"\x1a\x45\xdf\xa3audio",
            content_type="audio/webm;codecs=opus",
        )
        serializer = ChiefComplaintSerializer(
            data={"voice_note": upload},
            partial=True,
        )

        self.assertTrue(serializer.is_valid(), serializer.errors)

    def test_rejects_oversized_voice_note(self):
        upload = SimpleUploadedFile(
            "note.webm",
            b"\x1a\x45\xdf\xa3" + b"x" * MAX_VOICE_NOTE_SIZE,
            content_type="audio/webm",
        )
        serializer = ChiefComplaintSerializer(
            data={"voice_note": upload},
            partial=True,
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn("voice_note", serializer.errors)

    def test_rejects_unsupported_or_misrepresented_audio(self):
        for name, content, content_type in (
            ("note.mp3", b"ID3audio", "audio/mpeg"),
            ("note.webm", b"not audio", "audio/webm"),
        ):
            with self.subTest(name=name):
                upload = SimpleUploadedFile(
                    name,
                    content,
                    content_type=content_type,
                )
                serializer = ChiefComplaintSerializer(
                    data={"voice_note": upload},
                    partial=True,
                )

                self.assertFalse(serializer.is_valid())
                self.assertIn("voice_note", serializer.errors)


class VoiceNoteAccessTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.patient = User.objects.create_user(
            phone="9876543201",
            password="StrongPass123!",
            role="patient",
        )
        self.other_patient = User.objects.create_user(
            phone="9876543202",
            password="StrongPass123!",
            role="patient",
        )
        self.case_sheet = CaseSheet.objects.create(
            patient=self.patient,
            clinical_notes="Private notes",
        )
        ChiefComplaint.objects.create(
            case_sheet=self.case_sheet,
            complaint="Private complaint",
            voice_note="voice_notes/private/recording.webm",
        )

    def test_anonymous_user_cannot_retrieve_voice_note_url(self):
        response = self.client.get(f"/casesheets/{self.case_sheet.pk}/")

        self.assertEqual(response.status_code, 401)
        self.assertNotContains(
            response,
            "voice_notes/private/recording.webm",
            status_code=401,
        )

    def test_other_patient_cannot_retrieve_voice_note_url(self):
        self.client.force_authenticate(self.other_patient)

        response = self.client.get(f"/casesheets/{self.case_sheet.pk}/")

        self.assertEqual(response.status_code, 404)
        self.assertNotContains(
            response,
            "voice_notes/private/recording.webm",
            status_code=404,
        )


class AppointmentCodeTests(TestCase):
    def test_generated_code_skips_collisions(self):
        from unittest.mock import patch

        doctor = Doctor.objects.create(first_name="A", last_name="Doctor", phone="9000000001")
        patient = User.objects.create_user(phone="9000000002", password="x", name="P", role="patient")
        Appointment.objects.create(
            appointment_code="COLLIDE00000001", patient=patient, doctor=doctor, scheduled_at=timezone.now(),
        )
        with patch.object(Appointment, "_generate_code", side_effect=["COLLIDE00000001", "COLLIDE00000002"]):
            appointment = Appointment.objects.create(patient=patient, doctor=doctor, scheduled_at=timezone.now())
        self.assertEqual(appointment.appointment_code, "COLLIDE00000002")


class MediKitTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.doctor = Doctor.objects.create(first_name="A", last_name="Doctor", phone="1")
        self.other_doctor = Doctor.objects.create(first_name="B", last_name="Doctor", phone="2")
        self.doctor_user = User.objects.create_user(phone="100", role="doctor", doctor=self.doctor)
        self.other_doctor_user = User.objects.create_user(
            phone="101", role="doctor", doctor=self.other_doctor
        )
        self.patient = User.objects.create_user(phone="102", role="patient", name="Patient")
        self.other_patient = User.objects.create_user(phone="103", role="patient")
        Appointment.objects.create(
            patient=self.patient, doctor=self.doctor, scheduled_at=timezone.now(), status="done"
        )

    def test_request_fulfillment_and_renewal(self):
        self.client.force_authenticate(self.patient)
        self.assertEqual(self.client.post("/medi-kit/", {}, format="json").status_code, 400)
        response = self.client.post("/medi-kit/", {"doctor_id": self.doctor.pk}, format="json")
        self.assertEqual(response.status_code, 201)
        kit_id = response.data["id"]
        self.assertTrue(response.data["pending"])
        self.assertEqual(
            self.client.post("/medi-kit/", {"doctor_id": self.doctor.pk}, format="json").status_code, 400
        )

        self.client.force_authenticate(self.doctor_user)
        response = self.client.get("/medi-kits/")
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["patient_name"], "Patient")
        url = f"/medi-kits/{kit_id}/fulfill/"
        self.assertEqual(
            self.client.post(url, {"medication_details": "  "}, format="json").status_code, 400
        )
        response = self.client.post(url, {"medication_details": "Medicine A, 2 packs"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["pending"])
        self.assertIsNotNone(response.data["fulfilled_at"])
        self.assertEqual(self.client.post(url, {"medication_details": "A"}, format="json").status_code, 400)

        self.client.force_authenticate(self.patient)
        self.assertEqual(
            self.client.post("/medi-kit/", {"doctor_id": self.other_doctor.pk}, format="json").status_code,
            400,
        )
        response = self.client.post("/medi-kit/", {"doctor_id": self.doctor.pk}, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data["pending"])
        self.assertEqual(response.data["medication_details"], "Medicine A, 2 packs")
        self.assertEqual(MediKit.objects.get(pk=kit_id).doctor_id, self.doctor.pk)

        self.client.force_authenticate(self.doctor_user)
        response = self.client.post(url, {"medication_details": "Medicine B"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["medication_details"], "Medicine B")

    def test_eligible_doctors_are_based_on_own_non_cancelled_appointments(self):
        Appointment.objects.create(
            appointment_code="TESTCODE000001", patient=self.patient, doctor=self.other_doctor,
            scheduled_at=timezone.now(), status="cancelled",
        )
        Appointment.objects.create(
            appointment_code="TESTCODE000002", patient=self.other_patient, doctor=self.doctor,
            scheduled_at=timezone.now(), status="cancelled",
        )
        self.client.force_authenticate(self.patient)
        response = self.client.get("/medi-kit/")
        self.assertEqual([doctor["id"] for doctor in response.data["doctors"]], [self.doctor.pk])
        self.assertEqual(response.data["kits"], [])
        self.assertEqual(
            self.client.post("/medi-kit/", {"doctor_id": self.other_doctor.pk}, format="json").status_code,
            400,
        )
        self.assertEqual(self.client.post("/medi-kit/", {}, format="json").status_code, 400)

    def test_kit_access_is_restricted_to_patient_and_chosen_doctor(self):
        kit = MediKit.objects.create(patient=self.patient, doctor=self.doctor, requested_at=timezone.now())
        url = f"/medi-kits/{kit.pk}/fulfill/"
        self.assertEqual(self.client.get("/medi-kit/").status_code, 401)
        self.client.force_authenticate(self.other_patient)
        self.assertEqual(self.client.get("/medi-kit/").data["kits"], [])
        self.assertEqual(
            self.client.post(url, {"medication_details": "A"}, format="json").status_code, 403
        )
        self.client.force_authenticate(self.other_doctor_user)
        self.assertEqual(self.client.get("/medi-kits/").data, [])
        self.assertEqual(
            self.client.post(url, {"medication_details": "A"}, format="json").status_code, 404
        )
        self.assertEqual(self.client.get("/medi-kit/").status_code, 403)


    def test_doctor_can_provide_kit_to_any_patient_and_track_it(self):
        self.client.force_authenticate(self.doctor_user)
        response = self.client.post(
            "/medi-kits/",
            {"patient_id": self.other_patient.pk, "medication_details": "Medicine C"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertFalse(response.data["pending"])
        self.assertEqual(response.data["medication_details"], "Medicine C")
        self.assertEqual(
            [kit["id"] for kit in self.client.get("/medi-kits/").data], [response.data["id"]]
        )
        self.assertEqual(
            self.client.post(
                "/medi-kits/", {"patient_id": self.doctor_user.pk, "medication_details": "X"}, format="json"
            ).status_code,
            404,
        )
        self.assertEqual(
            self.client.post(
                "/medi-kits/", {"patient_id": self.other_patient.pk, "medication_details": "  "}, format="json"
            ).status_code,
            400,
        )

    def test_provide_fulfils_pending_request_and_patient_can_hold_one_kit_per_doctor(self):
        kit = MediKit.objects.create(patient=self.patient, doctor=self.doctor, requested_at=timezone.now())
        self.client.force_authenticate(self.doctor_user)
        response = self.client.post(
            "/medi-kits/", {"patient_id": self.patient.pk, "medication_details": "Medicine D"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["id"], kit.pk)
        self.assertFalse(response.data["pending"])

        self.client.force_authenticate(self.other_doctor_user)
        response = self.client.post(
            "/medi-kits/", {"patient_id": self.patient.pk, "medication_details": "Medicine E"}, format="json"
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(MediKit.objects.filter(patient=self.patient).count(), 2)

        self.client.force_authenticate(self.patient)
        self.assertEqual(len(self.client.get("/medi-kit/").data["kits"]), 2)


class NotificationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.doctor = Doctor.objects.create(first_name="A", last_name="Doctor", phone="1")
        self.doctor_user = User.objects.create_user(phone="100", role="doctor", doctor=self.doctor)
        self.patient = User.objects.create_user(phone="102", role="patient", name="Patient")
        self.other_patient = User.objects.create_user(phone="103", role="patient", name="Other")
        for weekday in range(7):
            Availability.objects.create(
                doctor=self.doctor, weekday=weekday,
                start_time=time(0, 0), end_time=time(23, 59),
            )
        self.slot = timezone.localtime(timezone.now() + timedelta(days=2)).replace(
            hour=10, minute=0, second=0, microsecond=0
        )

    def _messages(self, user):
        return list(user.notifications.values_list("kind", flat=True))

    def test_patient_booking_notifies_doctor_user(self):
        self.client.force_authenticate(self.patient)
        response = self.client.post(
            "/appointments/",
            {"doctor": self.doctor.pk, "scheduled_at": self.slot.isoformat()},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self._messages(self.doctor_user), ["appointment_booked"])
        self.assertEqual(self._messages(self.patient), [])

    def test_status_change_notifies_patient_only_when_status_actually_changes(self):
        appointment = Appointment.objects.create(
            patient=self.patient, doctor=self.doctor, scheduled_at=self.slot
        )
        self.client.force_authenticate(self.doctor_user)
        self.client.patch(f"/appointments/{appointment.pk}/", {"status": "scheduled"}, format="json")
        self.assertEqual(self._messages(self.patient), [])

        self.client.patch(f"/appointments/{appointment.pk}/", {"status": "approved"}, format="json")
        self.assertEqual(self._messages(self.patient), ["appointment_status"])
        self.assertIn("approved", self.patient.notifications.get().message.lower())

    def test_medikit_request_and_provision_notify_the_right_side(self):
        Appointment.objects.create(patient=self.patient, doctor=self.doctor, scheduled_at=timezone.now())
        self.client.force_authenticate(self.patient)
        self.client.post("/medi-kit/", {"doctor_id": self.doctor.pk}, format="json")
        self.assertEqual(self._messages(self.doctor_user), ["medikit_requested"])

        self.client.force_authenticate(self.doctor_user)
        self.client.post(
            "/medi-kits/",
            {"patient_id": self.patient.pk, "medication_details": "Medicine"},
            format="json",
        )
        self.assertEqual(self._messages(self.patient), ["medikit_provided"])

    def test_notifications_are_listed_and_read_per_user(self):
        notify_patient = self.patient.notifications.create(kind="medikit_provided", message="Hi")
        self.client.force_authenticate(self.other_patient)
        self.assertEqual(self.client.get("/notifications/").data["unread_count"], 0)
        self.assertEqual(
            self.client.post(f"/notifications/{notify_patient.pk}/read/").status_code, 404
        )

        self.client.force_authenticate(self.patient)
        response = self.client.get("/notifications/")
        self.assertEqual(response.data["unread_count"], 1)
        self.assertEqual(response.data["notifications"][0]["message"], "Hi")
        self.assertEqual(
            self.client.post(f"/notifications/{notify_patient.pk}/read/").status_code, 204
        )
        self.assertEqual(self.client.get("/notifications/").data["unread_count"], 0)

        self.patient.notifications.create(kind="medikit_provided", message="Again")
        self.assertEqual(self.client.post("/notifications/read-all/").status_code, 204)
        self.assertEqual(self.client.get("/notifications/").data["unread_count"], 0)


class CaseSheetNoteModeTests(TestCase):
    def test_scribble_mode_requires_png_scribble(self):
        serializer = CaseSheetSerializer(data={
            "note_mode": "scribble",
            "scribble": SimpleUploadedFile("n.jpg", b"x", content_type="image/jpeg"),
        })

        self.assertFalse(serializer.is_valid())
        self.assertIn("scribble", serializer.errors)

    def test_scribble_mode_rejects_missing_scribble(self):
        serializer = CaseSheetSerializer(data={"note_mode": "scribble"})

        self.assertFalse(serializer.is_valid())
        self.assertIn("scribble", serializer.errors)

    def test_typed_mode_requires_clinical_notes(self):
        serializer = CaseSheetSerializer(data={"note_mode": "typed", "clinical_notes": "  "})

        self.assertFalse(serializer.is_valid())
        self.assertIn("clinical_notes", serializer.errors)

    def test_scribble_mode_accepts_png(self):
        serializer = CaseSheetSerializer(data={
            "note_mode": "scribble",
            "scribble": SimpleUploadedFile("n.png", b"\x89PNG", content_type="image/png"),
        })

        self.assertTrue(serializer.is_valid(), serializer.errors)


class ChiefComplaintScribbleTests(TestCase):
    def test_scribble_mode_requires_scribble(self):
        serializer = ChiefComplaintSerializer(data={"note_mode": "scribble"})

        self.assertFalse(serializer.is_valid())
        self.assertIn("scribble", serializer.errors)

    def test_scribble_must_be_png(self):
        serializer = ChiefComplaintSerializer(data={
            "note_mode": "scribble",
            "scribble": SimpleUploadedFile("n.jpg", b"x", content_type="image/jpeg"),
        })

        self.assertFalse(serializer.is_valid())
        self.assertIn("scribble", serializer.errors)

    def test_scribble_over_size_limit_is_rejected(self):
        oversized = SimpleUploadedFile(
            "n.png",
            b"\x89PNG" + b"0" * MAX_SCRIBBLE_SIZE,
            content_type="image/png",
        )
        serializer = ChiefComplaintSerializer(data={"note_mode": "scribble", "scribble": oversized})

        self.assertFalse(serializer.is_valid())
        self.assertIn("scribble", serializer.errors)

    def test_scribble_mode_accepts_png(self):
        serializer = ChiefComplaintSerializer(data={
            "note_mode": "scribble",
            "scribble": SimpleUploadedFile("n.png", b"\x89PNG", content_type="image/png"),
        })

        self.assertTrue(serializer.is_valid(), serializer.errors)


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