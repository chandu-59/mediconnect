from rest_framework import routers
from .views import DoctorViewSet, AppointmentViewSet, AvailabilityViewSet, CreateDoctorView
from django.urls import path

router = routers.DefaultRouter()
router.register('doctors', DoctorViewSet)
router.register('appointments', AppointmentViewSet, basename='appointments')
router.register('availabilities', AvailabilityViewSet, basename='availabilities')


urlpatterns = router.urls

urlpatterns = router.urls + [
    path('create_doctor/', CreateDoctorView.as_view({'post': 'create_doctor'}), name='create-doctor'),
]