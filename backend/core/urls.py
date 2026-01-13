from rest_framework import routers
from .views import *
from django.urls import path

router = routers.DefaultRouter()
router.register('doctors', DoctorViewSet)
router.register('appointments', AppointmentViewSet, basename='appointments')
router.register('availabilities', AvailabilityViewSet, basename='availabilities')
router.register('appointments_by_doctor', AppointmentbyDoctorViewSet, basename='appointments_by_doctor')


urlpatterns = router.urls

urlpatterns = router.urls + [

    # Doctor creation
    path('create_doctor/', CreateDoctorView.as_view({'post': 'create_doctor'}), name='create-doctor'),

    # Patient-specific
    path(
        'patients/<int:patient_id>/casesheets/',
        CaseSheetViewSet.as_view({'get': 'list', 'post': 'create'}),
        name='patient-casesheets'
    ),

    path(
        'patients/<int:patient_id>/timeline/',
        PatientTimelineViewSet.as_view({'get': 'list'}),
        name='patient-timeline'
    ),

    path(
        'patients/<int:patient_id>/prescriptions/',
        PrescriptionHistoryViewSet.as_view({'get': 'list'}),
        name='patient-prescriptions'
    ),
]