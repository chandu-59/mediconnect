from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from .models import Doctor

class SmokeTest(TestCase):
    def test_doctors_list(self):
        Doctor.objects.create(first_name='A', last_name='Doc', phone='9999999999')
        client = APIClient()
        resp = client.get('/doctors/')
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(len(resp.json()) >= 1)